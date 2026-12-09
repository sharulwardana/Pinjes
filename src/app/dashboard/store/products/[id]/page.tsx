"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarOff, ImagePlus, Star, Trash2, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createProductSchema,
  type CreateProductInput,
  PRODUCT_CATEGORIES,
} from "@/features/products/schemas";
import {
  useDeleteProduct,
  useProductBlockedDates,
  useStoreProduct,
  useToggleProductBlock,
  useUpdateProduct,
  useUploadProductImage,
  type StoreProduct,
} from "@/features/products/hooks";
import { ACCEPT_IMAGES } from "@/lib/files";
import { todayKey } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProductImage } from "@/components/product-image";

function AvailabilityBlockSection({ productId }: { productId: string }) {
  const { data: blockedDates, isLoading } = useProductBlockedDates(productId);
  const toggleBlock = useToggleProductBlock(productId);
  const [date, setDate] = useState(() => todayKey());
  const [endDate, setEndDate] = useState(() => todayKey());
  const [note, setNote] = useState("");
  const [type, setType] = useState<"MAINTENANCE" | "BLOCKED">("MAINTENANCE");

  return (
    <section className="space-y-5 rounded-4xl border border-line bg-surface p-6 shadow-sm md:p-8">
      <div className="border-b border-line pb-4">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-ink">
          <CalendarOff className="size-5 text-brand" aria-hidden />
          Blokir Jadwal Perawatan
        </h2>
        <p className="mt-1 text-sm text-muted">
          Tutup satu hari atau rentang tanggal agar barang tidak bisa dipesan saat servis atau tidak tersedia.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="block-date" className="text-xs font-semibold text-muted">
            Tanggal mulai
          </Label>
          <Input
            id="block-date"
            type="date"
            min={todayKey()}
            value={date}
            onChange={(e) => {
              const next = e.target.value;
              setDate(next);
              if (endDate && next && endDate < next) {
                setEndDate(next);
              }
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="block-end-date" className="text-xs font-semibold text-muted">
            Sampai tanggal
          </Label>
          <Input
            id="block-end-date"
            type="date"
            min={date || todayKey()}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="block-type" className="text-xs font-semibold text-muted">
            Jenis blokir
          </Label>
          <select
            id="block-type"
            value={type}
            onChange={(e) => setType(e.target.value as "MAINTENANCE" | "BLOCKED")}
            className="flex h-12 w-full rounded-2xl border border-line bg-surface px-4 text-sm text-ink focus:border-ink focus:outline-none"
          >
            <option value="MAINTENANCE">Perawatan / Servis</option>
            <option value="BLOCKED">Tidak Tersedia</option>
          </select>
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            variant="default"
            disabled={toggleBlock.isPending || !date}
            onClick={() =>
              toggleBlock.mutate(
                {
                  date,
                  endDate: endDate && endDate > date ? endDate : undefined,
                  blocked: true,
                  type,
                  note: note.trim() || undefined,
                },
                { onSuccess: () => setNote("") },
              )
            }
            className="h-12 w-full lg:w-auto"
          >
            {toggleBlock.isPending ? "Memproses..." : "Blokir tanggal"}
          </Button>
        </div>
      </div>

      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Catatan opsional (contoh: Kalibrasi sensor / dicuci)"
        maxLength={200}
      />

      {isLoading ? (
        <p className="text-xs text-muted">Memuat daftar tanggal diblokir...</p>
      ) : !blockedDates || blockedDates.length === 0 ? (
        <p className="text-xs text-muted">Belum ada tanggal yang diblokir ke depan.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {blockedDates.map((b) => (
            <li
              key={b.id}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas py-1.5 pl-3.5 pr-2 text-xs font-medium text-ink"
            >
              <span>
                {formatDate(b.date, { short: true })} · {b.type === "MAINTENANCE" ? "Perawatan" : "Diblokir"}
                {b.note ? ` (${b.note})` : ""}
              </span>
              <button
                type="button"
                aria-label={`Buka blokir ${b.date}`}
                disabled={toggleBlock.isPending}
                onClick={() => toggleBlock.mutate({ date: b.date, blocked: false })}
                className="grid size-6 place-items-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface EditProductFormProps {
  id: string;
  product: StoreProduct;
}

function EditProductForm({ id, product }: EditProductFormProps) {
  const updateMut = useUpdateProduct();
  const deleteMut = useDeleteProduct();
  const uploadMut = useUploadProductImage();
  const [photos, setPhotos] = useState<string[]>(product.photos ?? []);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: product.name,
      category: product.category,
      description: product.description,
      pricePerDay: product.pricePerDay,
      deposit: product.securityDeposit ?? product.deposit ?? 0,
      stock: product.stock,
      minRentalDays: product.minRentalDays ?? 1,
      maxRentalDays: product.maxRentalDays ?? 30,
      rentalTerms: product.rentalTerms ?? "",
      status: product.status ?? "ACTIVE",
      photos: product.photos ?? [],
    },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const path = await uploadMut.mutateAsync(file);
      const newPhotos = [...photos, path];
      setPhotos(newPhotos);
      setValue("photos", newPhotos, { shouldValidate: true });
    } catch {
      // toast handled in hook
    } finally {
      e.target.value = "";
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
    updateMut.mutate({ id, data });
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard/store/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> Kembali ke daftar barang
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">
            Edit Barang
          </h1>
          <p className="mt-1 text-sm text-muted">Perbarui tarif, stok, atau rincian barang sewa.</p>
        </div>

        {product.status !== "INACTIVE" && (
          confirmDeactivate ? (
            <div className="flex items-center gap-2 rounded-full bg-danger/10 p-1.5 pl-4 ring-1 ring-danger/25">
              <span className="text-xs font-semibold text-danger">Yakin nonaktifkan?</span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleteMut.isPending}
                onClick={() => deleteMut.mutate(id)}
                className="h-8 rounded-full text-xs"
              >
                {deleteMut.isPending ? "..." : "Ya"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDeactivate(false)}
                className="h-8 rounded-full text-xs"
              >
                Batal
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDeactivate(true)}
              className="rounded-full"
            >
              <Trash2 className="size-4" />
              Nonaktifkan
            </Button>
          )
        )}
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-4xl border border-line bg-surface p-6 shadow-sm md:p-8"
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="name">Nama Barang</Label>
          <Input id="name" {...register("name")} disabled={updateMut.isPending} />
          {errors.name && <p className="text-xs text-danger">{errors.name.message as string}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="category">Kategori</Label>
            <select
              id="category"
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-sm capitalize text-ink transition focus:border-ink focus:outline-none"
              {...register("category")}
              disabled={updateMut.isPending}
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category && <p className="text-xs text-danger">{errors.category.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status Tampil</Label>
            <select
              id="status"
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-sm text-ink transition focus:border-ink focus:outline-none"
              {...register("status")}
              disabled={updateMut.isPending}
            >
              <option value="ACTIVE">Aktif (Tampil di pencarian)</option>
              <option value="DRAFT">Draf (Disembunyikan)</option>
              <option value="INACTIVE">Nonaktif</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Deskripsi Barang</Label>
          <Textarea
            id="description"
            rows={4}
            className="rounded-2xl"
            {...register("description")}
            disabled={updateMut.isPending}
          />
          {errors.description && <p className="text-xs text-danger">{errors.description.message as string}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="pricePerDay">Tarif Sewa / Hari (Rp)</Label>
            <Input
              id="pricePerDay"
              type="number"
              {...register("pricePerDay")}
              disabled={updateMut.isPending}
            />
            {errors.pricePerDay && <p className="text-xs text-danger">{errors.pricePerDay.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="deposit">Uang Jaminan (Rp)</Label>
            <Input
              id="deposit"
              type="number"
              {...register("deposit")}
              disabled={updateMut.isPending}
            />
            {errors.deposit && <p className="text-xs text-danger">{errors.deposit.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="stock">Stok Unit Tersedia</Label>
            <Input id="stock" type="number" {...register("stock")} disabled={updateMut.isPending} />
            {errors.stock && <p className="text-xs text-danger">{errors.stock.message as string}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="minRentalDays">Minimal Hari Sewa</Label>
            <Input
              id="minRentalDays"
              type="number"
              min={1}
              {...register("minRentalDays")}
              disabled={updateMut.isPending}
            />
            {errors.minRentalDays && <p className="text-xs text-danger">{errors.minRentalDays.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxRentalDays">Maksimal Hari Sewa</Label>
            <Input
              id="maxRentalDays"
              type="number"
              min={1}
              {...register("maxRentalDays")}
              disabled={updateMut.isPending}
            />
            {errors.maxRentalDays && <p className="text-xs text-danger">{errors.maxRentalDays.message as string}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="rentalTerms">Syarat & Ketentuan Sewa</Label>
          <Textarea
            id="rentalTerms"
            rows={3}
            className="rounded-2xl"
            {...register("rentalTerms")}
            disabled={updateMut.isPending}
          />
          {errors.rentalTerms && <p className="text-xs text-danger">{errors.rentalTerms.message as string}</p>}
        </div>

        <div className="space-y-3 border-t border-line pt-6">
          <div className="flex items-center justify-between">
            <Label>Foto Barang (Min 1, Maks 5 • maks. 4 MB/foto)</Label>
            <span className="text-xs text-muted">{photos.length}/5 foto</span>
          </div>

          <div className="flex flex-wrap gap-3">
            {photos.map((photo, i) => (
              <div
                key={photo}
                className="relative size-28 overflow-hidden rounded-2xl border border-line bg-canvas shadow-xs"
              >
                <ProductImage path={photo} alt={`Foto barang ${i + 1}`} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={`Hapus foto ${i + 1}`}
                  className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/85 text-canvas shadow transition hover:bg-danger"
                  onClick={() => removePhoto(i)}
                >
                  <X className="size-3.5" />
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
              <label className="flex size-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-canvas text-muted transition hover:border-ink hover:text-ink">
                <ImagePlus className="size-6" />
                <span className="text-[0.6875rem] font-semibold">Upload</span>
                <input
                  type="file"
                  accept={ACCEPT_IMAGES}
                  className="hidden"
                  onChange={handleUpload}
                  disabled={uploadMut.isPending || updateMut.isPending}
                />
              </label>
            )}
          </div>
          {errors.photos && <p className="text-xs text-danger">{errors.photos.message as string}</p>}
        </div>

        <div className="flex gap-3 border-t border-line pt-6">
          <Button
            type="submit"
            size="lg"
            variant="signal"
            className="h-12 flex-1 text-base font-bold text-ink"
            disabled={updateMut.isPending || uploadMut.isPending}
          >
            {updateMut.isPending ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
          <Button asChild variant="outline" size="lg" className="h-12">
            <Link href="/dashboard/store/products">Batal</Link>
          </Button>
        </div>
      </form>

      <AvailabilityBlockSection productId={id} />
    </div>
  );
}

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: product, isLoading, isError } = useStoreProduct(id);

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-muted">
        Memuat data barang...
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="space-y-4 py-20 text-center">
        <p className="text-base font-semibold text-ink">Barang tidak ditemukan.</p>
        <Link
          href="/dashboard/store/products"
          className="inline-flex text-sm font-semibold text-brand underline underline-offset-4"
        >
          Kembali ke daftar barang
        </Link>
      </div>
    );
  }

  return <EditProductForm id={id} product={product} />;
}
