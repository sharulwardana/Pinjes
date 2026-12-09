"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorMessage, fetchApi } from "@/lib/client-api";
import { Button } from "@/components/ui/button";

export function CancelOrderBtn({
  bookingId,
  byStore = false,
}: {
  bookingId: string;
  byStore?: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setError("");
    setLoading(true);
    try {
      await fetchApi("/api/bookings/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          status: "CANCELLED",
          reason: byStore ? "Dibatalkan oleh toko" : "Dibatalkan oleh pelanggan",
        }),
      });
      setConfirming(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Gagal membatalkan pesanan."));
    } finally {
      setLoading(false);
    }
  }

  if (!confirming) {
    return (
      <Button
        variant="outline"
        className="w-full rounded-full border-danger/30 text-danger hover:bg-danger/10"
        onClick={() => setConfirming(true)}
      >
        Batalkan pesanan
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl bg-danger/10 p-4 ring-1 ring-danger/25">
      <p className="text-sm font-medium text-ink">
        {byStore
          ? "Yakin ingin membatalkan pesanan ini? Saldo komisi layanan yang terpotong akan dikembalikan ke saldo tokomu dan tanggal sewa kembali tersedia."
          : "Yakin ingin membatalkan pesanan ini? Tanggalnya akan dilepas untuk penyewa lain."}
      </p>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          variant="destructive"
          className="flex-1 rounded-full"
          onClick={cancel}
          disabled={loading}
        >
          {loading ? "Memproses..." : "Ya, batalkan"}
        </Button>
        <Button
          variant="outline"
          className="rounded-full"
          onClick={() => setConfirming(false)}
          disabled={loading}
        >
          Tidak
        </Button>
      </div>
    </div>
  );
}
