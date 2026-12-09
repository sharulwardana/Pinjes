"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, ImagePlus, Landmark, QrCode, X } from "lucide-react";
import { useUploadPayment } from "@/features/booking/hooks";
import { ACCEPT_PROOF } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function PaymentUploader({
  bookingId,
  hasBank = true,
  hasQris = false,
}: {
  bookingId: string;
  hasBank?: boolean;
  hasQris?: boolean;
}) {
  const upload = useUploadPayment();
  const [file, setFile] = useState<File | null>(null);
  const [senderName, setSenderName] = useState("");
  const [method, setMethod] = useState<"BANK_TRANSFER" | "QRIS">(hasBank ? "BANK_TRANSFER" : "QRIS");

  const isPdf = file?.type === "application/pdf" || file?.name.toLowerCase().endsWith(".pdf");

  // Pratinjau gambar yang dipilih; URL-nya dibersihkan saat berganti atau komponen ditutup.
  const preview = useMemo(() => (file && !isPdf ? URL.createObjectURL(file) : null), [file, isPdf]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleUpload = () => {
    if (!file || senderName.trim().length < 3) return;
    upload.mutate({ bookingId, file, senderName: senderName.trim(), method });
  };

  return (
    <div className="space-y-5 rounded-3xl bg-canvas p-4 ring-1 ring-line ml:p-5">
      <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Unggah bukti pembayaran</h3>

      {hasBank && hasQris && (
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-muted">Metode yang digunakan</legend>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMethod("BANK_TRANSFER")}
              disabled={upload.isPending}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition",
                method === "BANK_TRANSFER"
                  ? "border-ink bg-ink text-canvas"
                  : "border-line bg-surface text-ink hover:border-ink/40",
              )}
            >
              <Landmark className="size-4" aria-hidden />
              Transfer Bank
            </button>
            <button
              type="button"
              onClick={() => setMethod("QRIS")}
              disabled={upload.isPending}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition",
                method === "QRIS"
                  ? "border-ink bg-ink text-canvas"
                  : "border-line bg-surface text-ink hover:border-ink/40",
              )}
            >
              <QrCode className="size-4" aria-hidden />
              QRIS
            </button>
          </div>
        </fieldset>
      )}

      <div className="space-y-2">
        <Label htmlFor="sender">Nama pengirim (sesuai rekening / e-wallet)</Label>
        <Input
          id="sender"
          placeholder="Budi Santoso"
          autoComplete="name"
          value={senderName}
          onChange={(e) => setSenderName(e.target.value)}
          disabled={upload.isPending}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="file">Foto struk / screenshot / PDF</Label>

        {file ? (
          <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
            {isPdf || !preview ? (
              <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <FileText className="size-7" aria-hidden />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Pratinjau bukti pembayaran" className="size-16 shrink-0 rounded-xl object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
              <p className="text-xs text-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            <button
              type="button"
              onClick={() => setFile(null)}
              disabled={upload.isPending}
              aria-label="Hapus file"
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink disabled:opacity-50"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        ) : (
          <label
            htmlFor="file"
            className={cn(
              "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface px-4 py-8 text-center transition hover:border-ink",
              upload.isPending && "pointer-events-none opacity-50",
            )}
          >
            <ImagePlus className="size-7 text-muted" aria-hidden />
            <span className="text-sm font-semibold text-ink">Pilih file bukti pembayaran</span>
            <span className="text-xs text-muted">JPG, PNG, WebP, atau PDF</span>
          </label>
        )}

        <input
          id="file"
          type="file"
          accept={ACCEPT_PROOF}
          className="sr-only"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          disabled={upload.isPending}
        />
      </div>

      <Button
        size="lg"
        variant="signal"
        className="h-14 w-full text-base"
        onClick={handleUpload}
        disabled={upload.isPending || !file || senderName.trim().length < 3}
      >
        {upload.isPending ? "Mengunggah..." : "Kirim bukti pembayaran"}
      </Button>
    </div>
  );
}
