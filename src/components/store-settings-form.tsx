"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useUpdateStoreSettings } from "@/features/store/hooks";
import { ACCEPT_IMAGES } from "@/lib/files";
import { whatsappUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProductImage } from "@/components/product-image";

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

const CITY_PRESETS = [
  { city: "Jakarta Selatan", lat: -6.2615, lng: 106.8106 },
  { city: "Bandung", lat: -6.9175, lng: 107.6191 },
  { city: "Surakarta", lat: -7.5755, lng: 110.8243 },
  { city: "Semarang", lat: -6.9932, lng: 110.4203 },
  { city: "Yogyakarta", lat: -7.7956, lng: 110.3695 },
];

export function StoreSettingsForm({ store }: { store: StoreData }) {
  const updateMut = useUpdateStoreSettings();

  const [lat, setLat] = useState<number | null>(store.latitude ?? null);
  const [lng, setLng] = useState<number | null>(store.longitude ?? null);
  const [isLocating, setIsLocating] = useState(false);

  const [qrisPath, setQrisPath] = useState<string | null>(store.qrisImagePath ?? null);
  const [qrisChanged, setQrisChanged] = useState(false);

  const [logoPath, setLogoPath] = useState<string | null>(store.logoPath ?? null);
  const [logoChanged, setLogoChanged] = useState(false);

  const [coverPath, setCoverPath] = useState<string | null>(store.coverPath ?? null);
  const [coverChanged, setCoverChanged] = useState(false);

  const [uploadingKind, setUploadingKind] = useState<string | null>(null);

  const { register, handleSubmit, setValue, control } = useForm({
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
    ? whatsappUrl(watchedWa, "Halo, ini uji coba pesan WhatsApp dari toko saya di PinjeS.")
    : null;

  const setCoords = (newLat: number | null, newLng: number | null) => {
    setLat(newLat);
    setLng(newLng);
  };

  const handleGetCurrentLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Browser tidak mendukung geolokasi.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords(
          parseFloat(pos.coords.latitude.toFixed(6)),
          parseFloat(pos.coords.longitude.toFixed(6)),
        );
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        toast.error("Akses lokasi GPS ditolak oleh browser.");
      },
    );
  };

  const uploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "qris" | "store-logo" | "store-cover",
    onDone: (path: string) => void,
    label: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingKind(kind);
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);

    try {
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      onDone(json.data.path as string);
      toast.success(`${label} terunggah. Klik Simpan untuk menerapkan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Gagal mengunggah ${label}.`);
    } finally {
      setUploadingKind(null);
      e.target.value = "";
    }
  };

  const onSubmit = (data: Record<string, unknown>) => {
    updateMut.mutate({
      ...data,
      latitude: lat,
      longitude: lng,
      ...(qrisChanged ? { qrisImagePath: qrisPath } : {}),
      ...(logoChanged ? { logoPath } : {}),
      ...(coverChanged ? { coverPath } : {}),
    });
  };

  const hasCoords = lat !== null && lng !== null;
  const delta = 0.008;
  const mapUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta},${lat - delta},${lng + delta},${lat + delta}&layer=mapnik&marker=${lat},${lng}`
    : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-3xl space-y-8">
      {/* 1. Profil */}
      <div className="space-y-6 rounded-[1.75rem] border border-line bg-surface p-6 shadow-xs">
        <div className="border-b border-line pb-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">1. Profil toko</h2>
          <p className="mt-0.5 text-xs text-muted">Informasi dan tampilan yang dilihat calon penyewa di katalog.</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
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
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="logo-upload"
                  className="cursor-pointer rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
                >
                  {uploadingKind === "store-logo" ? "Mengunggah..." : logoPath ? "Ganti logo" : "Unggah logo"}
                </label>
                {logoPath && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoPath(null);
                      setLogoChanged(true);
                    }}
                    className="text-left text-xs font-semibold text-red-600 hover:underline"
                  >
                    Hapus logo
                  </button>
                )}
              </div>
              <input
                id="logo-upload"
                type="file"
                accept={ACCEPT_IMAGES}
                className="hidden"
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
                disabled={Boolean(uploadingKind) || updateMut.isPending}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted">Foto sampul toko (opsional)</Label>
            <div className="flex items-center gap-3">
              {coverPath ? (
                <div className="h-16 w-28 shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas">
                  <ProductImage path={coverPath} alt="Sampul toko" className="size-full object-cover" />
                </div>
              ) : (
                <div className="grid h-16 w-28 shrink-0 place-items-center rounded-2xl border border-dashed border-line bg-canvas text-[10px] text-muted">
                  Sampul
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cover-upload"
                  className="cursor-pointer rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
                >
                  {uploadingKind === "store-cover" ? "Mengunggah..." : coverPath ? "Ganti sampul" : "Unggah sampul"}
                </label>
                {coverPath && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverPath(null);
                      setCoverChanged(true);
                    }}
                    className="text-left text-xs font-semibold text-red-600 hover:underline"
                  >
                    Hapus sampul
                  </button>
                )}
              </div>
              <input
                id="cover-upload"
                type="file"
                accept={ACCEPT_IMAGES}
                className="hidden"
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
                disabled={Boolean(uploadingKind) || updateMut.isPending}
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-xs font-semibold text-muted">Nama toko rental</Label>
            <Input id="name" {...register("name")} disabled={updateMut.isPending} placeholder="Nama toko" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tagline" className="text-xs font-semibold text-muted">Slogan singkat</Label>
            <Input id="tagline" {...register("tagline")} disabled={updateMut.isPending} placeholder="Opsional" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-xs font-semibold text-muted">Deskripsi toko</Label>
            <Textarea
              id="description"
              rows={3}
              {...register("description")}
              disabled={updateMut.isPending}
              placeholder="Ceritakan tentang tokomu dan unit yang disewakan."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="openingHours" className="text-xs font-semibold text-muted">Jam operasional</Label>
            <Input
              id="openingHours"
              {...register("openingHours")}
              disabled={updateMut.isPending}
              placeholder="Contoh: Setiap hari 08:00 - 21:00 WIB"
            />
          </div>
        </div>
      </div>

      {/* 2. Kontak */}
      <div className="space-y-6 rounded-[1.75rem] border border-line bg-surface p-6 shadow-xs">
        <div className="border-b border-line pb-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">2. Kontak toko</h2>
          <p className="mt-0.5 text-xs text-muted">
            Penyewa memakai nomor WhatsApp ini untuk menghubungi tokomu.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp" className="text-xs font-semibold text-muted">Nomor WhatsApp toko</Label>
            <div className="flex gap-2">
              <Input
                id="whatsapp"
                type="text"
                {...register("whatsapp")}
                disabled={updateMut.isPending}
                placeholder="Contoh: 081234567890"
                className="font-mono text-ink"
              />
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex shrink-0 items-center rounded-full border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface"
                >
                  Tes WhatsApp
                </a>
              )}
            </div>
            <p className="text-[11px] text-muted">Boleh diawali 08 atau 62.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone" className="text-xs font-semibold text-muted">Telepon alternatif</Label>
            <Input id="phone" {...register("phone")} disabled={updateMut.isPending} placeholder="Opsional" />
          </div>
        </div>
      </div>

      {/* 3. Lokasi */}
      <div className="space-y-6 rounded-[1.75rem] border border-line bg-surface p-6 shadow-xs">
        <div className="border-b border-line pb-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">3. Lokasi toko</h2>
          <p className="mt-0.5 text-xs text-muted">Titik ini menunjukkan di mana pelanggan mengambil dan mengembalikan barang.</p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="city" className="text-xs font-semibold text-muted">Kota</Label>
              <Input id="city" {...register("city")} disabled={updateMut.isPending} placeholder="Contoh: Semarang" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted">Titik GPS</Label>
              <Button
                type="button"
                variant="outline"
                onClick={handleGetCurrentLocation}
                disabled={isLocating || updateMut.isPending}
                className="w-full rounded-full text-xs font-semibold"
              >
                {isLocating ? "Mendeteksi lokasi..." : "Gunakan lokasi saya sekarang"}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address" className="text-xs font-semibold text-muted">Alamat lengkap</Label>
            <Input id="address" {...register("address")} disabled={updateMut.isPending} placeholder="Jalan, nomor, kecamatan" />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="font-medium text-muted">Isi cepat titik tengah kota:</span>
            {CITY_PRESETS.map((p) => (
              <button
                key={p.city}
                type="button"
                onClick={() => {
                  setCoords(p.lat, p.lng);
                  setValue("city", p.city);
                }}
                className="rounded-full border border-line bg-canvas px-3 py-1 font-medium text-ink transition hover:border-ink"
              >
                {p.city}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="latitude" className="text-xs text-muted">Latitude</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                value={lat ?? ""}
                onChange={(e) => setLat(e.target.value === "" ? null : parseFloat(e.target.value))}
                disabled={updateMut.isPending}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="longitude" className="text-xs text-muted">Longitude</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                value={lng ?? ""}
                onChange={(e) => setLng(e.target.value === "" ? null : parseFloat(e.target.value))}
                disabled={updateMut.isPending}
                className="font-mono text-xs"
              />
            </div>
          </div>

          {mapUrl ? (
            <div className="mt-4 border-t border-line pt-3">
              <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-line bg-canvas">
                <iframe title="Peta lokasi toko" src={mapUrl} className="h-full w-full border-0" loading="lazy" />
              </div>
              <p className="mt-2 text-[11px] text-muted">
                Pastikan pin berada tepat di lokasi tokomu, lalu sesuaikan koordinat kalau perlu.
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-muted">Lokasi belum diisi.</p>
          )}
        </div>
      </div>

      {/* 4. Pembayaran */}
      <div className="space-y-6 rounded-[1.75rem] border border-line bg-surface p-6 shadow-xs">
        <div className="border-b border-line pb-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">4. Pembayaran dari penyewa</h2>
          <p className="mt-0.5 text-xs text-muted">
            Penyewa membayar langsung ke rekening atau QRIS ini. Isi minimal salah satunya, kalau tidak pelanggan tidak bisa membayar.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bankName" className="text-xs font-semibold text-muted">Nama bank</Label>
            <Input id="bankName" {...register("bankName")} disabled={updateMut.isPending} placeholder="Contoh: BCA, Mandiri, BRI" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bankAccountNumber" className="text-xs font-semibold text-muted">Nomor rekening</Label>
            <Input
              id="bankAccountNumber"
              inputMode="numeric"
              {...register("bankAccountNumber")}
              disabled={updateMut.isPending}
              placeholder="Hanya angka"
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bankAccountName" className="text-xs font-semibold text-muted">Nama pemilik rekening</Label>
            <Input
              id="bankAccountName"
              {...register("bankAccountName")}
              disabled={updateMut.isPending}
              placeholder="Sesuai buku tabungan"
            />
          </div>

          <div className="space-y-2 border-t border-line pt-4">
            <Label className="text-xs font-semibold text-muted">QRIS toko (opsional)</Label>
            {qrisPath ? (
              <div className="flex items-start gap-4">
                <div className="w-40 overflow-hidden rounded-2xl border border-line">
                  <ProductImage path={qrisPath} alt="QRIS toko" className="h-auto w-full" />
                </div>
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="qris-upload"
                    className="cursor-pointer rounded-full border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface"
                  >
                    {uploadingKind === "qris" ? "Mengunggah..." : "Ganti QRIS"}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setQrisPath(null);
                      setQrisChanged(true);
                    }}
                    className="text-left text-xs font-semibold text-red-600 hover:underline"
                  >
                    Hapus QRIS
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="qris-upload"
                className="inline-block cursor-pointer rounded-full border border-dashed border-line bg-canvas px-5 py-2.5 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface"
              >
                {uploadingKind === "qris" ? "Mengunggah..." : "Pilih gambar QRIS"}
              </label>
            )}
            <input
              id="qris-upload"
              type="file"
              accept={ACCEPT_IMAGES}
              className="hidden"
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
              disabled={Boolean(uploadingKind) || updateMut.isPending}
            />
            <p className="text-[11px] text-muted">PNG, JPG, atau WEBP. Perubahan baru berlaku setelah kamu klik Simpan.</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          type="submit"
          size="lg"
          disabled={updateMut.isPending || Boolean(uploadingKind)}
          className="h-12 rounded-full px-8 text-sm font-semibold"
        >
          {updateMut.isPending ? "Menyimpan..." : "Simpan pengaturan toko"}
        </Button>
      </div>
    </form>
  );
}
