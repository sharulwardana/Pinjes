"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileText, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import {
  useAddStoreDocument,
  useDeleteStoreDocument,
  useStoreDocuments,
  useUpdateStoreSettings,
  type StoreDocumentItem,
} from "@/features/store/hooks";
import { ACCEPT_IMAGES, ACCEPT_PROOF, validateUploadFile } from "@/lib/files";
import { errorMessage, uploadFileRequest } from "@/lib/client-api";
import { cn, whatsappUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProductImage } from "@/components/product-image";
import { StoreLocationPicker } from "@/components/maps/store-location-picker";

interface StoreData {
  name?: string | null;
  tagline?: string | null;
  description?: string | null;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  openingHours?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  qrisImagePath?: string | null;
  logoPath?: string | null;
  coverPath?: string | null;
}

const DOC_TYPE_LABEL: Record<StoreDocumentItem["type"], string> = {
  STOREFRONT_PHOTO: "Foto Depan Toko",
  BUSINESS_LICENSE: "SIUP / NIB / Legalitas",
  OTHER: "Dokumen Lainnya",
};

const storeFormSchema = z
  .object({
    name: z.string().trim().min(3, "Nama toko minimal 3 karakter.").max(80, "Nama toko terlalu panjang."),
    tagline: z.string().trim().max(120, "Slogan maksimal 120 karakter.").optional(),
    description: z.string().trim().max(2000, "Deskripsi terlalu panjang.").optional(),
    city: z.string().trim().min(2, "Kota wajib diisi.").max(80, "Nama kota terlalu panjang."),
    address: z.string().trim().max(200, "Alamat maksimal 200 karakter.").optional(),
    phone: z
      .string()
      .trim()
      .max(20, "Nomor telepon terlalu panjang.")
      .optional()
      .refine((v) => !v || /^[0-9+\-\s()]{6,20}$/.test(v), "Nomor telepon tidak valid."),
    whatsapp: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^\d{9,15}$/.test(v.replace(/\D/g, "")), "Nomor WhatsApp tidak valid (9-15 digit)."),
    openingHours: z.string().trim().max(120, "Jam operasional maksimal 120 karakter.").optional(),
    bankName: z.string().trim().max(60, "Nama bank maksimal 60 karakter.").optional(),
    bankAccountNumber: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ?? "").replace(/[\s-]/g, ""))
      .refine((v) => v === "" || /^\d{5,20}$/.test(v), "Nomor rekening harus 5-20 angka."),
    bankAccountName: z.string().trim().max(80, "Nama pemilik rekening maksimal 80 karakter.").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.bankAccountNumber) {
      if (!v.bankName) ctx.addIssue({ code: "custom", path: ["bankName"], message: "Nama bank wajib diisi." });
      if (!v.bankAccountName) {
        ctx.addIssue({ code: "custom", path: ["bankAccountName"], message: "Nama pemilik rekening wajib diisi." });
      }
    }
  });

type StoreFormValues = z.infer<typeof storeFormSchema>;

const sectionCard =
  "space-y-6 rounded-3xl border border-line bg-surface p-4 shadow-xs xs:rounded-[1.75rem] xs:p-5 md:p-6";

