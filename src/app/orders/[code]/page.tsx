import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, Landmark, MapPin, MessageCircle, QrCode, XCircle } from "lucide-react";
import { requireRole } from "@/server/session";
import { db } from "@/server/db";
import { expireOverdueBookings } from "@/server/services/bookings";
import { Badge } from "@/components/ui/badge";
import { PaymentUploader } from "@/components/payment-uploader";
import { CancelOrderBtn } from "@/components/cancel-order-btn";
import { ReviewForm } from "@/components/review-form";
import { CopyButton } from "@/components/copy-button";
import { ProductImage } from "@/components/product-image";
import { StatusTimeline } from "@/components/status-timeline";
import { PaymentCountdown } from "@/components/payment-countdown";
import { MapView } from "@/components/maps/map-view";
import { GoogleMapsLink } from "@/components/maps/google-maps-link";
import { BOOKING_STATUS_META, type BookingStatus, type Tone } from "@/features/booking/status";
import { formatDateRange, formatDateTime, formatRupiah } from "@/lib/format";
import { whatsappUrl } from "@/lib/utils";

const TONE_TO_VARIANT: Record<Tone, "outline" | "accent" | "success" | "warning" | "destructive" | "info"> = {
  neutral: "outline",
  accent: "accent",
  success: "success",
  warning: "warning",
  danger: "destructive",
  info: "info",
};

const card = "rounded-3xl bg-surface p-4 ring-1 ring-line xs:rounded-[1.75rem] xs:p-5 md:rounded-4xl md:p-6";

