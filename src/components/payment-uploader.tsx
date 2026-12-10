"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, ImagePlus, Landmark, QrCode, X } from "lucide-react";
import { useUploadPayment } from "@/features/booking/hooks";
import { ACCEPT_PROOF, validateUploadFile } from "@/lib/files";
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
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [senderName, setSenderName] = useState("");
  const [method, setMethod] = useState<"BANK_TRANSFER" | "QRIS">(hasBank ? "BANK_TRANSFER" : "QRIS");

  const isPdf = file?.type === "application/pdf" || file?.name.toLowerCase().endsWith(".pdf");

  const preview = useMemo(() => (file && !isPdf ? URL.createObjectURL(file) : null), [file, isPdf]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const trimmedSender = senderName.trim();
  const canSubmit = Boolean(file) && trimmedSender.length >= 3 && !fileError;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    e.target.value = "";
    if (!selected) return;
    const fileErr = validateUploadFile(selected, true);
    if (fileErr) {
      setFile(null);
      setFileError(fileErr);
      return;
    }
    setFileError("");
    setFile(selected);
  };

  const handleUpload = () => {
    if (!file) {
      setFileError("Pilih file bukti pembayaran terlebih dahulu.");
      return;
    }
    if (trimmedSender.length < 3) {
      return;
    }
    upload.mutate({ bookingId, file, senderName: trimmedSender, method });
  };

  return (
    <div className="space-y-5 rounded-3xl bg-canvas p-3.5 ring-1 ring-line xs:p-4 ml:p-5">
      <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Unggah bukti pembayaran</h3>

      {hasBank && hasQris && (
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-muted">Metode yang digunakan</legend>
          <div className="grid grid-cols-2 gap-2 xs:gap-2.5">
            <button
              type="button"
              onClick={() => setMethod("BANK_TRANSFER")}
              disabled={upload.isPending}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-[0.7rem] font-semibold transition xs:gap-2 xs:px-3 xs:text-xs",
                method === "BANK_TRANSFER"
                  ? "border-ink bg-ink text-canvas"
                  : "border-line bg-surface text-ink hover:border-ink/40",
              )}
            >
              <Landmark className="size-3.5 shrink-0 xs:size-4" aria-hidden />
              <span className="truncate">Transfer Bank</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod("QRIS")}
              disabled={upload.isPending}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-[0.7rem] font-semibold transition xs:gap-2 xs:px-3 xs:text-xs",
                method === "QRIS"
                  ? "border-ink bg-ink text-canvas"
                  : "border-line bg-surface text-ink hover:border-ink/40",
              )}
            >
              <QrCode className="size-3.5 shrink-0 xs:size-4" aria-hidden />
              <span className="truncate">QRIS</span>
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
          aria-invalid={senderName.length > 0 && trimmedSender.length < 3}
          disabled={upload.isPending}
        />
        {senderName.length > 0 && trimmedSender.length < 3 && (
          <p className="text-xs text-danger">Masukkan nama pengirim minimal 3 karakter.</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="payment-proof-file">Foto struk / screenshot / PDF</Label>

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
              <p className="text-xs text-muted">
                {file.size < 1024 * 1024
                  ? `${Math.max(1, Math.round(file.size / 1024))} KB`
                  : `${(file.size / 1024 / 1024).toFixed(2)} MB`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setFileError("");
                if (inputRef.current) inputRef.current.value = "";
              }}
              disabled={upload.isPending}
              aria-label="Hapus file"
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink disabled:opacity-50"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        ) : (
          <label
            htmlFor="payment-proof-file"
            className={cn(
              "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface px-4 py-8 text-center transition hover:border-ink",
              upload.isPending && "pointer-events-none opacity-50",
            )}
          >
            <ImagePlus className="size-7 text-muted" aria-hidden />
            <span className="text-sm font-semibold text-ink">Pilih file bukti pembayaran</span>
            <span className="text-xs text-muted">JPG, PNG, WebP, atau PDF (maks. 4 MB)</span>
          </label>
        )}

        <input
          ref={inputRef}
          id="payment-proof-file"
          type="file"
          accept={ACCEPT_PROOF}
          className="sr-only"
          onChange={handleFileChange}
          disabled={upload.isPending}
        />
        {fileError && (
          <p role="alert" className="text-xs font-medium text-danger">
            {fileError}
          </p>
        )}
      </div>

      <Button
        size="lg"
        variant="signal"
        className="h-14 w-full text-base"
        onClick={handleUpload}
        disabled={upload.isPending || !canSubmit}
      >
        {upload.isPending ? "Mengunggah..." : "Kirim bukti pembayaran"}
      </Button>
      {!canSubmit && !fileError && (
        <p className="text-center text-xs text-muted">
          Isi nama pengirim dan unggah bukti transfer agar tombol kirim aktif.
        </p>
      )}
    </div>
  );
}
