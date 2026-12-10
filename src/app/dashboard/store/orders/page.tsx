import Link from "next/link";
import { ArrowUpRight, CalendarDays, ImageOff, Inbox } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requireRole } from "@/server/session";
import { db } from "@/server/db";
import { ownStoreId } from "@/server/policies";
import { expireOverdueBookings } from "@/server/services/bookings";
import { formatDateRange, formatRelative, formatRupiah } from "@/lib/format";
import { ORDER_FILTERS, type BookingStatus } from "@/features/booking/status";
import { StatusPill } from "@/components/status-pill";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pesanan Masuk | PinjeS" };

const ACTION_STATUSES: BookingStatus[] = ["PAYMENT_SUBMITTED", "PAYMENT_CONFIRMED", "READY_FOR_PICKUP", "RETURNED"];

const ACTION_HINT: Partial<Record<BookingStatus, string>> = {
  PAYMENT_SUBMITTED: "Periksa bukti pembayaran",
  PAYMENT_CONFIRMED: "Siapkan barang",
  READY_FOR_PICKUP: "Serahkan saat pelanggan datang",
  RETURNED: "Selesaikan pesanan",
};

type OrderRow = Prisma.BookingGetPayload<{
  include: {
    customer: { select: { name: true } };
    items: {
      include: {
        product: { select: { images: { select: { path: true } } } };
      };
    };
  };
}>;

function OrderCard({ booking }: { booking: OrderRow }) {
  const first = booking.items[0];
  const photo = first?.product.images[0]?.path;
  const more = booking.items.length - 1;
  const hint = ACTION_HINT[booking.status];

  return (
    <Link
      href={`/dashboard/store/orders/${booking.code}`}
      className={cn(
        "group flex gap-3 rounded-2xl p-2.5 ring-1 transition duration-500 ease-out-expo hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgb(0_0_0/0.3)] xs:gap-4 xs:rounded-[1.75rem] xs:p-3 sm:p-4",
        hint ? "bg-surface ring-2 ring-signal" : "bg-surface ring-line",
      )}
    >
      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-line/60 xs:size-20 xs:rounded-2xl sm:size-24">
        {photo ? (
          <ProductImage path={photo} alt={first?.productName ?? ""} className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-muted">
            <ImageOff className="size-6" aria-label="Belum ada foto" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StatusPill status={booking.status} />
          <span className="font-mono text-xs font-semibold text-muted">#{booking.code}</span>
        </div>

        <div className="min-w-0">
          <p className="truncate font-semibold">
            {first?.productName ?? "Pesanan"}
            {more > 0 && <span className="font-normal text-muted"> +{more} barang</span>}
          </p>
          <p className="truncate text-xs text-muted xs:text-sm">{booking.customer.name}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs xs:text-sm">
          <span className="inline-flex items-start gap-1.5 text-muted">
            <CalendarDays className="mt-0.5 size-3.5 shrink-0 xs:size-4" aria-hidden />
            <span>{formatDateRange(booking.startDate, booking.endDate, { short: true })}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap font-display text-base font-bold tabular-nums xs:text-lg">
            {formatRupiah(booking.total)}
          </span>
        </div>

        {hint ? (
          <p className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
            {hint}
            <ArrowUpRight className="size-3.5 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </p>
        ) : (
          <p className="text-xs text-muted">Dibuat {formatRelative(booking.createdAt)}</p>
        )}
      </div>
    </Link>
  );
}

export default async function StoreOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const user = await requireRole(["STORE_OWNER"]);
  const storeId = ownStoreId(user);
  const sp = await searchParams;
  const activeTab = sp.tab ?? "need_action";
  const query = (sp.q ?? "").trim().toLowerCase();

  await expireOverdueBookings();

  const bookings = await db.booking.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    include: {
      customer: { select: { name: true } },
      items: {
        include: {
          product: { select: { images: { take: 1, orderBy: { sortOrder: "asc" }, select: { path: true } } } },
        },
      },
    },
  });

  const tabs = [
    {
      value: "need_action",
      label: "Perlu tindakan",
      count: bookings.filter((b) => ACTION_STATUSES.includes(b.status)).length,
    },
    { value: "all", label: "Semua", count: bookings.length },
    ...ORDER_FILTERS.map((f) => ({
      value: f.value,
      label: f.label,
      count: bookings.filter((b) => (f.statuses as readonly BookingStatus[]).includes(b.status as BookingStatus)).length,
    })),
  ];

  const selectedFilter = ORDER_FILTERS.find((f) => f.value === activeTab);
  const filtered = bookings.filter((b) => {
    if (activeTab === "need_action") {
      if (!ACTION_STATUSES.includes(b.status)) return false;
    } else if (selectedFilter) {
      if (!(selectedFilter.statuses as readonly BookingStatus[]).includes(b.status as BookingStatus)) return false;
    }
    if (query) {
      const hay = `${b.code} ${b.customer.name} ${b.items.map((i) => i.productName).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  // Bila tab default "need_action" kosong saat pertama dibuka (tanpa ?tab=), tampilkan semua saja agar tidak terlihat kosong.
  const effectiveList = !sp.tab && !query && activeTab === "need_action" && filtered.length === 0 ? bookings : filtered;
  const effectiveTab = !sp.tab && !query && activeTab === "need_action" && filtered.length === 0 ? "all" : activeTab;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-muted">Kelola toko</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">Pesanan masuk</h1>
        </div>
        {bookings.length > 0 && (
          <form key={`${effectiveTab}-${sp.q ?? ""}`} action="/dashboard/store/orders" method="get" className="flex w-full min-w-0 gap-1.5 xs:gap-2 sm:w-auto">
            <input type="hidden" name="tab" value={effectiveTab} />
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Cari kode / penyewa..."
              aria-label="Cari pesanan toko"
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none xs:px-4 sm:w-56 sm:flex-none sm:text-sm lg:w-64"
            />
            {query && (
              <Link
                href={`/dashboard/store/orders?tab=${effectiveTab}`}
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
      </div>

      {bookings.length > 0 && (
        <nav aria-label="Filter pesanan masuk" className="hide-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 py-1 xs:-mx-4 xs:px-4 md:mx-0 md:px-0">
          {tabs.map((t) => {
            const isActive = effectiveTab === t.value;
            const href = `/dashboard/store/orders?tab=${t.value}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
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
        <div className="grid place-items-center gap-2 rounded-[1.75rem] border border-dashed border-line px-6 py-24 text-center">
          <Inbox className="size-8 text-muted" aria-hidden />
          <p className="text-lg font-semibold">Belum ada pesanan</p>
          <p className="max-w-sm text-sm text-muted">Pesanan dari pelanggan akan muncul di sini begitu ada yang menyewa barangmu.</p>
        </div>
      ) : effectiveList.length === 0 ? (
        <div className="rounded-[1.75rem] border border-dashed border-line px-6 py-16 text-center text-sm text-muted">
          Tidak ada pesanan di kategori ini.{" "}
          <Link href="/dashboard/store/orders?tab=all" className="font-semibold text-brand underline underline-offset-4">
            Lihat semua pesanan
          </Link>
        </div>
      ) : (
        <div className="grid gap-3.5 xl:grid-cols-2 3xl:grid-cols-3">
          {effectiveList.map((b) => (
            <OrderCard key={b.id} booking={b} />
          ))}
        </div>
      )}
    </div>
  );
}
