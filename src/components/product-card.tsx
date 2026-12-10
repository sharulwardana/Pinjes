import Link from "next/link";
import { ArrowUpRight, ImageOff, MapPin, Star } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatDistanceKm } from "@/lib/geo";
import { ProductImage } from "@/components/product-image";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  pricePerDay: number;
  photos: string[];
  ratingAvg: number;
  ratingCount: number;
  rentalCount: number;
  distanceKm?: number | null;
  store: {
    id?: string;
    name: string;
    slug?: string;
    city: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  category?: { name: string } | null;
}

export function ProductCard({
  product,
  priority = false,
  onHoverStore,
}: {
  product: ProductCardData;
  priority?: boolean;
  onHoverStore?: (storeId: string | null) => void;
}) {
  const photo = product.photos[0];
  const storeId = product.store.id ?? null;

  return (
    <Link
      href={`/p/${product.slug}`}
      onMouseEnter={onHoverStore && storeId ? () => onHoverStore(storeId) : undefined}
      onMouseLeave={onHoverStore ? () => onHoverStore(null) : undefined}
      className="group relative flex h-full flex-col rounded-[1.75rem] bg-surface p-2 ring-1 ring-line transition duration-500 ease-out-expo hover:-translate-y-1.5 hover:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.3)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      <div className="relative aspect-4/3 overflow-hidden rounded-[1.4rem] bg-line/60 xs:aspect-4/5">
        {photo ? (
          <ProductImage
            path={photo}
            alt={product.name}
            priority={priority}
            className="size-full object-cover transition duration-700 ease-out-expo group-hover:scale-[1.06]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <ImageOff className="size-8" aria-label="Belum ada foto" />
          </div>
        )}

        <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1 ml:inset-x-2.5 ml:top-2.5">
          {product.category ? (
            <span className="min-w-0 truncate rounded-full bg-surface/85 px-2 py-0.5 text-[0.6875rem] font-semibold text-ink backdrop-blur ml:px-2.5 ml:py-1 ml:text-xs">
              {product.category.name}
            </span>
          ) : (
            <span />
          )}

          {product.ratingCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-surface/85 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-ink backdrop-blur ml:gap-1 ml:px-2.5 ml:py-1 ml:text-xs">
              <Star className="size-3 fill-amber-400 text-amber-400 ml:size-3.5" aria-hidden />
              {product.ratingAvg.toFixed(1)}
              <span className="hidden font-normal text-muted ml:inline">({product.ratingCount})</span>
            </span>
          )}
        </div>

        <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-ink/90 px-2 py-1 text-[0.6875rem] font-semibold text-canvas backdrop-blur ml:bottom-2.5 ml:left-2.5 ml:px-3 ml:py-1.5 ml:text-xs md:text-sm">
          {formatRupiah(product.pricePerDay)}
          <span className="text-[0.625rem] font-normal text-canvas/70 ml:text-xs"> / hari</span>
        </span>
      </div>

      <div className="flex flex-1 items-end justify-between gap-2 px-1.5 pb-1.5 pt-2.5 ml:gap-3 ml:px-3 ml:pb-3 ml:pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug tracking-tight text-ink ml:text-base md:text-lg">
            {product.name}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted ml:mt-1.5 ml:gap-1.5 ml:text-sm">
            <MapPin className="size-3 shrink-0 ml:size-3.5" aria-hidden />
            <span className="truncate">
              {product.store.name}
              {product.store.city ? ` · ${product.store.city}` : ""}
              {product.distanceKm != null ? ` (${formatDistanceKm(product.distanceKm)})` : ""}
            </span>
          </p>
          {product.rentalCount > 0 && (
            <p className="mt-1 text-[0.6875rem] text-muted ml:text-xs">Disewa {product.rentalCount}x</p>
          )}
        </div>

        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-ink transition duration-500 ease-out-expo group-hover:rotate-45 group-hover:bg-signal xs:hidden ml:grid ml:size-9 md:size-10"
        >
          <ArrowUpRight className="size-4 ml:size-4.5" />
        </span>
      </div>
    </Link>
  );
}
