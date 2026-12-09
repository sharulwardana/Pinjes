"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorMessage, fetchApi } from "@/lib/client-api";
import { Button } from "@/components/ui/button";

export function RejectPaymentBtn({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (reason.trim().length < 3) {
      setError("Tulis alasan penolakan minimal 3 karakter.");
      return;
    }
    setLoading(true);
    try {
      await fetchApi("/api/bookings/payment/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, reason: reason.trim() }),
      });
      setOpen(false);
      setReason("");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Gagal menolak pembayaran."));
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        className="w-full rounded-full border-danger/30 text-danger hover:bg-danger/10"
        onClick={() => setOpen(true)}
      >
        Tolak pembayaran
      </Button>
    );
  }

  return (
    <div className="w-full space-y-2.5 rounded-2xl bg-canvas p-3.5 ring-1 ring-line">
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        rows={3}
        placeholder="Alasan penolakan, misalnya nominal tidak sesuai..."
        aria-label="Alasan penolakan pembayaran"
        className="w-full resize-none rounded-xl border border-line bg-surface p-2.5 text-xs text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          className="flex-1 rounded-full text-xs font-semibold"
          onClick={submit}
          disabled={loading}
        >
          {loading ? "Memproses..." : "Kirim penolakan"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full text-xs"
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          disabled={loading}
        >
          Batal
        </Button>
      </div>
    </div>
  );
}
