"use client";

import { useState } from "react";
import { useConfirmPayment } from "@/features/booking/hooks";
import { errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";

export function ConfirmPaymentBtn({ bookingId }: { bookingId: string }) {
  const confirm = useConfirmPayment();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        className="w-full rounded-full bg-brand text-accent-foreground hover:bg-brand/90"
        onClick={() => setConfirming(true)}
        disabled={confirm.isPending}
      >
        Konfirmasi pembayaran
      </Button>
    );
  }

  return (
    <div className="w-full space-y-2.5 rounded-2xl bg-brand-soft/60 p-3.5 ring-1 ring-brand/25">
      <p className="text-xs font-medium leading-relaxed text-ink">
        Pastikan dana sudah benar-benar masuk ke rekening tokomu sebelum menyetujui.
      </p>
      {confirm.isError && (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMessage(confirm.error, "Gagal mengonfirmasi pembayaran.")}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 rounded-full bg-brand text-xs font-semibold text-accent-foreground hover:bg-brand/90"
          onClick={() => confirm.mutate(bookingId)}
          disabled={confirm.isPending}
        >
          {confirm.isPending ? "Memproses..." : "Ya, konfirmasi"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full text-xs"
          onClick={() => setConfirming(false)}
          disabled={confirm.isPending}
        >
          Batal
        </Button>
      </div>
    </div>
  );
}
