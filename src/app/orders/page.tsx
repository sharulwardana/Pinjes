import Link from "next/link";
import { ArrowUpRight, CalendarDays, PackageSearch } from "lucide-react";
import { requireRole } from "@/server/session";
import { getCustomerBookings } from "@/server/services/bookings";
import { Badge } from "@/components/ui/badge";
import { ProductImage } from "@/components/product-image";
import {
  BOOKING_STATUS_META,
  ORDER_FILTERS,
  type BookingStatus,
  type Tone,
} from "@/features/booking/status";
import { formatDateRange, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type Booking = Awaited<ReturnType<typeof getCustomerBookings>>[number];

const TONE_TO_VARIANT: Record<Tone, "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info" | "accent"> = {
  neutral: "outline",
  accent: "accent",
  success: "success",
  warning: "warning",
  danger: "destructive",
  info: "info",
};

function OrderCard({ booking }: { booking: Booking }) {
  const status = booking.status as BookingStatus;
  const meta = BOOKING_STATUS_META[status];
  const needsAction = status === "PENDING_PAYMENT" || status === "PAYMENT_REJECTED";
  const firstItem = booking.items[0];
  const photo = firstItem?.product.images[0]?.path;
  const extra = booking.items.length - 1;

  return (
    <Link
      href={`/orders/${booking.code}`}
      className={cn(
        "group flex gap-3 rounded-2xl bg-surface p-2.5 ring-1 transition duration-500 ease-out-expo hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgb(0_0_0/0.3)] xs:gap-4 xs:rounded-[1.75rem] xs:p-3 ml:gap-5 ml:p-4",
        needsAction ? "ring-2 ring-signal" : "ring-line",
      )}
    >
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-line/60 xs:size-24 xs:rounded-2xl ml:size-28 md:size-32">
        {photo && (
          <ProductImage
            path={photo}
            alt={firstItem?.productName ?? ""}
            className="size-full object-cover transition duration-700 ease-out-expo group-hover:scale-105"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={TONE_TO_VARIANT[meta.tone]}>{meta.label}</Badge>
            <span className="font-mono text-xs text-muted">#{booking.code}</span>
          </div>

          <h2 className="mt-2 truncate font-display text-base font-semibold tracking-tight text-ink xs:text-lg">
            {firstItem?.productName ?? "Pesanan"}
            {extra > 0 && <span className="text-sm font-normal text-muted"> +{extra} barang</span>}
          </h2>
          <p className="mt-0.5 truncate text-xs text-muted xs:text-sm">{booking.store.name}</p>

          <p className="mt-2 flex items-start gap-1.5 text-xs leading-snug text-muted xs:text-sm">
            <CalendarDays className="mt-0.5 size-3.5 shrink-0 xs:size-4" aria-hidden />
            <span>{formatDateRange(booking.startDate, booking.endDate, { short: true })}</span>
          </p>

          {status === "PAYMENT_REJECTED" && booking.payment?.rejectionReason && (
            <p className="mt-2 line-clamp-2 text-xs text-danger xs:text-sm">Ditolak: {booking.payment.rejectionReason}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="whitespace-nowrap font-display text-base font-bold tracking-tight text-ink xs:text-xl">
            {formatRupiah(booking.total)}
          </p>
          <span
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition xs:h-10 xs:px-4 xs:text-sm",
              needsAction ? "bg-signal text-ink" : "bg-canvas text-ink group-hover:bg-ink group-hover:text-canvas",
            )}
          >
            {status === "PAYMENT_REJECTED" ? "Unggah ulang" : needsAction ? "Bayar sekarang" : "Detail"}
            <ArrowUpRight className="size-3.5 shrink-0 xs:size-4" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default async function CustomerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const user = await requireRole(["CUSTOMER", "STORE_OWNER"]);
  const sp = await searchParams;
  const activeTab = sp.tab ?? "all";
  const query = (sp.q ?? "").trim().toLowerCase();

  const bookings = await getCustomerBookings(user);

  const selectedFilter = ORDER_FILTERS.find((f) => f.value === activeTab);
  const filtered = bookings.filter((b) => {
    if (selectedFilter && !(selectedFilter.statuses as readonly BookingStatus[]).includes(b.status as BookingStatus)) {
      return false;
    }
    if (query) {
      const hay = `${b.code} ${b.store.name} ${b.items.map((i) => i.productName).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const tabs = [
    { value: "all", label: "Semua", count: bookings.length },
    ...ORDER_FILTERS.map((f) => ({
      value: f.value,
      label: f.label,
      count: bookings.filter((b) => (f.statuses as readonly BookingStatus[]).includes(b.status as BookingStatus)).length,
    })),
  ];

  return (
    <div className="shell space-y-8 pb-12 pt-4 md:pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-brand">Akun</p>
          <h1 className="text-title mt-3 text-ink">Pesanan saya</h1>
        </div>
        {bookings.length > 0 && (
          <form key={`${activeTab}-${sp.q ?? ""}`} action="/orders" method="get" className="flex w-full min-w-0 gap-1.5 xs:gap-2 sm:w-auto">
            {activeTab !== "all" && <input type="hidden" name="tab" value={activeTab} />}
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Cari kode / barang..."
              aria-label="Cari pesanan"
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none xs:px-4 sm:w-64 sm:flex-none sm:text-sm"
            />
            {query && (
              <Link
                href={activeTab === "all" ? "/orders" : `/orders?tab=${activeTab}`}
                className="grid h-11 shrink-0 place-items-center rounded-full border border-line px-3 text-xs font-semibold text-muted transition hover:text-ink xs:px-4"
              >
                Reset
              </Link>
            )}
            <button
              type="submit"
              className="h-11 shrink-0 rounded-full bg-ink px-4 text-xs font-semibold text-canvas transition hover:bg-ink/85 xs:px-5"
            >
              Cari
            </button>
          </form>
        )}
      </header>

      {bookings.length > 0 && (
        <nav
          aria-label="Filter status pesanan"
          className="hide-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 py-1 xs:-mx-4 xs:px-4 md:mx-0 md:px-0"
        >
          {tabs.map((t) => {
            const isActive = activeTab === t.value;
            const href = t.value === "all" ? (query ? `/orders?q=${encodeURIComponent(query)}` : "/orders") : `/orders?tab=${t.value}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
            return (
              <Link
                key={t.value}
                href={href}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold transition",
                  isActive ? "bg-ink text-canvas" : "bg-surface text-muted ring-1 ring-line hover:text-ink",
                )}
              >
                <span>{t.label}</span>
                <span className={cn("rounded-full px-1.5 py-0.5 text-[0.65rem]", isActive ? "bg-canvas/20 text-canvas" : "bg-canvas text-ink")}>
                  {t.count}
                </span>
              </Link>
            );
          })}
        </nav>
      )}

      {bookings.length === 0 ? (
        <div className="flex flex-col items-center rounded-4xl border border-dashed border-line bg-surface/60 px-5 py-20 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
            <PackageSearch className="size-7" aria-hidden />
          </span>
          <p className="mt-5 font-display text-2xl font-bold tracking-tight text-ink">Belum ada pesanan</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Kamu belum pernah menyewa barang. Cari yang kamu butuhkan, pilih tanggal, dan pesanannya akan muncul di sini.
          </p>
          <Link
            href="/search"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas transition hover:bg-ink/85 active:scale-95"
          >
            Jelajahi barang
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-4xl border border-dashed border-line bg-surface/60 px-5 py-16 text-center text-sm text-muted">
          Tidak ada pesanan yang cocok dengan filter saat ini.{" "}
          <Link href="/orders" className="font-semibold text-brand underline underline-offset-4">
            Tampilkan semua
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,24rem),1fr))] md:gap-5">
          {filtered.map((b) => (
            <OrderCard key={b.id} booking={b} />
          ))}
        </div>
      )}
    </div>
  );
}
