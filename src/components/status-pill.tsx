import { BOOKING_STATUS_META, type BookingStatus, type Tone } from "@/features/booking/status";
import { cn } from "@/lib/utils";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-line/70 text-muted",
  accent: "bg-brand-soft text-brand",
  success: "bg-success/12 text-success",
  warning: "bg-warning/20 text-ink ring-1 ring-inset ring-warning/35",
  danger: "bg-danger/12 text-danger",
  info: "bg-info/12 text-info",
};

/** Label status pesanan dengan warna sesuai tone di state machine. */
export function StatusPill({ status, className }: { status: BookingStatus; className?: string }) {
  const meta = BOOKING_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
        TONE_CLASS[meta.tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  );
}
