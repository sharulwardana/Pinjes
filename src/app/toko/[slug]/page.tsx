import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, ExternalLink, MapPin, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { getStorePublicProfile } from "@/server/services/products";
import { initials, whatsappUrl } from "@/lib/utils";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStorePublicProfile(slug);
  if (!store) return { title: "Toko tidak ditemukan | PinjeS" };
  return {
    title: `${store.name} | PinjeS`,
    description: store.tagline || store.description.slice(0, 155) || `Barang rental dari ${store.name} di ${store.city}`,
  };
}

export default async function StorePublicPage({ params }: Props) {
  const { slug } = await params;
  const store = await getStorePublicProfile(slug);
  if (!store) notFound();

  const waLink = store.whatsapp
    ? whatsappUrl(store.whatsapp, `Halo ${store.name}, saya melihat profil toko Anda di PinjeS.`)
    : null;

  const hasCoords = store.latitude != null && store.longitude != null;
  const delta = 0.008;
  const mapUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${store.longitude! - delta},${store.latitude! - delta},${store.longitude! + delta},${store.latitude! + delta}&layer=mapnik&marker=${store.latitude},${store.longitude}`
    : null;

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
      <section className="overflow-hidden rounded-4xl border border-line bg-surface shadow-xs">
        {store.coverPath && (
          <div className="h-44 w-full overflow-hidden bg-line/60 md:h-60">
            <ProductImage path={store.coverPath} alt={`Sampul ${store.name}`} priority className="size-full object-cover" />
          </div>
        )}
        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex min-w-0 items-center gap-4 md:gap-5">
              {store.logoPath ? (
                <div className="size-16 shrink-0 overflow-hidden rounded-full bg-canvas ring-2 ring-line md:size-20">
                  <ProductImage path={store.logoPath} alt={store.name} className="size-full object-cover" />
                </div>
              ) : (
                <div className="grid size-16 shrink-0 place-items-center rounded-full bg-ink font-display text-xl font-bold text-signal md:size-20 md:text-2xl">
                  {initials(store.name)}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                    <ShieldCheck className="size-3.5" aria-hidden />
                    Toko terverifikasi
                  </span>
                  {store.reviewCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink ring-1 ring-line">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                      {store.ratingAvg.toFixed(1)} ({store.reviewCount} ulasan)
                    </span>
                  )}
                </div>
                <h1 className="text-title mt-2 text-ink">{store.name}</h1>
                {store.tagline && <p className="mt-1 text-sm text-muted md:text-base">{store.tagline}</p>}
              </div>
            </div>

            {waLink && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas transition hover:bg-ink/85 active:scale-95"
              >
                <MessageCircle className="size-4" aria-hidden />
                Hubungi WhatsApp
              </a>
            )}
          </div>

          <div className="mt-6 grid gap-6 border-t border-line pt-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-4">
              {store.description && <p className="text-sm leading-relaxed text-muted md:text-base">{store.description}</p>}
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start gap-2 text-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  <span>{store.address ? `${store.address}, ${store.city}` : store.city}</span>
                </div>
                {store.openingHours && (
                  <div className="flex items-center gap-2 text-muted">
                    <Clock className="size-4 shrink-0 text-brand" aria-hidden />
                    <span>{store.openingHours}</span>
                  </div>
                )}
              </dl>
            </div>

            {mapUrl && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">Lokasi toko</span>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${store.latitude}&mlon=${store.longitude}#map=16/${store.latitude}/${store.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    Buka peta <ExternalLink className="size-3" aria-hidden />
                  </a>
                </div>
                <div className="h-48 w-full overflow-hidden rounded-2xl border border-line bg-canvas">
                  <iframe title={`Peta ${store.name}`} src={mapUrl} className="size-full border-0" loading="lazy" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Katalog Toko */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-eyebrow text-brand">Katalog</p>
            <h2 className="text-title mt-2 text-ink">Barang dari {store.name}</h2>
          </div>
          <span className="text-sm text-muted">{store.items.length} barang tersedia</span>
        </div>

        {store.items.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line bg-surface/60 py-16 text-center text-sm text-muted">
            Toko ini belum memiliki barang aktif untuk disewa.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {store.items.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
