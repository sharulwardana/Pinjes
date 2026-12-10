"use client";

import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Landmark, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { createDepositSchema, type CreateDepositInput } from "@/features/deposit/schemas";
import { useTopupDeposit } from "@/features/deposit/hooks";
import { todayKey } from "@/lib/dates";
import { ACCEPT_PROOF, validateUploadFile } from "@/lib/files";
import { errorMessage, uploadFileRequest } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";

export interface PlatformAccount {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export function DepositForm({
  platformAccount = null,
  minimumDeposit = 50000,
}: {
  platformAccount?: PlatformAccount | null;
  minimumDeposit?: number;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const topupMut = useTopupDeposit();
  const today = todayKey();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createDepositSchema),
    defaultValues: {
      amount: minimumDeposit,
      transferDate: today,
      senderBank: "",
      senderName: "",
      proofFileId: "",
    },
  });

  const proofFileId = useWatch({ control, name: "proofFileId" });
  const isPdf = selectedFile?.type === "application/pdf" || selectedFile?.name.toLowerCase().endsWith(".pdf");

  const previewUrl = useMemo(
    () => (selectedFile && !isPdf ? URL.createObjectURL(selectedFile) : null),
    [selectedFile, isPdf],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const onSubmit = (data: CreateDepositInput) => {
    if (data.transferDate > today) {
      setError("transferDate", { message: "Tanggal transfer tidak boleh di masa depan." });
      return;
    }
    if (data.amount < minimumDeposit) {
      setError("amount", { message: `Minimal top-up Rp ${minimumDeposit.toLocaleString("id-ID")}.` });
      return;
    }
    topupMut.mutate(data, {
      onSuccess: () => {
        reset({
          amount: minimumDeposit,
          transferDate: today,
          senderBank: "",
          senderName: "",
          proofFileId: "",
        });
        setSelectedFile(null);
        router.refresh();
      },
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fileErr = validateUploadFile(file, true);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadFileRequest(file, "deposit-proof");
      setSelectedFile(file);
      setValue("proofFileId", uploaded.path, { shouldValidate: true });
      toast.success("Bukti transfer berhasil diunggah.");
    } catch (err) {
      toast.error(errorMessage(err, "Gagal mengunggah bukti transfer."));
    } finally {
      setUploading(false);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    setValue("proofFileId", "", { shouldValidate: true });
  };

  const inputClass =
    "w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-base text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-signal/50 sm:px-4 sm:text-sm";

  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6">
      <h2 className="mb-3 font-display text-lg font-bold tracking-tight text-ink">Permintaan Top-up</h2>

      {platformAccount ? (
        <div className="mb-6 space-y-3 rounded-2xl bg-canvas p-3.5 ring-1 ring-line xs:p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
              <Landmark className="size-4.5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-ink">{platformAccount.bankName}</p>
              <p className="break-all font-mono text-base font-bold tracking-tight text-ink">
                {platformAccount.accountNumber}
              </p>
              <p className="text-xs text-muted">a.n. {platformAccount.accountName}</p>
            </div>
          </div>
          <CopyButton value={platformAccount.accountNumber} label="Salin nomor rekening" className="h-9 text-xs" />
        </div>
      ) : (
        <div className="mb-6 rounded-2xl bg-warning/15 p-4 text-sm text-ink ring-1 ring-warning/30">
          Rekening tujuan top-up belum diatur. Hubungi admin PinjeS sebelum melakukan transfer.
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="deposit-amount" className="mb-1.5 block text-xs font-semibold text-muted">
            Jumlah Transfer (Rp)
          </label>
          <input
            id="deposit-amount"
            type="number"
            inputMode="numeric"
            min={minimumDeposit}
            {...register("amount")}
            className={inputClass}
            placeholder={String(minimumDeposit)}
          />
          {errors.amount && <p role="alert" className="mt-1 text-xs text-danger">{errors.amount.message as string}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sender-bank" className="mb-1.5 block text-xs font-semibold text-muted">
              Bank Asal
            </label>
            <input
              id="sender-bank"
              {...register("senderBank")}
              className={inputClass}
              placeholder="Contoh: BCA"
            />
            {errors.senderBank && <p role="alert" className="mt-1 text-xs text-danger">{errors.senderBank.message as string}</p>}
          </div>
          <div>
            <label htmlFor="sender-name" className="mb-1.5 block text-xs font-semibold text-muted">
              Nama Pengirim
            </label>
            <input
              id="sender-name"
              autoComplete="name"
              {...register("senderName")}
              className={inputClass}
              placeholder="Sesuai rekening"
            />
            {errors.senderName && <p role="alert" className="mt-1 text-xs text-danger">{errors.senderName.message as string}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="transfer-date" className="mb-1.5 block text-xs font-semibold text-muted">
            Tanggal Transfer
          </label>
          <input
            id="transfer-date"
            type="date"
            max={today}
            {...register("transferDate")}
            className={inputClass}
          />
          {errors.transferDate && <p role="alert" className="mt-1 text-xs text-danger">{errors.transferDate.message as string}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="proof-upload" className="block text-xs font-semibold text-muted">
            Bukti Transfer (maks. 4 MB)
          </label>
          <input
            type="file"
            accept={ACCEPT_PROOF}
            className="sr-only"
            id="proof-upload"
            onChange={handleFileUpload}
            disabled={uploading || topupMut.isPending}
          />

          {proofFileId && selectedFile ? (
            <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3 ring-1 ring-line">
              {isPdf || !previewUrl ? (
                <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                  <FileText className="size-6" aria-hidden />
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Pratinjau bukti top-up"
                  className="size-14 shrink-0 rounded-xl object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">{selectedFile.name}</p>
                <p className="text-[0.6875rem] text-muted">
                  {selectedFile.size < 1024 * 1024
                    ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB`
                    : `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`}{" "}
                  • Siap dikirim
                </p>
              </div>
              <button
                type="button"
                onClick={clearFile}
                disabled={uploading || topupMut.isPending}
                aria-label="Hapus bukti transfer"
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink disabled:opacity-50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <label
              htmlFor="proof-upload"
              className={cn(
                "flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-canvas px-4 py-4 text-center text-xs font-semibold text-ink transition hover:border-ink",
                (uploading || topupMut.isPending) && "pointer-events-none opacity-50",
              )}
            >
              <UploadCloud className="size-4 shrink-0 text-muted" aria-hidden />
              <span>{uploading ? "Mengunggah bukti..." : "Pilih foto atau PDF bukti transfer"}</span>
            </label>
          )}
          {errors.proofFileId && <p role="alert" className="text-xs text-danger">{errors.proofFileId.message as string}</p>}
        </div>

        <Button
          type="submit"
          variant="signal"
          size="lg"
          className="w-full rounded-full font-semibold text-ink"
          disabled={!platformAccount || isSubmitting || topupMut.isPending || uploading || !proofFileId}
        >
          {isSubmitting || topupMut.isPending ? "Memproses..." : "Kirim Permintaan Top-up"}
        </Button>
      </form>
    </div>
  );
}
