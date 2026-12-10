"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Star, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createProductSchema, type CreateProductInput, PRODUCT_CATEGORIES } from "@/features/products/schemas";
import { useCreateProduct, useUploadProductImage } from "@/features/products/hooks";
import { toast } from "sonner";
import { ACCEPT_IMAGES, validateUploadFile } from "@/lib/files";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProductImage } from "@/components/product-image";

export default function NewProductPage() {
  const createMut = useCreateProduct();
  const uploadMut = useUploadProductImage();
  const [photos, setPhotos] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      status: "ACTIVE",
      photos: [],
      stock: 1,
      deposit: 0,
      minRentalDays: 1,
      maxRentalDays: 30,
      rentalTerms: "",
    },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fileErr = validateUploadFile(file, false);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }

    try {
      const path = await uploadMut.mutateAsync(file);
      const newPhotos = [...photos, path];
      setPhotos(newPhotos);
      setValue("photos", newPhotos, { shouldValidate: true });
    } catch {
      // toast handled in hook
    }
  };

  const removePhoto = (index: number) => {
    const newPhotos = [...photos];
    newPhotos.splice(index, 1);
    setPhotos(newPhotos);
    setValue("photos", newPhotos, { shouldValidate: true });
  };

  const makeCover = (index: number) => {
    if (index === 0) return;
    const next = [...photos];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    setPhotos(next);
    setValue("photos", next, { shouldValidate: true });
  };

  const onSubmit = (data: CreateProductInput) => {
    createMut.mutate(data);
  };

  return (
    <div className="max-w-3xl space-y-6 xs:space-y-8 3xl:max-w-4xl">
      <div>
        <Link
          href="/dashboard/store/products"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Kembali ke daftar barang
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink xs:text-3xl md:text-4xl">
          Tambah Barang Baru
        </h1>
        <p className="mt-1 text-sm text-muted">Lengkapi data barang rental yang ingin kamu sewakan.</p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-4xl xs:p-5 md:p-8"
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="name">Nama Barang</Label>
          <Input
            id="name"
            placeholder="Contoh: Kamera Sony A7 IV Body Only"
            {...register("name")}
            disabled={createMut.isPending}
          />
          {errors.name && <p className="text-xs text-danger">{errors.name.message as string}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="category">Kategori</Label>
            <select
              id="category"
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-base capitalize text-ink transition focus:border-ink focus:outline-none sm:text-sm"
              {...register("category")}
              disabled={createMut.isPending}
            >
              <option value="">-- Pilih Kategori --</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category && <p role="alert" className="text-xs text-danger">{errors.category.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status Tampil</Label>
            <select
              id="status"
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-base text-ink transition focus:border-ink focus:outline-none sm:text-sm"
              {...register("status")}
              disabled={createMut.isPending}
            >
              <option value="ACTIVE">Aktif (Langsung tampil)</option>
              <option value="DRAFT">Draf (Disembunyikan)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Deskripsi Barang</Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Jelaskan kondisi barang, kelengkapan unit, aksesori bawaan, dsb..."
            className="rounded-2xl"
            {...register("description")}
            disabled={createMut.isPending}
          />
          {errors.description && <p className="text-xs text-danger">{errors.description.message as string}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="pricePerDay">Tarif Sewa / Hari (Rp)</Label>
            <Input
              id="pricePerDay"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="75000"
              {...register("pricePerDay")}
              disabled={createMut.isPending}
            />
            {errors.pricePerDay && <p role="alert" className="text-xs text-danger">{errors.pricePerDay.message as string}</p>}
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="deposit">Uang Jaminan (Rp)</Label>
            <Input
              id="deposit"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="0"
              {...register("deposit")}
              disabled={createMut.isPending}
            />
            {errors.deposit && <p role="alert" className="text-xs text-danger">{errors.deposit.message as string}</p>}
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="stock">Stok Unit Tersedia</Label>
            <Input
              id="stock"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="1"
              {...register("stock")}
              disabled={createMut.isPending}
            />
            {errors.stock && <p role="alert" className="text-xs text-danger">{errors.stock.message as string}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="minRentalDays">Minimal Hari Sewa</Label>
            <Input
              id="minRentalDays"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="1"
              {...register("minRentalDays")}
              disabled={createMut.isPending}
            />
            {errors.minRentalDays && <p role="alert" className="text-xs text-danger">{errors.minRentalDays.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxRentalDays">Maksimal Hari Sewa</Label>
            <Input
              id="maxRentalDays"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="30"
              {...register("maxRentalDays")}
              disabled={createMut.isPending}
            />
            {errors.maxRentalDays && <p role="alert" className="text-xs text-danger">{errors.maxRentalDays.message as string}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="rentalTerms">Syarat & Ketentuan Sewa (Opsional)</Label>
          <Textarea
            id="rentalTerms"
            rows={3}
            placeholder="Contoh: Wajib meninggalkan e-KTP asli saat pengambilan barang, denda keterlambatan Rp 50.000/hari..."
            className="rounded-2xl"
            {...register("rentalTerms")}
            disabled={createMut.isPending}
          />
          {errors.rentalTerms && <p className="text-xs text-danger">{errors.rentalTerms.message as string}</p>}
        </div>

        <div className="space-y-3 border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Label>Foto Barang (Min 1, Maks 5 • maks. 4 MB/foto)</Label>
            <span className="shrink-0 text-xs text-muted">{photos.length}/5 foto</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 xs:grid-cols-3 sm:flex sm:flex-wrap sm:gap-3">
            {photos.map((photo, i) => (
              <div
                key={`${photo}-${i}`}
                className="relative aspect-square w-full overflow-hidden rounded-2xl border border-line bg-canvas shadow-xs sm:size-28"
              >
                <ProductImage path={photo} alt={`Foto barang ${i + 1}`} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={`Hapus foto ${i + 1}`}
                  className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/85 text-canvas shadow transition hover:bg-danger"
                  onClick={() => removePhoto(i)}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
                {i === 0 ? (
                  <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2 py-0.5 text-[0.625rem] font-semibold text-canvas">
                    <Star className="size-2.5 fill-signal text-signal" aria-hidden />
                    Sampul
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeCover(i)}
                    className="absolute bottom-1.5 left-1.5 rounded-full bg-surface/90 px-2 py-0.5 text-[0.625rem] font-semibold text-ink shadow backdrop-blur transition hover:bg-surface"
                  >
                    Jadikan sampul
                  </button>
                )}
              </div>
            ))}

            {photos.length < 5 && (
              <label
                className={cn(
                  "flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-canvas text-muted transition focus-within:ring-2 focus-within:ring-brand hover:border-ink hover:text-ink sm:size-28",
                  (uploadMut.isPending || createMut.isPending) && "pointer-events-none opacity-50",
                )}
              >
                <ImagePlus className="size-6" aria-hidden />
                <span className="text-[0.6875rem] font-semibold">
                  {uploadMut.isPending ? "Mengunggah..." : "Upload"}
                </span>
                <input
                  type="file"
                  accept={ACCEPT_IMAGES}
                  className="sr-only"
                  onChange={handleUpload}
                  disabled={uploadMut.isPending || createMut.isPending}
                />
              </label>
            )}
          </div>
          {errors.photos && <p role="alert" className="text-xs text-danger">{errors.photos.message as string}</p>}
        </div>

        <div className="border-t border-line pt-6">
          <Button
            type="submit"
            size="lg"
            variant="signal"
            className="h-12 w-full text-base font-bold text-ink"
            disabled={createMut.isPending || uploadMut.isPending}
          >
            {createMut.isPending ? "Menyimpan..." : "Simpan Barang"}
          </Button>
        </div>
      </form>
    </div>
  );
}
