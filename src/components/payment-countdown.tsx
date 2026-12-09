"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Batas waktu pembayaran habis";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `Sisa waktu ${h} jam ${String(m).padStart(2, "0")} menit`;
  if (m > 0) return `Sisa waktu ${m} menit ${String(s).padStart(2, "0")} detik`;
  return `Sisa waktu ${s} detik`;
}

export function PaymentCountdown({ dueAt, formattedDue }: { dueAt: string; formattedDue: string }) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    const target = new Date(dueAt).getTime();
    const tick = () => setRemainingMs(Math.max(0, target - Date.now()));
    const raf = window.requestAnimationFrame(tick);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, [dueAt]);

  const urgent = remainingMs !== null && remainingMs < 30 * 60 * 1000;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <p className="flex items-center gap-2 text-muted">
        <Clock className="size-4 shrink-0" aria-hidden />
        Batas waktu: <span className="font-semibold text-ink">{formattedDue} WIB</span>
      </p>
      {remainingMs !== null && (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
            remainingMs === 0
              ? "bg-danger/10 text-danger"
              : urgent
                ? "bg-warning/15 text-warning"
                : "bg-signal/50 text-ink"
          }`}
        >
          {formatRemaining(remainingMs)}
        </span>
      )}
    </div>
  );
}
