"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Star, X } from "lucide-react";
import { toast } from "sonner";
import { createReviewSchema, CreateReviewInput } from "@/features/reviews/schemas";
import { useSubmitReview } from "@/features/reviews/hooks";
import { errorMessage, uploadFileRequest } from "@/lib/client-api";
import { ACCEPT_IMAGES, validateUploadFile } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

const RATING_LABEL = ["", "Kurang", "Cukup", "Baik", "Sangat baik", "Luar biasa"];

export function ReviewForm({ bookingId, productId }: { bookingId: string; productId: string }) {
  const submitMut = useSubmitReview();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createReviewSchema),
    defaultValues: { bookingId, productId, rating: 5, comment: "", photoPath: undefined },
  });

  const watchedRating = useWatch({ control, name: "rating" });
  const photoPath = useWatch({ control, name: "photoPath" });
  const rating = Number(watchedRating) || 0;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fileErr = validateUploadFile(file, false);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadFileRequest(file, "review");
      setValue("photoPath", uploaded.path, { shouldValidate: true });
      toast.success("Foto ulasan diunggah.");
    } catch (err) {
      toast.error(errorMessage(err, "Gagal mengunggah foto."));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onSubmit = (data: CreateReviewInput) => {
    submitMut.mutate({ ...data, photoPath: photoPath || undefined });
  };

  if (submitMut.isSuccess) {
    return (
      <div className="rounded-3xl bg-brand-soft/60 p-5 text-sm text-ink ring-1 ring-brand/25">
        <p className="font-display text-lg font-semibold tracking-tight">Ulasan terkirim!</p>
        <p className="mt-1">Terima kasih telah menyewa dan memberikan ulasan.</p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-surface p-4 ring-1 ring-line xs:p-5 md:p-6">
      <h3 className="font-display text-xl font-bold tracking-tight text-ink">Beri ulasan</h3>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold text-ink">Penilaian</legend>
          <div className="mt-2 flex flex-wrap items-center gap-x-0.5 gap-y-1 xs:gap-x-1" role="radiogroup" aria-label="Penilaian bintang">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} bintang`}
                onClick={() => setValue("rating", n, { shouldValidate: true })}
                className="grid size-10 place-items-center rounded-full transition active:scale-90 xs:size-11"
              >
                <Star
                  className={cn(
                    "size-7 transition-colors duration-200 xs:size-8",
                    n <= rating ? "fill-amber-400 text-amber-400" : "fill-transparent text-line",
                  )}
                  aria-hidden
                />
              </button>
            ))}
            <span className="ml-1.5 text-sm font-medium text-muted xs:ml-2" aria-live="polite">
              {RATING_LABEL[rating]}
            </span>
          </div>
          <input type="hidden" {...register("rating", { valueAsNumber: true })} />
          {errors.rating && (
            <p role="alert" className="mt-1 text-xs text-danger">
              {errors.rating.message as string}
            </p>
          )}
        </fieldset>

        <div>
          <label htmlFor="comment" className="mb-2 block text-sm font-semibold text-ink">
            Komentar
          </label>
          <textarea
            id="comment"
            {...register("comment")}
            rows={4}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/70 transition focus:border-ink focus:outline-none focus:ring-4 focus:ring-signal/50"
            placeholder="Bagaimana pengalamanmu menyewa barang ini?"
          ></textarea>
          {errors.comment && (
            <p role="alert" className="mt-1 text-xs text-danger">
              {errors.comment.message as string}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-ink">Foto barang (opsional)</span>
          {photoPath ? (
            <div className="relative size-24 overflow-hidden rounded-2xl border border-line bg-canvas">
              <ProductImage path={photoPath} alt="Foto ulasan" className="size-full object-cover" />
              <button
                type="button"
                aria-label="Hapus foto ulasan"
                onClick={() => setValue("photoPath", undefined)}
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/80 text-canvas"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-ink transition focus-within:ring-2 focus-within:ring-brand hover:border-ink">
              <ImagePlus className="size-4 text-muted" aria-hidden />
              {uploadingPhoto ? "Mengunggah..." : "Tambah foto"}
              <input
                type="file"
                accept={ACCEPT_IMAGES}
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto || submitMut.isPending}
                className="sr-only"
              />
            </label>
          )}
        </div>

        <Button type="submit" size="lg" disabled={isSubmitting || submitMut.isPending || uploadingPhoto} className="w-full">
          {isSubmitting || submitMut.isPending ? "Mengirim..." : "Kirim ulasan"}
        </Button>
      </form>
    </div>
  );
}
