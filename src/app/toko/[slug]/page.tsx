import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, MapPin, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { getStorePublicProfile } from "@/server/services/products";
import { cn, initials, whatsappUrl } from "@/lib/utils";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { MapView } from "@/components/maps/map-view";
import { GoogleMapsLink } from "@/components/maps/google-maps-link";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStorePublicProfile(slug);
  if (!store) return { title: "Toko tidak ditemukan | PinjeS" };
  return {
    title: `${store.name} | PinjeS`,
    description: store.tagline || (store.description ?? "").slice(0, 155) || `Barang rental dari ${store.name} di ${store.city}`,
  };
}

export default async function StorePublicPage({ params }: Props) {
  const { slug } = await params;
  const store = await getStorePublicProfile(slug);
  if (!store) notFound();

  const waLink = store.whatsapp
    ? whatsappUrl(store.whatsapp, `Halo ${store.name}, saya melihat profil tokomu di PinjeS.`)
    : null;

  const hasCoords = store.latitude != null && store.longitude != null;

  return (
    <div className="shell space-y-10 pb-12 pt-4 md:pt-8">
      <nav aria-label="Navigasi halaman" className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <Link href="/" className="transition-colors hover:text-ink">
          Beranda
        </Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <Link href="/search" className="transition-colors hover:text-ink">
          Jelajahi
        </Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <span aria-current="page" className="truncate font-semibold text-ink">
          {store.name}
        </span>
      </nav>

      {/* Banner & Profil Toko */}
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xs xs:rounded-4xl">
        {store.coverPath && (
          <div className="h-36 w-full overflow-hidden bg-line/60 xs:h-44 md:h-60 2xl:h-72 3xl:h-80">
            <ProductImage path={store.coverPath} alt={`Sampul ${store.name}`} priority className="size-full object-cover" />
          </div>
        )}
        <div className="p-4 xs:p-6 md:p-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-6">
            <div className="flex w-full min-w-0 flex-col items-start gap-3.5 xs:flex-row xs:items-center xs:gap-4 sm:w-auto sm:flex-1 md:gap-5">
              {store.logoPath ? (
                <div className="size-14 shrink-0 overflow-hidden rounded-full bg-canvas ring-2 ring-line xs:size-16 md:size-20">
                  <ProductImage path={store.logoPath} alt={store.name} className="size-full object-cover" />
                </div>
              ) : (
                <div className="grid size-14 shrink-0 place-items-center rounded-full bg-ink font-display text-lg font-bold text-signal xs:size-16 xs:text-xl md:size-20 md:text-2xl">
                  {initials(store.name)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 xs:gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand xs:px-3">
                    <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
                    Toko terverifikasi
                  </span>
                  {store.reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-line xs:px-3">
                      <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-hidden />
                      {store.ratingAvg.toFixed(1)} ({store.reviewCount} ulasan)
                    </span>
                  )}
                </div>
                <h1 className="text-title mt-2 wrap-break-word text-ink">{store.name}</h1>
                {store.tagline && <p className="mt-1 text-sm text-muted md:text-base">{store.tagline}</p>}
              </div>
            </div>

            {waLink && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas transition hover:bg-ink/85 active:scale-95 sm:w-auto"
              >
                <MessageCircle className="size-4 shrink-0" aria-hidden />
                Hubungi WhatsApp
              </a>
            )}
          </div>

          <div className={cn("mt-6 grid gap-6 border-t border-line pt-6", hasCoords && "lg:grid-cols-[1.2fr_1fr]")}>
            <div className="min-w-0 space-y-4">
              {store.description && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted md:text-base">{store.description}</p>
              )}
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start gap-2 text-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  <span>{store.address ? `${store.address}, ${store.city}` : store.city}</span>
                </div>
                {store.openingHours && (
                  <div className="flex items-start gap-2 text-muted">
                    <Clock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                    <span>{store.openingHours}</span>
                  </div>
                )}
              </dl>
            </div>

            {hasCoords && (
              <div className="min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">Lokasi toko</span>
                  <GoogleMapsLink lat={store.latitude!} lng={store.longitude!} />
                </div>
                <div className="h-52 w-full overflow-hidden rounded-2xl border border-line bg-canvas xs:h-56 lg:h-64 3xl:h-72">
                  <MapView
                    mode="view"
                    lat={store.latitude!}
                    lng={store.longitude!}
                    title={`Peta ${store.name}`}
                    className="size-full"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Katalog Toko */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="text-eyebrow text-brand">Katalog</p>
            <h2 className="text-title mt-2 wrap-break-word text-ink">Barang dari {store.name}</h2>
          </div>
          <span className="shrink-0 text-sm text-muted">{store.items.length} barang tersedia</span>
        </div>

        {store.items.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line bg-surface/60 px-4 py-14 text-center text-sm text-muted xs:py-16">
            Toko ini belum memiliki barang aktif untuk disewa.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 xs:grid-cols-2 ml:gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4 3xl:grid-cols-5">
            {store.items.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
