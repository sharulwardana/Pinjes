import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Clock, ExternalLink, Info, MapPin, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { getProductBySlug } from "@/server/services/products";
import { getCurrentUser } from "@/server/session";
import { env } from "@/server/env";
import { formatRupiah, formatTimestampDate } from "@/lib/format";
import { initials, whatsappUrl } from "@/lib/utils";
import { BookingForm } from "@/components/booking-form";
import { BookingPanel } from "@/components/booking-panel";
import { ProductGallery } from "@/components/product-gallery";
import { ProductImage } from "@/components/product-image";
import { Reveal } from "@/components/motion/reveal";
import { ShareButton } from "@/components/share-button";
import { FavoriteButton } from "@/components/favorite-button";
import { isProductFavorited } from "@/server/services/favorites";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Barang tidak ditemukan | PinjeS" };

  const image = product.photos[0] ? `${env.appUrl}/api/files/${product.photos[0]}` : undefined;
  return {
    title: `${product.name} | PinjeS`,
    description: product.description.slice(0, 155),
    openGraph: {
      title: product.name,
      description: product.description.slice(0, 155),
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const viewer = await getCurrentUser();
  const product = await getProductBySlug(slug, viewer);

  if (!product) notFound();

  const isFavorited = viewer ? await isProductFavorited(viewer.id, product.id) : false;

  const store = product.store;
  const isPreview = product.status !== "ACTIVE" || store.status !== "ACTIVE";
  const waLink = store.whatsapp
    ? whatsappUrl(
        store.whatsapp,
        `Halo ${store.name}, saya melihat ${product.name} di PinjeS dan ingin menanyakan ketersediaannya.`,
      )
    : null;

  const hasCoords = store.latitude != null && store.longitude != null;
  const delta = 0.008;
  const mapUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${store.longitude! - delta},${store.latitude! - delta},${store.longitude! + delta},${store.latitude! + delta}&layer=mapnik&marker=${store.latitude},${store.longitude}`
    : null;
  const osmDirections = hasCoords
    ? `https://www.openstreetmap.org/?mlat=${store.latitude}&mlon=${store.longitude}#map=16/${store.latitude}/${store.longitude}`
    : null;

  const unavailableReason = !product.hasPaymentSetup
    ? "Toko ini belum melengkapi metode pembayaran (rekening bank atau QRIS)."
    : !product.hasEnoughBalance
      ? "Toko ini sedang tidak bisa menerima pesanan baru sementara waktu."
      : undefined;

  // Data terstruktur supaya Google bisa menampilkan harga dan rating di hasil pencarian.
  const jsonLd = isPreview
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.description,
        image: product.photos.map((p) => `${env.appUrl}/api/files/${p}`),
        category: product.categoryName,
        offers: {
          "@type": "Offer",
          url: `${env.appUrl}/p/${product.slug}`,
          priceCurrency: "IDR",
          price: product.pricePerDay,
          availability: "https://schema.org/InStock",
        },
        ...(product.ratingCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Number(product.ratingAvg.toFixed(1)),
                reviewCount: product.ratingCount,
              },
            }
          : {}),
      };

  return (
    <div className="pb-8 pt-4 md:pt-8">
      {jsonLd && (
        <script
          type="application/ld+json"
          // "<" di-escape supaya teks deskripsi tidak bisa menutup tag script.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}

      <div className="shell">
        <nav aria-label="Navigasi halaman" className="mb-5 flex items-center gap-1.5 text-xs font-medium text-muted md:mb-8">
          <Link href="/" className="transition-colors hover:text-ink">
            Beranda
          </Link>
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <Link href="/search" className="transition-colors hover:text-ink">
            Jelajahi
          </Link>
          <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          <span aria-current="page" className="truncate font-semibold text-ink">
            {product.name}
          </span>
        </nav>

        {isPreview && (
          <div className="mb-6 flex items-start gap-3 rounded-3xl border border-yellow-300/60 bg-yellow-50 p-4 text-sm text-yellow-900">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              Ini pratinjau. Barang atau tokomu belum aktif, jadi halaman ini tidak tampil di pencarian dan belum bisa
              dipesan.
            </p>
          </div>
        )}

        {/* Judul dan harga, satu baris penuh di semua ukuran layar */}
        <Reveal immediate className="mb-6 md:mb-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/search?category=${encodeURIComponent(product.category.slug)}`}
                className="rounded-full bg-brand-soft px-3.5 py-1.5 text-xs font-semibold text-brand transition hover:brightness-95"
              >
                {product.categoryName}
              </Link>
              {product.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink ring-1 ring-line">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  {product.ratingAvg.toFixed(1)}
                  <span className="font-normal text-muted">({product.ratingCount} ulasan)</span>
                </span>
              )}
              {product.rentalCount > 0 && (
                <span className="text-xs text-muted">Sudah disewa {product.rentalCount}x</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <FavoriteButton productId={product.id} initialFavorited={isFavorited} />
              <ShareButton title={product.name} />
            </div>
          </div>

          <h1 className="text-title mt-4 max-w-4xl text-ink">{product.name}</h1>

          <dl className="mt-5 flex flex-wrap items-end gap-x-10 gap-y-3">
            <div>
              <dt className="text-xs text-muted">Tarif sewa</dt>
              <dd className="font-display text-2xl font-bold tracking-tight text-ink xs:text-3xl md:text-4xl">
                {formatRupiah(product.pricePerDay)}
                <span className="text-base font-normal text-muted"> / hari</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Uang jaminan</dt>
              <dd className="text-lg font-semibold text-ink">
                {product.deposit === 0 ? "Tanpa jaminan" : formatRupiah(product.deposit)}
              </dd>
            </div>
            {product.stock > 1 && (
              <div>
                <dt className="text-xs text-muted">Stok tersedia</dt>
                <dd className="text-lg font-semibold text-ink">{product.stock} unit</dd>
              </div>
            )}
          </dl>
        </Reveal>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 2xl:gap-16">
          {/* Kiri: foto, deskripsi, toko, peta, ulasan */}
          <div className="space-y-6 lg:col-span-7 2xl:col-span-8">
            <Reveal immediate delay={0.08}>
              <ProductGallery photos={product.photos} alt={product.name} />
            </Reveal>

            <Reveal>
              <section className="rounded-2xl bg-surface p-4.5 ring-1 ring-line xs:rounded-[1.75rem] xs:p-6 md:rounded-4xl md:p-8">
                <h2 className="font-display text-xl font-bold tracking-tight text-ink md:text-2xl">Tentang barang ini</h2>
                <p className="mt-4 whitespace-pre-wrap text-base leading-relaxed text-muted">{product.description}</p>

                {product.rentalTerms && (
                  <div className="mt-6 border-t border-line pt-6">
                    <h3 className="text-sm font-semibold text-ink">Syarat dan ketentuan sewa</h3>
                    <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-canvas p-4 text-sm leading-relaxed text-muted">
                      {product.rentalTerms}
                    </p>
                  </div>
                )}
              </section>
            </Reveal>

            <Reveal>
              <section className="rounded-2xl bg-surface p-4.5 ring-1 ring-line xs:rounded-[1.75rem] xs:p-6 md:rounded-4xl md:p-8">
                <p className="text-eyebrow text-brand">Disewakan oleh</p>

                <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
                  <Link href={`/toko/${store.slug}`} className="group flex min-w-0 items-center gap-4">
                    {store.logoPath ? (
                      <div className="size-14 shrink-0 overflow-hidden rounded-full bg-canvas ring-1 ring-line">
                        <ProductImage path={store.logoPath} alt={store.name} className="size-full object-cover" />
                      </div>
                    ) : (
                      <div
                        aria-hidden
                        className="grid size-14 shrink-0 place-items-center rounded-full bg-ink font-display text-lg font-bold text-signal"
                      >
                        {initials(store.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1 truncate font-display text-lg font-semibold tracking-tight text-ink group-hover:underline">
                        {store.name}
                        <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden />
                      </h3>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
                        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{store.address ? `${store.address}, ${store.city}` : store.city || "Alamat belum diisi"}</span>
                      </p>
                    </div>
                  </Link>

                  <div className="flex w-full flex-wrap gap-2 xs:w-auto">
                    <Link
                      href={`/toko/${store.slug}`}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-ink transition hover:border-ink hover:bg-canvas active:scale-95 xs:flex-none"
                    >
                      Profil toko
                    </Link>
                    {waLink && (
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 flex-1 shrink-0 items-center justify-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink transition hover:border-ink hover:bg-canvas active:scale-95 xs:flex-none"
                      >
                        <MessageCircle className="size-4" aria-hidden />
                        Chat toko
                      </a>
                    )}
                  </div>
                </div>

                {store.description && (
                  <p className="mt-5 border-t border-line pt-5 text-sm leading-relaxed text-muted">{store.description}</p>
                )}

                {store.openingHours && (
                  <p className="mt-5 flex items-center gap-2 border-t border-line pt-5 text-sm text-muted">
                    <Clock className="size-4 shrink-0" aria-hidden />
                    Jam buka: {store.openingHours}
                  </p>
                )}

                {mapUrl && (
                  <div className="mt-5 space-y-2 border-t border-line pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">Peta lokasi pengambilan</span>
                      {osmDirections && (
                        <a
                          href={osmDirections}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                        >
                          Buka peta penuh
                          <ExternalLink className="size-3" aria-hidden />
                        </a>
                      )}
                    </div>
                    <div className="h-56 w-full overflow-hidden rounded-2xl border border-line bg-canvas">
                      <iframe
                        title={`Lokasi ${store.name}`}
                        src={mapUrl}
                        className="size-full border-0"
                        loading="lazy"
                      />
                    </div>
                  </div>
                )}
              </section>
            </Reveal>

            {/* Ulasan penyewa */}
            <Reveal>
              <section className="rounded-2xl bg-surface p-4.5 ring-1 ring-line xs:rounded-[1.75rem] xs:p-6 md:rounded-4xl md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-tight text-ink md:text-2xl">
                      Ulasan penyewa
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {product.ratingCount > 0
                        ? `Rata-rata ${product.ratingAvg.toFixed(1)} dari ${product.ratingCount} ulasan`
                        : "Belum ada ulasan untuk barang ini."}
                    </p>
                  </div>
                  {product.ratingCount > 0 && (
                    <div className="inline-flex items-center gap-2 rounded-full bg-canvas px-4 py-2 ring-1 ring-line">
                      <Star className="size-5 fill-amber-400 text-amber-400" aria-hidden />
                      <span className="font-display text-xl font-bold text-ink">{product.ratingAvg.toFixed(1)}</span>
                      <span className="text-xs text-muted">/ 5</span>
                    </div>
                  )}
                </div>

                {product.reviews.length > 0 && (
                  <ul className="mt-6 divide-y divide-line">
                    {product.reviews.map((rev) => (
                      <li key={rev.id} className="space-y-2.5 py-5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden
                              className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand"
                            >
                              {initials(rev.customer.name)}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-ink">{rev.customer.name}</p>
                              <p className="text-xs text-muted">{formatTimestampDate(rev.createdAt)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5" aria-label={`Rating ${rev.rating} dari 5`}>
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`size-4 ${i < rev.rating ? "fill-amber-400 text-amber-400" : "text-line"}`}
                                aria-hidden
                              />
                            ))}
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/90">{rev.comment}</p>
                        {rev.photoPath && (
                          <div className="size-24 overflow-hidden rounded-2xl border border-line bg-canvas">
                            <ProductImage
                              path={rev.photoPath}
                              alt={`Foto ulasan oleh ${rev.customer.name}`}
                              className="size-full object-cover"
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </Reveal>
          </div>

          {/* Kanan: pemesanan (menempel di layar lebar) */}
          <div className="space-y-5 lg:col-span-5 2xl:col-span-4">
            <div className="space-y-5 lg:sticky lg:top-28">
              {isPreview ? (
                <p className="rounded-[1.75rem] bg-surface p-6 text-sm text-muted ring-1 ring-line">
                  Form pemesanan tidak ditampilkan selama barang atau toko belum aktif.
                </p>
              ) : (
                <BookingPanel pricePerDay={product.pricePerDay} productName={product.name}>
                  <BookingForm
                    productId={product.id}
                    pricePerDay={product.pricePerDay}
                    securityDeposit={product.deposit}
                    stock={product.stock}
                    minRentalDays={product.minRentalDays}
                    maxRentalDays={product.maxRentalDays}
                    canAcceptOrders={product.canAcceptOrders}
                    unavailableReason={unavailableReason}
                  />
                </BookingPanel>
              )}

              <section className="rounded-[1.75rem] bg-brand-soft/60 p-6 text-sm text-ink ring-1 ring-brand/10">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold tracking-tight">
                  <ShieldCheck className="size-5 text-brand" aria-hidden />
                  Cara pembayaran dan pengambilan
                </h2>
                <ol className="mt-4 space-y-3 text-muted">
                  <li className="flex gap-3">
                    <span className="font-display font-bold text-brand">1</span>
                    Setelah memesan, transfer langsung ke rekening atau QRIS toko.
                  </li>
                  <li className="flex gap-3">
                    <span className="font-display font-bold text-brand">2</span>
                    Unggah bukti pembayaran. Toko akan memeriksa dan mengonfirmasinya.
                  </li>
                  <li className="flex gap-3">
                    <span className="font-display font-bold text-brand">3</span>
                    Ambil dan kembalikan barang di lokasi toko sesuai tanggal sewa.
                  </li>
                </ol>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
