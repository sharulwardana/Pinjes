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
import { toast } from "sonner";
import { ACCEPT_IMAGES, validateUploadFile } from "@/lib/files";
import { cn } from "@/lib/utils";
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

  const handleBlock = () => {
    if (!date) return;
    if (endDate && endDate < date) {
      toast.error("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
      return;
    }
    toggleBlock.mutate(
      {
        date,
        endDate: endDate && endDate > date ? endDate : undefined,
        blocked: true,
        type,
        note: note.trim() || undefined,
      },
      { onSuccess: () => setNote("") },
    );
  };

  return (
    <section className="space-y-5 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-4xl xs:p-5 md:p-8">
      <div className="border-b border-line pb-4">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-ink">
          <CalendarOff className="size-5 shrink-0 text-brand" aria-hidden />
          Blokir Jadwal Perawatan
        </h2>
        <p className="mt-1 text-sm text-muted">
          Tutup satu hari atau rentang tanggal agar barang tidak bisa dipesan saat servis atau tidak tersedia.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
        <div className="min-w-0 space-y-1.5">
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
        <div className="min-w-0 space-y-1.5">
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
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="block-type" className="text-xs font-semibold text-muted">
            Jenis blokir
          </Label>
          <select
            id="block-type"
            value={type}
            onChange={(e) => setType(e.target.value as "MAINTENANCE" | "BLOCKED")}
            className="flex h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-ink focus:border-ink focus:outline-none sm:text-sm"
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
            onClick={handleBlock}
            className="h-12 w-full whitespace-nowrap xl:w-auto"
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
              className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-line bg-canvas py-1.5 pl-3.5 pr-2 text-xs font-medium text-ink"
            >
              <span className="min-w-0 wrap-break-word">
                {formatDate(b.date, { short: true })} · {b.type === "MAINTENANCE" ? "Perawatan" : "Diblokir"}
                {b.note ? ` (${b.note})` : ""}
              </span>
              <button
                type="button"
                aria-label={`Buka blokir ${b.date}`}
                disabled={toggleBlock.isPending}
                onClick={() => toggleBlock.mutate({ date: b.date, blocked: false })}
                className="grid size-6 shrink-0 place-items-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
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
    updateMut.mutate({ id, data });
  };

  return (
    <div className="max-w-3xl space-y-6 xs:space-y-8 3xl:max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
        <div>
          <Link
            href="/dashboard/store/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Kembali ke daftar barang
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink xs:text-3xl md:text-4xl">
            Edit Barang
          </h1>
          <p className="mt-1 text-sm text-muted">Perbarui tarif, stok, atau rincian barang sewa.</p>
        </div>

        {product.status !== "INACTIVE" &&
          (confirmDeactivate ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl bg-danger/10 p-2 pl-3.5 ring-1 ring-danger/25 xs:w-auto xs:rounded-full xs:p-1.5 xs:pl-4">
              <span className="text-xs font-semibold text-danger">Yakin nonaktifkan?</span>
              <div className="flex items-center gap-1.5">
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
            </div>
          ) : (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDeactivate(true)}
              className="w-full rounded-full xs:w-auto"
            >
              <Trash2 className="size-4" aria-hidden />
              Nonaktifkan
            </Button>
          ))}
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-4xl xs:p-5 md:p-8"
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
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-base sm:text-sm capitalize text-ink transition focus:border-ink focus:outline-none"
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
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 py-2 text-base sm:text-sm text-ink transition focus:border-ink focus:outline-none"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="pricePerDay">Tarif Sewa / Hari (Rp)</Label>
            <Input
              id="pricePerDay"
              type="number"
              inputMode="numeric"
              min={0}
              {...register("pricePerDay")}
              disabled={updateMut.isPending}
            />
            {errors.pricePerDay && (
              <p role="alert" className="text-xs text-danger">
                {errors.pricePerDay.message as string}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="deposit">Uang Jaminan (Rp)</Label>
            <Input
              id="deposit"
              type="number"
              inputMode="numeric"
              min={0}
              {...register("deposit")}
              disabled={updateMut.isPending}
            />
            {errors.deposit && (
              <p role="alert" className="text-xs text-danger">
                {errors.deposit.message as string}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <Label htmlFor="stock">Stok Unit Tersedia</Label>
            <Input
              id="stock"
              type="number"
              inputMode="numeric"
              min={0}
              {...register("stock")}
              disabled={updateMut.isPending}
            />
            {errors.stock && (
              <p role="alert" className="text-xs text-danger">
                {errors.stock.message as string}
              </p>
            )}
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
                  (uploadMut.isPending || updateMut.isPending) && "pointer-events-none opacity-50",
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
                  disabled={uploadMut.isPending || updateMut.isPending}
                />
              </label>
            )}
          </div>
          {errors.photos && <p role="alert" className="text-xs text-danger">{errors.photos.message as string}</p>}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 xs:flex-row">
          <Button asChild variant="outline" size="lg" className="h-12 w-full xs:order-2 xs:w-auto">
            <Link href="/dashboard/store/products">Batal</Link>
          </Button>
          <Button
            type="submit"
            size="lg"
            variant="signal"
            className="h-12 w-full text-base font-bold text-ink xs:order-1 xs:flex-1"
            disabled={updateMut.isPending || uploadMut.isPending}
          >
            {updateMut.isPending ? "Menyimpan..." : "Simpan Perubahan"}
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