export default async function OrderDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const user = await requireRole(["CUSTOMER", "STORE_OWNER"]);
  const p = await params;

  await expireOverdueBookings();

  const booking = await db.booking.findUnique({
    where: { code: p.code, customerId: user.id },
    include: {
      store: true,
      items: { include: { product: { select: { slug: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } } } } },
      payment: true,
      review: { select: { id: true } },
    },
  });

  if (!booking) notFound();

  const status = booking.status as BookingStatus;
  const meta = BOOKING_STATUS_META[status];
  const canPay = status === "PENDING_PAYMENT" || status === "PAYMENT_REJECTED";
  const hasBank = Boolean(booking.store.bankAccountNumber);
  const hasQris = Boolean(booking.store.qrisImagePath);
  const hasPaymentInfo = hasBank || hasQris;
  const waRaw = booking.store.whatsapp || booking.store.phone;
  const waLink = waRaw ? whatsappUrl(waRaw, `Halo ${booking.store.name}, terkait pesanan #${booking.code} di PinjeS.`) : null;
  const securityDepositTotal = booking.items.reduce((acc, item) => acc + item.securityDeposit * item.quantity, 0);
  const firstItem = booking.items[0];

  const times = {
    PENDING_PAYMENT: formatDateTime(booking.createdAt),
    ...(booking.payment?.submittedAt ? { PAYMENT_SUBMITTED: formatDateTime(booking.payment.submittedAt) } : {}),
    ...(booking.confirmedAt ? { PAYMENT_CONFIRMED: formatDateTime(booking.confirmedAt) } : {}),
    ...(booking.readyAt ? { READY_FOR_PICKUP: formatDateTime(booking.readyAt) } : {}),
    ...(booking.pickedUpAt ? { RENTED: formatDateTime(booking.pickedUpAt) } : {}),
    ...(booking.returnedAt ? { RETURNED: formatDateTime(booking.returnedAt) } : {}),
    ...(booking.completedAt ? { COMPLETED: formatDateTime(booking.completedAt) } : {}),
  };

  return (
    <div className="shell pb-8 pt-4 md:pt-8">
      <Link
        href="/orders"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Semua pesanan
      </Link>

      <header className="mb-8 md:mb-10">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={TONE_TO_VARIANT[meta.tone]}>{meta.label}</Badge>
          <span className="font-mono text-sm text-muted">#{booking.code}</span>
        </div>
        <h1 className="text-title mt-4 max-w-4xl text-ink">{firstItem?.productName ?? "Pesanan"}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{meta.description}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10 2xl:grid-cols-[minmax(0,1fr)_28rem] 2xl:gap-14 3xl:grid-cols-[minmax(0,1fr)_32rem]">
        {/* Kiri: tindakan, barang, jadwal */}
        <div className="min-w-0 space-y-6">
          {status === "PAYMENT_REJECTED" && (
            <div className="flex gap-3 rounded-3xl bg-red-50 p-5 text-sm text-red-900 ring-1 ring-red-200">
              <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
              <div className="space-y-1">
                <p className="font-semibold">Bukti pembayaran ditolak</p>
                {booking.payment?.rejectionReason && <p>Alasan: {booking.payment.rejectionReason}</p>}
                <p>Unggah ulang bukti yang benar sebelum batas waktu di bawah.</p>
              </div>
            </div>
          )}

          {canPay && (
            <section className={`${card} space-y-6 ring-2 ring-signal`}>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-ink">Bayar langsung ke toko</h2>
                {booking.paymentDueAt && (
                  <PaymentCountdown
                    dueAt={booking.paymentDueAt.toISOString()}
                    formattedDue={formatDateTime(booking.paymentDueAt)}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-canvas p-3.5 ring-1 ring-line xs:p-4">
                <div className="min-w-0">
                  <p className="text-xs text-muted">Total yang dibayar</p>
                  <p className="font-display text-2xl font-bold tracking-tight text-ink xs:text-3xl">{formatRupiah(booking.total)}</p>
                </div>
                <CopyButton value={String(booking.total)} label="Salin jumlah" />
              </div>

              {hasBank && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-canvas p-3.5 ring-1 ring-line xs:p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <Landmark className="size-4 shrink-0" aria-hidden />
                      {booking.store.bankName ? `${booking.store.bankName} ` : "Transfer "}
                      a.n {booking.store.bankAccountName || booking.store.name}
                    </p>
                    <p className="mt-1 break-all font-mono text-lg font-bold text-ink xs:text-xl">{booking.store.bankAccountNumber}</p>
                  </div>
                  <CopyButton value={booking.store.bankAccountNumber ?? ""} label="Salin nomor" />
                </div>
              )}

              {hasQris && booking.store.qrisImagePath && (
                <div className="rounded-3xl bg-canvas p-4 ring-1 ring-line">
                  <p className="mb-3 flex items-center gap-2 text-sm text-muted">
                    <QrCode className="size-4 shrink-0" aria-hidden />
                    {hasBank ? "Atau bayar dengan QRIS" : "Bayar dengan QRIS"}
                  </p>
                  <div className="mx-auto w-full max-w-64 overflow-hidden rounded-2xl bg-white p-2 ring-1 ring-line sm:mx-0">
                    <ProductImage
                      path={booking.store.qrisImagePath}
                      alt={`QRIS ${booking.store.name}`}
                      className="h-auto w-full"
                    />
                  </div>
                </div>
              )}

              {hasPaymentInfo ? (
                <PaymentUploader bookingId={booking.id} hasBank={hasBank} hasQris={hasQris} />
              ) : (
                <div className="space-y-3 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                  <p>Toko ini belum mengisi informasi pembayaran. Hubungi toko untuk menanyakan cara bayar.</p>
                  {waLink && (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-900 px-5 font-semibold text-amber-50 transition active:scale-95"
                    >
                      <MessageCircle className="size-4" aria-hidden />
                      Hubungi toko lewat WhatsApp
                    </a>
                  )}
                </div>
              )}

              <div className="border-t border-line pt-5">
                <CancelOrderBtn bookingId={booking.id} />
              </div>
            </section>
          )}

          {status === "PAYMENT_SUBMITTED" && (
            <div className="flex gap-3 rounded-3xl bg-info/10 p-5 text-ink ring-1 ring-info/25">
              <Clock className="mt-0.5 size-5 shrink-0 text-info" aria-hidden />
              <div>
                <p className="font-semibold">Pembayaran sedang diperiksa</p>
                <p className="mt-1 text-sm text-muted">Pemilik toko sedang mengecek bukti transfer dari kamu. Harap tunggu.</p>
              </div>
            </div>
          )}

          {status === "CANCELLED" && (
            <div className="rounded-3xl bg-canvas p-5 text-sm text-ink ring-1 ring-line">
              <p className="font-semibold">Pesanan dibatalkan</p>
              {booking.cancelReason && <p className="mt-1 text-muted">Alasan: {booking.cancelReason}</p>}
            </div>
          )}

          {status === "COMPLETED" && (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-3xl bg-success/10 p-5 text-ink ring-1 ring-success/25">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                <div>
                  <p className="font-semibold">Sewa selesai</p>
                  <p className="mt-1 text-sm text-muted">
                    {booking.review
                      ? "Terima kasih, ulasanmu sudah tersimpan."
                      : "Pesanan ini telah selesai. Kamu dapat memberikan ulasan untuk barang yang kamu sewa."}
                  </p>
                </div>
              </div>
              {!booking.review && booking.items[0] && (
                <ReviewForm bookingId={booking.id} productId={booking.items[0].productId} />
              )}
            </div>
          )}

          <section className={card}>
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">Barang yang disewa</h2>
            <ul className="mt-4 divide-y divide-line">
              {booking.items.map((item) => {
                const photo = item.product.images[0]?.path;
                return (
                  <li key={item.id} className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0 xs:items-center xs:gap-4 xs:py-4">
                    <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-line/60 xs:size-16 xs:rounded-2xl">
                      {photo && <ProductImage path={photo} alt="" className="size-full object-cover" />}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1 xs:flex-row xs:items-center xs:justify-between xs:gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/p/${item.product.slug}`}
                          className="block truncate font-display text-sm font-semibold tracking-tight text-ink hover:underline xs:text-base"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted xs:text-sm">
                          {item.days} hari{item.quantity > 1 ? ` × ${item.quantity} unit` : ""} × {formatRupiah(item.pricePerDay)}
                        </p>
                      </div>
                      <p className="shrink-0 whitespace-nowrap text-sm font-semibold text-ink xs:text-base">
                        {formatRupiah(item.lineTotal)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={card}>
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">Jadwal dan lokasi</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div className="flex gap-3">
                <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div>
                  <dt className="text-muted">Tanggal sewa</dt>
                  <dd className="font-semibold text-ink">{formatDateRange(booking.startDate, booking.endDate)}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <dt className="text-muted">Ambil dan kembalikan di</dt>
                    <dd className="font-semibold text-ink">
                      <Link href={`/toko/${booking.store.slug}`} className="hover:underline">
                        {booking.store.name}
                      </Link>
                    </dd>
                    {booking.store.address && <dd className="text-muted">{booking.store.address}</dd>}
                  </div>
                  {booking.store.latitude != null && booking.store.longitude != null && (
                    <div className="space-y-2.5 pt-1">
                      <div className="h-48 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-60 3xl:h-72">
                        <MapView
                          mode="view"
                          lat={booking.store.latitude}
                          lng={booking.store.longitude}
                          title={`Lokasi ${booking.store.name}`}
                          className="size-full"
                        />
                      </div>
                      <GoogleMapsLink lat={booking.store.latitude} lng={booking.store.longitude} variant="pill" />
                    </div>
                  )}
                </div>
              </div>
            </dl>
          </section>
        </div>

        {/* Kanan: rincian dan perjalanan pesanan (menempel di layar lebar) */}
        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section className={card}>
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">Rincian pembayaran</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted">Subtotal sewa</dt>
                <dd className="shrink-0 whitespace-nowrap font-medium text-ink">{formatRupiah(booking.subtotal)}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted">Uang jaminan (dikembalikan)</dt>
                <dd className="shrink-0 whitespace-nowrap font-medium text-ink">{formatRupiah(securityDepositTotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
                <dt className="font-semibold text-ink">Total bayar</dt>
                <dd className="shrink-0 whitespace-nowrap font-display text-xl font-bold tracking-tight text-ink xs:text-2xl">
                  {formatRupiah(booking.total)}
                </dd>
              </div>
            </dl>
          </section>

          <section className={card}>
            <h2 className="mb-5 font-display text-xl font-bold tracking-tight text-ink">Perjalanan pesanan</h2>
            <StatusTimeline status={status} times={times} />
          </section>
        </aside>
      </div>
    </div>
  );
}