export function StoreSettingsForm({ store }: { store: StoreData }) {
  const updateMut = useUpdateStoreSettings();
  const { data: docs, isLoading: docsLoading } = useStoreDocuments();
  const addDocMut = useAddStoreDocument();
  const deleteDocMut = useDeleteStoreDocument();

  const [lat, setLat] = useState<number | null>(store.latitude ?? null);
  const [lng, setLng] = useState<number | null>(store.longitude ?? null);

  const [qrisPath, setQrisPath] = useState<string | null>(store.qrisImagePath ?? null);
  const [qrisChanged, setQrisChanged] = useState(false);

  const [logoPath, setLogoPath] = useState<string | null>(store.logoPath ?? null);
  const [logoChanged, setLogoChanged] = useState(false);

  const [coverPath, setCoverPath] = useState<string | null>(store.coverPath ?? null);
  const [coverChanged, setCoverChanged] = useState(false);

  const [docType, setDocType] = useState<StoreDocumentItem["type"]>("STOREFRONT_PHOTO");
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);

  const isBusy = Boolean(uploadingKind) || updateMut.isPending;

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(storeFormSchema),
    defaultValues: {
      name: store.name || "",
      tagline: store.tagline || "",
      description: store.description || "",
      city: store.city || "",
      address: store.address || "",
      phone: store.phone || "",
      whatsapp: store.whatsapp || "",
      openingHours: store.openingHours || "",
      bankName: store.bankName || "",
      bankAccountNumber: store.bankAccountNumber || "",
      bankAccountName: store.bankAccountName || "",
    },
  });

  const watchedWa = useWatch({ control, name: "whatsapp" });
  const waDigits = (watchedWa ?? "").replace(/\D/g, "");
  const waLink = waDigits
    ? whatsappUrl(watchedWa ?? "", "Halo, ini uji coba pesan WhatsApp dari toko saya di PinjeS.")
    : null;

  const uploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "qris" | "store-logo" | "store-cover",
    onDone: (path: string) => void,
    label: string,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fileErr = validateUploadFile(file, false);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }

    setUploadingKind(kind);
    try {
      const uploaded = await uploadFileRequest(file, kind);
      onDone(uploaded.path);
      toast.success(`${label} terunggah. Klik Simpan untuk menerapkan.`);
    } catch (err) {
      toast.error(errorMessage(err, `Gagal mengunggah ${label}.`));
    } finally {
      setUploadingKind(null);
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const fileErr = validateUploadFile(file, true);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }

    setUploadingKind("store-doc");
    try {
      const uploaded = await uploadFileRequest(file, "store-doc");
      await addDocMut.mutateAsync({ type: docType, fileId: uploaded.path });
    } catch (err) {
      toast.error(errorMessage(err, "Gagal mengunggah dokumen."));
    } finally {
      setUploadingKind(null);
    }
  };

  const onSubmit = (data: StoreFormValues) => {
    if ((lat === null) !== (lng === null)) {
      toast.error("Lengkapi latitude dan longitude bersamaan, atau kosongkan keduanya.");
      return;
    }
    updateMut.mutate({
      ...data,
      latitude: lat,
      longitude: lng,
      ...(qrisChanged ? { qrisImagePath: qrisPath } : {}),
      ...(logoChanged ? { logoPath } : {}),
      ...(coverChanged ? { coverPath } : {}),
    });
  };

  return (
    <div className="max-w-3xl space-y-8 3xl:max-w-4xl">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
        {/* 1. Profil */}
        <div className={sectionCard}>
          <div className="border-b border-line pb-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">1. Profil toko</h2>
            <p className="mt-0.5 text-xs text-muted">Informasi dan tampilan yang dilihat calon penyewa di katalog.</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-muted">Logo toko (opsional)</Label>
              <div className="flex items-center gap-3">
                {logoPath ? (
                  <div className="size-16 shrink-0 overflow-hidden rounded-full border border-line bg-canvas">
                    <ProductImage path={logoPath} alt="Logo toko" className="size-full object-cover" />
                  </div>
                ) : (
                  <div className="grid size-16 shrink-0 place-items-center rounded-full border border-dashed border-line bg-canvas text-[10px] text-muted">
                    Logo
                  </div>
                )}
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <label
                    htmlFor="logo-upload"
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-ink",
                      isBusy && "pointer-events-none opacity-50",
                    )}
                  >
                    {uploadingKind === "store-logo" ? "Mengunggah..." : logoPath ? "Ganti logo" : "Unggah logo"}
                  </label>
                  {logoPath && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setLogoPath(null);
                        setLogoChanged(true);
                      }}
                      className="text-left text-xs font-semibold text-danger hover:underline disabled:opacity-50"
                    >
                      Hapus logo
                    </button>
                  )}
                </div>
                <input
                  id="logo-upload"
                  type="file"
                  accept={ACCEPT_IMAGES}
                  className="sr-only"
                  onChange={(e) =>
                    uploadAsset(
                      e,
                      "store-logo",
                      (p) => {
                        setLogoPath(p);
                        setLogoChanged(true);
                      },
                      "Logo toko",
                    )
                  }
                  disabled={isBusy}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-muted">Foto sampul toko (opsional)</Label>
              <div className="flex flex-wrap items-center gap-3">
                {coverPath ? (
                  <div className="h-16 w-28 shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas">
                    <ProductImage path={coverPath} alt="Sampul toko" className="size-full object-cover" />
                  </div>
                ) : (
                  <div className="grid h-16 w-28 shrink-0 place-items-center rounded-2xl border border-dashed border-line bg-canvas text-[10px] text-muted">
                    Sampul
                  </div>
                )}
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <label
                    htmlFor="cover-upload"
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-ink",
                      isBusy && "pointer-events-none opacity-50",
                    )}
                  >
                    {uploadingKind === "store-cover" ? "Mengunggah..." : coverPath ? "Ganti sampul" : "Unggah sampul"}
                  </label>
                  {coverPath && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setCoverPath(null);
                        setCoverChanged(true);
                      }}
                      className="text-left text-xs font-semibold text-danger hover:underline disabled:opacity-50"
                    >
                      Hapus sampul
                    </button>
                  )}
                </div>
                <input
                  id="cover-upload"
                  type="file"
                  accept={ACCEPT_IMAGES}
                  className="sr-only"
                  onChange={(e) =>
                    uploadAsset(
                      e,
                      "store-cover",
                      (p) => {
                        setCoverPath(p);
                        setCoverChanged(true);
                      },
                      "Sampul toko",
                    )
                  }
                  disabled={isBusy}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold text-muted">
                Nama toko rental
              </Label>
              <Input
                id="name"
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
                disabled={updateMut.isPending}
                placeholder="Nama toko"
              />
              {errors.name && (
                <p role="alert" className="text-xs text-danger">
                  {errors.name.message as string}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tagline" className="text-xs font-semibold text-muted">
                Slogan singkat
              </Label>
              <Input id="tagline" {...register("tagline")} disabled={updateMut.isPending} placeholder="Opsional" />
              {errors.tagline && (
                <p role="alert" className="text-xs text-danger">
                  {errors.tagline.message as string}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs font-semibold text-muted">
                Deskripsi toko
              </Label>
              <Textarea
                id="description"
                rows={3}
                {...register("description")}
                disabled={updateMut.isPending}
                placeholder="Ceritakan tentang tokomu dan unit yang disewakan."
              />
              {errors.description && (
                <p role="alert" className="text-xs text-danger">
                  {errors.description.message as string}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="openingHours" className="text-xs font-semibold text-muted">
                Jam operasional
              </Label>
              <Input
                id="openingHours"
                {...register("openingHours")}
                disabled={updateMut.isPending}
                placeholder="Contoh: Setiap hari 08:00 - 21:00 WIB"
              />
              {errors.openingHours && (
                <p role="alert" className="text-xs text-danger">
                  {errors.openingHours.message as string}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 2. Kontak */}
        <div className={sectionCard}>
          <div className="border-b border-line pb-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">2. Kontak toko</h2>
            <p className="mt-0.5 text-xs text-muted">
              Penyewa memakai nomor WhatsApp ini untuk menghubungi tokomu.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="whatsapp" className="text-xs font-semibold text-muted">
                Nomor WhatsApp toko
              </Label>
              <div className="flex flex-col gap-2 xs:flex-row">
                <Input
                  id="whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  {...register("whatsapp")}
                  aria-invalid={Boolean(errors.whatsapp)}
                  disabled={updateMut.isPending}
                  placeholder="Contoh: 081234567890"
                  className="font-mono text-ink"
                />
                {waLink && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-line bg-canvas px-4 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface"
                  >
                    Tes WhatsApp
                  </a>
                )}
              </div>
              <p className="text-[11px] text-muted">Boleh diawali 08 atau 62.</p>
              {errors.whatsapp && (
                <p role="alert" className="text-xs text-danger">
                  {errors.whatsapp.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-xs font-semibold text-muted">
                Telepon alternatif
              </Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                {...register("phone")}
                aria-invalid={Boolean(errors.phone)}
                disabled={updateMut.isPending}
                placeholder="Opsional"
              />
              {errors.phone && (
                <p role="alert" className="text-xs text-danger">
                  {errors.phone.message as string}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 3. Lokasi */}
        <div className={sectionCard}>
          <div className="border-b border-line pb-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">3. Lokasi toko</h2>
            <p className="mt-0.5 text-xs text-muted">
              Titik ini menunjukkan di mana pelanggan mengambil dan mengembalikan barang, serta jarak pencarian.
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="city" className="text-xs font-semibold text-muted">
                  Kota / Kabupaten
                </Label>
                <Input
                  id="city"
                  {...register("city")}
                  aria-invalid={Boolean(errors.city)}
                  disabled={updateMut.isPending}
                  placeholder="Contoh: Semarang"
                />
                {errors.city && (
                  <p role="alert" className="text-xs text-danger">
                    {errors.city.message as string}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address" className="text-xs font-semibold text-muted">
                  Alamat lengkap
                </Label>
                <Input
                  id="address"
                  {...register("address")}
                  aria-invalid={Boolean(errors.address)}
                  disabled={updateMut.isPending}
                  placeholder="Jalan, nomor, kecamatan"
                />
                {errors.address && (
                  <p role="alert" className="text-xs text-danger">
                    {errors.address.message as string}
                  </p>
                )}
              </div>
            </div>

            <StoreLocationPicker
              lat={lat}
              lng={lng}
              disabled={updateMut.isPending}
              onChangeCoords={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
              onFillAddress={(address, city) => {
                if (address) setValue("address", address, { shouldValidate: true });
                if (city) setValue("city", city, { shouldValidate: true });
              }}
            />
          </div>
        </div>

        {/* 4. Pembayaran */}
        <div className={sectionCard}>
          <div className="border-b border-line pb-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">4. Pembayaran dari penyewa</h2>
            <p className="mt-0.5 text-xs text-muted">
              Penyewa membayar langsung ke rekening atau QRIS ini. Isi minimal salah satunya, kalau tidak pelanggan tidak bisa membayar.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="bankName" className="text-xs font-semibold text-muted">
                Nama bank
              </Label>
              <Input
                id="bankName"
                {...register("bankName")}
                aria-invalid={Boolean(errors.bankName)}
                disabled={updateMut.isPending}
                placeholder="Contoh: BCA, Mandiri, BRI"
              />
              {errors.bankName && (
                <p role="alert" className="text-xs text-danger">
                  {errors.bankName.message as string}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bankAccountNumber" className="text-xs font-semibold text-muted">
                Nomor rekening
              </Label>
              <Input
                id="bankAccountNumber"
                inputMode="numeric"
                {...register("bankAccountNumber")}
                aria-invalid={Boolean(errors.bankAccountNumber)}
                disabled={updateMut.isPending}
                placeholder="Hanya angka"
                className="font-mono"
              />
              {errors.bankAccountNumber && (
                <p role="alert" className="text-xs text-danger">
                  {errors.bankAccountNumber.message as string}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bankAccountName" className="text-xs font-semibold text-muted">
                Nama pemilik rekening
              </Label>
              <Input
                id="bankAccountName"
                {...register("bankAccountName")}
                aria-invalid={Boolean(errors.bankAccountName)}
                disabled={updateMut.isPending}
                placeholder="Sesuai buku tabungan"
              />
              {errors.bankAccountName && (
                <p role="alert" className="text-xs text-danger">
                  {errors.bankAccountName.message as string}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-line pt-4">
              <Label className="text-xs font-semibold text-muted">QRIS toko (opsional)</Label>
              {qrisPath ? (
                <div className="flex flex-col items-start gap-3 xs:flex-row xs:gap-4">
                  <div className="w-36 shrink-0 overflow-hidden rounded-2xl border border-line xs:w-40">
                    <ProductImage path={qrisPath} alt="QRIS toko" className="h-auto w-full" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 xs:flex-col xs:items-start xs:gap-2">
                    <label
                      htmlFor="qris-upload"
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface",
                        isBusy && "pointer-events-none opacity-50",
                      )}
                    >
                      {uploadingKind === "qris" ? "Mengunggah..." : "Ganti QRIS"}
                    </label>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setQrisPath(null);
                        setQrisChanged(true);
                      }}
                      className="text-left text-xs font-semibold text-danger hover:underline disabled:opacity-50"
                    >
                      Hapus QRIS
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="qris-upload"
                  className={cn(
                    "inline-block cursor-pointer rounded-full border border-dashed border-line bg-canvas px-5 py-2.5 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface",
                    isBusy && "pointer-events-none opacity-50",
                  )}
                >
                  {uploadingKind === "qris" ? "Mengunggah..." : "Pilih gambar QRIS"}
                </label>
              )}
              <input
                id="qris-upload"
                type="file"
                accept={ACCEPT_IMAGES}
                className="sr-only"
                onChange={(e) =>
                  uploadAsset(
                    e,
                    "qris",
                    (p) => {
                      setQrisPath(p);
                      setQrisChanged(true);
                    },
                    "QRIS",
                  )
                }
                disabled={isBusy}
              />
              <p className="text-[11px] text-muted">
                PNG, JPG, atau WEBP (maks. 4 MB). Perubahan baru berlaku setelah kamu klik Simpan.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="submit"
            size="lg"
            disabled={isBusy}
            className="h-12 w-full rounded-full px-8 text-sm font-semibold sm:w-auto"
          >
            {updateMut.isPending ? "Menyimpan..." : "Simpan pengaturan toko"}
          </Button>
        </div>
      </form>

      {/* 5. Dokumen Verifikasi Toko */}
      <section className={sectionCard}>
        <div className="border-b border-line pb-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink">
            <ShieldCheck className="size-5 shrink-0 text-brand" aria-hidden />
            5. Dokumen verifikasi toko (opsional)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Unggah foto depan toko atau SIUP/NIB agar proses peninjauan admin lebih cepat dan menambah kepercayaan.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="doc-type" className="text-xs font-semibold text-muted">
              Jenis dokumen
            </Label>
            <select
              id="doc-type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as StoreDocumentItem["type"])}
              className="flex h-11 w-full rounded-full border border-line bg-canvas px-4 text-base text-ink focus:border-ink focus:outline-none sm:text-sm"
              disabled={uploadingKind === "store-doc" || addDocMut.isPending}
            >
              <option value="STOREFRONT_PHOTO">Foto Depan Toko</option>
              <option value="BUSINESS_LICENSE">SIUP / NIB / Legalitas Usaha</option>
              <option value="OTHER">Dokumen Lainnya</option>
            </select>
          </div>
          <label
            htmlFor="store-doc-upload"
            className={cn(
              "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-5 text-xs font-semibold text-canvas transition hover:bg-ink/85",
              (Boolean(uploadingKind) || addDocMut.isPending) && "pointer-events-none opacity-50",
            )}
          >
            <UploadCloud className="size-4 shrink-0" aria-hidden />
            {uploadingKind === "store-doc" || addDocMut.isPending ? "Mengunggah..." : "Unggah dokumen"}
          </label>
          <input
            id="store-doc-upload"
            type="file"
            accept={ACCEPT_PROOF}
            className="sr-only"
            onChange={handleUploadDocument}
            disabled={Boolean(uploadingKind) || addDocMut.isPending}
          />
        </div>

        {docsLoading ? (
          <p className="text-xs text-muted">Memuat dokumen...</p>
        ) : !docs || docs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-canvas/50 p-4 text-center text-xs text-muted">
            Belum ada dokumen verifikasi yang diunggah. Format didukung: JPG, PNG, WebP, PDF (maks. 4 MB).
          </p>
        ) : (
          <ul className="space-y-2.5">
            {docs.map((doc) => {
              const isPdf = doc.mimeType === "application/pdf" || doc.filePath.toLowerCase().endsWith(".pdf");
              return (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-canvas p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isPdf ? (
                      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                        <FileText className="size-5" aria-hidden />
                      </div>
                    ) : (
                      <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface">
                        <ProductImage path={doc.filePath} alt={DOC_TYPE_LABEL[doc.type]} className="size-full object-cover" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{DOC_TYPE_LABEL[doc.type]}</p>
                      <p className="text-[0.6875rem] text-muted">
                        {(doc.sizeBytes / 1024).toFixed(0)} KB ·{" "}
                        <a
                          href={`/api/files/${doc.filePath}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-brand hover:underline"
                        >
                          Buka file
                        </a>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus ${DOC_TYPE_LABEL[doc.type]}`}
                    disabled={deleteDocMut.isPending}
                    onClick={() => deleteDocMut.mutate(doc.id)}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}