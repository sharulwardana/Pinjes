import { requireRole } from "@/server/session";
import { db } from "@/server/db";
import { expireOverdueBookings } from "@/server/services/bookings";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProductImage } from "@/components/product-image";
import { ConfirmPaymentBtn } from "@/components/confirm-payment-btn";
import { RejectPaymentBtn } from "@/components/reject-payment-btn";
import { CancelOrderBtn } from "@/components/cancel-order-btn";
import { StatusTransitionBtn } from "@/components/status-transition-btn";
import { StatusTimeline } from "@/components/status-timeline";
import {
  BOOKING_STATUS_META,
  STORE_CANCELLABLE,
  type BookingStatus,
  type Tone,
} from "@/features/booking/status";
import { formatDate, formatDateTime, formatDateRange, formatRupiah } from "@/lib/format";
import { whatsappUrl } from "@/lib/utils";

const TONE_TO_VARIANT: Record<Tone, "outline" | "accent" | "success" | "warning" | "destructive" | "info"> = {
  neutral: "outline",
  accent: "accent",
  success: "success",
  warning: "warning",
  danger: "destructive",
  info: "info",
};

export default async function StoreOrderDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const user = await requireRole(["STORE_OWNER"]);
  const p = await params;

  await expireOverdueBookings();

  const booking = await db.booking.findUnique({
    where: { code: p.code, store: { ownerId: user.id } },
    include: {
      customer: true,
      items: {
        include: {
          product: { select: { slug: true } },
        },
      },
      payment: { include: { proofs: { orderBy: { createdAt: "desc" } } } },
    },
  });

  if (!booking) notFound();

  const status = booking.status as BookingStatus;
  const meta = BOOKING_STATUS_META[status];
  const latestProof = booking.payment?.proofs[0];
  const isPdf = latestProof?.filePath.toLowerCase().endsWith(".pdf");
  const customerWaLink = booking.customer.phone
    ? whatsappUrl(
      booking.customer.phone,
      `Halo ${booking.customer.name}, terkait pesanan #${booking.code} di PinjeS.`,
    )
    : null;
  const storeCanCancel = (STORE_CANCELLABLE as readonly BookingStatus[]).includes(status);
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
    <div className="max-w-5xl space-y-6 3xl:max-w-6xl">
      <div>
        <Link
          href="/dashboard/store/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Kembali ke daftar pesanan
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2.5 xs:gap-3">
            <h1 className="wrap-break-word font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">
              Pesanan #{booking.code}
            </h1>
            <Badge variant={TONE_TO_VARIANT[meta.tone]}>{meta.label}</Badge>
          </div>
          <span className="text-xs text-muted">Dibuat {formatDateTime(booking.createdAt)} WIB</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Kolom Kiri: Informasi Pelanggan & Sewa */}
        <div className="min-w-0 space-y-6">
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">Informasi Pelanggan</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-muted">Nama Penyewa</dt>
                <dd className="min-w-0 text-right wrap-break-word font-semibold text-ink">{booking.customer.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-muted">Email</dt>
                <dd className="min-w-0 break-all text-right text-ink">{booking.customer.email}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <dt className="shrink-0 text-muted">No. Telepon / WA</dt>
                <dd className="flex flex-wrap items-center justify-end gap-2 font-mono text-ink">
                  <span className="break-all">{booking.customer.phone || "-"}</span>
                  {customerWaLink && (
                    <a
                      href={customerWaLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 font-sans text-xs font-semibold text-brand transition hover:bg-brand hover:text-accent-foreground"
                    >
                      <MessageCircle className="size-3.5" aria-hidden />
                      Chat WA
                    </a>
                  )}
                </dd>
              </div>
            </dl>

            <h3 className="border-t border-line pt-4 font-display text-base font-bold tracking-tight text-ink">
              Jadwal & Barang
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="shrink-0 text-muted">Rentang Tanggal</span>
                <span className="min-w-0 text-right font-semibold text-ink">
                  {formatDateRange(booking.startDate, booking.endDate)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="shrink-0 text-muted">Durasi Sewa</span>
                <span className="shrink-0 text-ink">{booking.days} Hari</span>
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <h4 className="mb-2 text-xs font-semibold text-muted">Daftar Barang</h4>
              <ul className="divide-y divide-line">
                {booking.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                    <span className="min-w-0 wrap-break-word font-medium text-ink">
                      {item.product?.slug ? (
                        <Link href={`/p/${item.product.slug}`} className="underline-offset-4 hover:underline">
                          {item.productName}
                        </Link>
                      ) : (
                        item.productName
                      )}
                      {item.quantity > 1 ? ` (${item.quantity} unit)` : ""}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-right text-muted tabular-nums">
                      {item.days}h × {formatRupiah(item.pricePerDay)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {booking.customerNote && (
              <div className="border-t border-line pt-4">
                <h4 className="text-xs font-semibold text-muted">Catatan Pelanggan:</h4>
                <p className="mt-1 whitespace-pre-wrap wrap-break-word rounded-2xl bg-canvas p-3 text-sm text-ink ring-1 ring-line">
                  {booking.customerNote}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">Riwayat Status</h2>
            <StatusTimeline status={status} times={times} />
          </div>
        </div>

        {/* Kolom Kanan: Status & Verifikasi Pembayaran */}
        <div className="min-w-0 space-y-6">
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">Tindakan Pesanan</h2>

            {status === "PENDING_PAYMENT" && (
              <div className="rounded-2xl bg-canvas p-4 text-sm text-muted ring-1 ring-line">
                Menunggu pelanggan mentransfer pembayaran dan mengunggah bukti transfer.
              </div>
            )}

            {status === "PAYMENT_REJECTED" && (
              <div className="space-y-2 rounded-2xl bg-danger/10 p-4 text-sm text-ink ring-1 ring-danger/25">
                <p className="font-semibold text-danger">Bukti pembayaran telah ditolak.</p>
                <p>Menunggu pelanggan mengunggah ulang bukti transfer yang benar.</p>
                {booking.payment?.rejectionReason && (
                  <p className="text-xs">
                    <span className="font-semibold">Alasan penolakan:</span> {booking.payment.rejectionReason}
                  </p>
                )}
              </div>
            )}

            {status === "PAYMENT_SUBMITTED" && latestProof && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-signal/20 p-4 text-sm text-ink ring-1 ring-signal/50">
                  <p className="font-semibold">Bukti pembayaran baru diunggah!</p>
                  <p className="mt-0.5 text-xs text-muted">Periksa kesesuaian dana di rekening atau mutasi QRIS tokomu.</p>
                </div>

                {isPdf ? (
                  <a
                    href={`/api/files/${latestProof.filePath}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-2xl bg-canvas p-4 text-sm font-semibold text-ink ring-1 ring-line transition hover:bg-surface"
                  >
                    <FileText className="size-5 shrink-0 text-brand" aria-hidden />
                    <span>Buka Bukti Pembayaran (Dokumen PDF)</span>
                  </a>
                ) : (
                  <div className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-canvas xl:mx-0">
                    <ProductImage path={latestProof.filePath} alt="Bukti Transfer" className="h-auto w-full" />
                  </div>
                )}

                <dl className="space-y-2 rounded-2xl bg-canvas p-4 text-sm ring-1 ring-line">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted">Metode</dt>
                    <dd className="text-right font-semibold text-ink">
                      {booking.payment?.method === "QRIS" ? "QRIS" : "Transfer Bank"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted">Nama Pengirim</dt>
                    <dd className="min-w-0 text-right wrap-break-word font-semibold text-ink">
                      {latestProof.senderName || "-"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="shrink-0 text-muted">Total Pembayaran</dt>
                    <dd className="shrink-0 whitespace-nowrap font-display text-base font-bold text-ink tabular-nums">
                      {formatRupiah(booking.total)}
                    </dd>
                  </div>
                  {booking.payment && booking.payment.proofs.length > 1 && (
                    <p className="border-t border-line pt-2 text-xs text-muted">
                      Unggahan ke-{booking.payment.proofs.length} dari pelanggan.
                    </p>
                  )}
                </dl>

                <div className="flex flex-col gap-2.5 pt-2">
                  <ConfirmPaymentBtn bookingId={booking.id} />
                  <RejectPaymentBtn bookingId={booking.id} />
                </div>
              </div>
            )}

            {status === "PAYMENT_CONFIRMED" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-brand-soft p-4 text-sm text-brand ring-1 ring-brand/20">
                  Pembayaran telah dikonfirmasi. Siapkan barang untuk diambil penyewa.
                </div>
                <StatusTransitionBtn bookingId={booking.id} nextStatus="READY_FOR_PICKUP" label="Tandai Barang Siap Diambil" />
              </div>
            )}

            {status === "READY_FOR_PICKUP" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-info/10 p-4 text-sm text-ink ring-1 ring-info/25">
                  Barang siap diambil di toko. Tunggu penyewa datang untuk serah terima unit.
                </div>
                <StatusTransitionBtn bookingId={booking.id} nextStatus="RENTED" label="Penyewa Sudah Mengambil Barang" />
              </div>
            )}

            {status === "RENTED" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-brand-soft/60 p-4 text-sm text-ink ring-1 ring-brand/25">
                  Barang sedang disewa oleh pelanggan hingga {formatDate(booking.endDate)}.
                </div>
                <StatusTransitionBtn bookingId={booking.id} nextStatus="RETURNED" label="Barang Sudah Dikembalikan" />
              </div>
            )}

            {status === "RETURNED" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-warning/15 p-4 text-sm text-ink ring-1 ring-warning/30">
                  Barang telah dikembalikan ke toko. Periksa kondisi kelengkapan unit sebelum menyelesaikan transaksi.
                </div>
                <StatusTransitionBtn bookingId={booking.id} nextStatus="COMPLETED" label="Selesaikan Pesanan & Kembalikan Jaminan" />
              </div>
            )}

            {status === "COMPLETED" && (
              <div className="rounded-2xl bg-success/10 p-4 text-sm text-ink ring-1 ring-success/25">
                Pesanan ini telah selesai sepenuhnya. Uang jaminan diselesaikan sesuai kesepakatan.
              </div>
            )}

            {status === "CANCELLED" && (
              <div className="rounded-2xl bg-canvas p-4 text-sm text-muted ring-1 ring-line">
                Pesanan dibatalkan.
                {booking.cancelReason ? ` Alasan: ${booking.cancelReason}` : ""}
              </div>
            )}

            {storeCanCancel && (
              <div className="border-t border-line pt-4">
                <CancelOrderBtn bookingId={booking.id} byStore />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
