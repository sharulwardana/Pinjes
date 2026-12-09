"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { useCreateBooking } from "@/features/booking/hooks";
import { useAuth } from "@/features/auth/hooks";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/animated-number";
import { eachDateKey, parseDateKey, toDateKey, todayKey } from "@/lib/dates";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

interface BookingFormProps {
  productId: string;
  pricePerDay: number;
  securityDeposit: number;
  stock?: number;
  minRentalDays?: number;
  maxRentalDays?: number;
  canAcceptOrders?: boolean;
  unavailableReason?: string;
}

type DayStatus = "available" | "booked" | "blocked" | "past";
interface CalendarDay {
  date: string;
  status: DayStatus;
  remaining: number;
}

const LOOKAHEAD_DAYS = 180;
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const addDays = (key: string, n: number) => toDateKey(new Date(parseDateKey(key).getTime() + n * 86_400_000));
const pad = (n: number) => String(n).padStart(2, "0");
const longDate = (key: string) =>
  parseDateKey(key).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = (key: string) =>
  parseDateKey(key).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function BookingForm({
  productId,
  pricePerDay,
  securityDeposit,
  stock = 1,
  minRentalDays = 1,
  maxRentalDays = 30,
  canAcceptOrders = true,
  unavailableReason,
}: BookingFormProps) {
  const { user } = useAuth();
  const router = useRouter();
  const createBooking = useCreateBooking();

  const [today] = useState(() => todayKey());
  const lastKey = addDays(today, LOOKAHEAD_DAYS);

  const [month, setMonth] = useState(() => ({
    y: Number(today.slice(0, 4)),
    m: Number(today.slice(5, 7)) - 1,
  }));

  const {
    data: calendarDays,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["product-calendar", productId, today, lastKey],
    queryFn: async () => {
      const qs = new URLSearchParams({ productId, from: today, to: lastKey });
      const res = await fetch(`/api/products/calendar?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Gagal memuat kalender");
      return json.data.days as CalendarDay[];
    },
    staleTime: 60_000,
  });

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDay>();
    if (calendarDays) {
      for (const d of calendarDays) map.set(d.date, d);
    }
    return map;
  }, [calendarDays]);

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [customerNote, setCustomerNote] = useState("");

  const maxAvailableQty = useMemo(() => {
    if (!start) return stock;
    const keys = end ? eachDateKey(start, end) : [start];
    let minRem = stock;
    for (const k of keys) {
      const rem = dayMap.get(k)?.remaining ?? 0;
      if (rem < minRem) minRem = rem;
    }
    return Math.max(1, minRem);
  }, [start, end, stock, dayMap]);

  const effectiveQty = Math.min(quantity, maxAvailableQty);

  const pick = (key: string) => {
    if (dayMap.get(key)?.status !== "available") return;

    if (!start || end) {
      setStart(key);
      setEnd("");
      return;
    }
    if (key < start) {
      setStart(key);
      return;
    }

    const range = eachDateKey(start, key);
    if (range.some((d) => dayMap.get(d)?.status !== "available")) {
      toast.error("Ada tanggal di rentang itu yang sudah penuh. Pilih rentang lain.");
      setStart(key);
      setEnd("");
      return;
    }
    if (range.length < minRentalDays) {
      toast.error(`Minimal sewa ${minRentalDays} hari.`);
      return;
    }
    if (range.length > maxRentalDays) {
      toast.error(`Maksimal sewa ${maxRentalDays} hari.`);
      return;
    }
    setEnd(key);
  };

  const applyPreset = (presetDays: number) => {
    if (!calendarDays || presetDays < minRentalDays || presetDays > maxRentalDays) return;
    const anchor = start || calendarDays.find((d) => d.status === "available")?.date;
    if (!anchor) return;
    const targetEnd = addDays(anchor, presetDays - 1);
    const range = eachDateKey(anchor, targetEnd);
    if (range.some((d) => dayMap.get(d)?.status !== "available")) {
      toast.error(`Rentang ${presetDays} hari dari ${shortDate(anchor)} tidak tersedia penuh.`);
      return;
    }
    setStart(anchor);
    setEnd(targetEnd);
  };

  const submit = () => {
    if (!canAcceptOrders) return;
    if (!user) {
      toast.error("Silakan masuk terlebih dahulu.");
      const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
      router.push(`/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }
    if (!start || !end) {
      toast.error("Pilih tanggal sewa terlebih dahulu.");
      return;
    }
    createBooking.mutate({
      productId,
      startDate: start,
      endDate: end,
      quantity: effectiveQty,
      customerNote: customerNote.trim() || undefined,
    });
  };

  const days = start && end ? eachDateKey(start, end).length : 0;
  const lineTotal = days * pricePerDay * effectiveQty;
  const depositTotal = securityDeposit * effectiveQty;
  const total = days > 0 ? lineTotal + depositTotal : 0;

  // Kisi kalender bulan yang sedang ditampilkan
  const firstWeekday = (new Date(Date.UTC(month.y, month.m, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month.y}-${pad(month.m + 1)}-${pad(i + 1)}`),
  ];
  const monthLabel = new Date(Date.UTC(month.y, month.m, 1)).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const firstMonthKey = today.slice(0, 7);
  const lastMonthKey = lastKey.slice(0, 7);
  const currentMonthKey = `${month.y}-${pad(month.m + 1)}`;

  const shiftMonth = (delta: number) =>
    setMonth(({ y, m }) => {
      const d = new Date(Date.UTC(y, m + delta, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const presets = [1, 3, 7].filter((d) => d >= minRentalDays && d <= maxRentalDays);

  return (
    <div className="space-y-5">
      {!canAcceptOrders && (
        <div className="flex gap-2.5 rounded-2xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 ring-1 ring-amber-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{unavailableReason ?? "Toko ini belum siap menerima pesanan baru saat ini."}</p>
        </div>
      )}

      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted">Cepat:</span>
          {presets.map((d) => (
            <button
              key={d}
              type="button"
              disabled={isLoading || isError}
              onClick={() => applyPreset(d)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95",
                days === d
                  ? "border-ink bg-ink text-canvas"
                  : "border-line bg-canvas text-ink hover:border-ink",
              )}
            >
              {d} hari
            </button>
          ))}
        </div>
      )}

      <div className="rounded-3xl bg-canvas p-3 ring-1 ring-line ml:p-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            disabled={currentMonthKey <= firstMonthKey}
            aria-label="Bulan sebelumnya"
            className="grid size-10 place-items-center rounded-full bg-surface text-ink ring-1 ring-line transition hover:ring-ink disabled:opacity-30 disabled:hover:ring-line"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <p className="font-display text-base font-semibold capitalize tracking-tight text-ink" aria-live="polite">
            {monthLabel}
          </p>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={currentMonthKey >= lastMonthKey}
            aria-label="Bulan berikutnya"
            className="grid size-10 place-items-center rounded-full bg-surface text-ink ring-1 ring-line transition hover:ring-ink disabled:opacity-30 disabled:hover:ring-line"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>

        {isError ? (
          <div className="space-y-2 py-8 text-center text-sm text-muted">
            <p>Kalender ketersediaan gagal dimuat.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="font-semibold text-ink underline underline-offset-4"
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center text-[0.6875rem] font-semibold uppercase tracking-wider text-muted">
              {WEEKDAYS.map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>

            <div className={cn("mt-1 grid grid-cols-7 gap-y-1 transition-opacity", isLoading && "opacity-50")}>
              {cells.map((key, i) => {
                if (!key) return <span key={`blank-${i}`} />;

                const entry = dayMap.get(key);
                const st = entry?.status;
                const available = !isLoading && !isError && st === "available";
                const isStart = key === start;
                const isEnd = key === end;
                const isEdge = isStart || isEnd;
                const inRange = Boolean(start && end && key > start && key < end);
                const isToday = key === today;

                // Garis latar yang menyambungkan tanggal awal sampai akhir
                const strip = inRange
                  ? "bg-brand-soft"
                  : isStart && end
                    ? "bg-linear-to-r from-transparent from-50% to-brand-soft to-50%"
                    : isEnd
                      ? "bg-linear-to-l from-transparent from-50% to-brand-soft to-50%"
                      : "";

                let cls = "text-muted/40";
                if (isEdge) cls = "bg-ink text-canvas";
                else if (inRange) cls = "text-brand";
                else if (available) cls = "text-ink hover:bg-surface hover:ring-1 hover:ring-ink";
                else if (st === "booked" || st === "blocked") cls = "text-muted/50 line-through";

                return (
                  <div key={key} className={cn("flex justify-center", strip)}>
                    <button
                      type="button"
                      disabled={!available}
                      onClick={() => pick(key)}
                      aria-label={`${longDate(key)}${st === "booked" || st === "blocked" ? ", tidak tersedia" : ""}`}
                      aria-pressed={isEdge}
                      className={cn(
                        "aspect-square w-full max-w-11 rounded-full text-sm font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand",
                        isToday && !isEdge && "ring-1 ring-signal",
                        cls,
                      )}
                    >
                      {Number(key.slice(8))}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <p className="mt-3 text-xs leading-relaxed text-muted">
          Tanggal dicoret tidak tersedia. Minimal {minRentalDays} hari, maks {maxRentalDays} hari.
          {minRentalDays === 1 && " Klik tanggal yang sama 2× untuk sewa 1 hari."}
        </p>
      </div>

      {stock > 1 && (
        <div className="flex items-center justify-between rounded-2xl bg-canvas px-4 py-3 ring-1 ring-line">
          <div>
            <p className="text-sm font-semibold text-ink">Jumlah unit</p>
            <p className="text-xs text-muted">
              {start ? `Tersedia ${maxAvailableQty} unit di tanggal terpilih` : `Total stok ${stock} unit`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={effectiveQty <= 1}
              aria-label="Kurangi jumlah unit"
              className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-ink disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="w-6 text-center font-display text-base font-bold tabular-nums">{effectiveQty}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxAvailableQty, q + 1))}
              disabled={effectiveQty >= maxAvailableQty}
              aria-label="Tambah jumlah unit"
              className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-ink disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      )}

      <div className="min-h-6 text-sm font-medium text-ink" aria-live="polite">
        {!start && <p className="text-muted">Pilih tanggal mulai sewa.</p>}
        {start && !end && <p>Mulai {shortDate(start)}. Pilih tanggal selesai.</p>}
        {start && end && (
          <p>
            {shortDate(start)} sampai {shortDate(end)} (<AnimatedNumber value={days} /> hari)
          </p>
        )}
      </div>

      <AnimatePresence>
        {days > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4 overflow-hidden"
          >
            <div className="space-y-2.5 rounded-3xl bg-canvas p-4 text-sm text-muted ring-1 ring-line">
              <div className="flex justify-between gap-4">
                <span>
                  {formatRupiah(pricePerDay)} × <AnimatedNumber value={days} /> hari
                  {effectiveQty > 1 ? ` × ${effectiveQty} unit` : ""}
                </span>
                <span className="text-ink">
                  <AnimatedNumber value={formatRupiah(lineTotal)} />
                </span>
              </div>
              {depositTotal > 0 && (
                <div className="flex justify-between gap-4">
                  <span>Uang jaminan{effectiveQty > 1 ? ` (${effectiveQty} unit)` : ""}</span>
                  <span className="text-ink">{formatRupiah(depositTotal)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3 text-ink">
                <span className="font-semibold">Total bayar</span>
                <AnimatedNumber
                  value={formatRupiah(total)}
                  className="font-display text-2xl font-bold tracking-tight"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="customer-note" className="text-xs font-semibold text-muted">
                Catatan untuk toko (opsional)
              </label>
              <textarea
                id="customer-note"
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Contoh: perkiraan jam ambil barang, permintaan khusus, dll."
                maxLength={500}
                className="w-full resize-none rounded-2xl border border-line bg-canvas p-3 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Button
        size="lg"
        variant="signal"
        className="h-14 w-full text-base"
        onClick={submit}
        disabled={!canAcceptOrders || createBooking.isPending || !start || !end || days <= 0}
      >
        {!canAcceptOrders
          ? "Belum menerima pesanan"
          : createBooking.isPending
            ? "Memproses..."
            : "Sewa sekarang"}
      </Button>
    </div>
  );
}
