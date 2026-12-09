import Link from "next/link";
import { ArrowUpRight, ImageOff, MapPin, Star } from "lucide-react";
import { formatRupiah } from "@/lib/format";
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
    store: { name: string; city: string };
    category?: { name: string } | null;
}

export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
    const photo = product.photos[0];

    return (
        <Link
            href={`/p/${product.slug}`}
            className="group relative flex h-full flex-col rounded-[1.75rem] bg-surface p-2 ring-1 ring-line transition duration-500 ease-out-expo hover:-translate-y-1.5 hover:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.3)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
            <div className="relative aspect-4/3 xs:aspect-4/5 overflow-hidden rounded-[1.4rem] bg-line/60">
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

                <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1 xs:inset-x-2.5 xs:top-2.5">
                    {product.category ? (
                        <span className="max-w-[58%] truncate rounded-full bg-surface/85 px-2 py-0.5 text-[0.6875rem] font-semibold text-ink backdrop-blur xs:px-2.5 xs:py-1 xs:text-xs">
                            {product.category.name}
                        </span>
                    ) : (
                        <span />
                    )}

                    {product.ratingCount > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface/85 px-2 py-0.5 text-[0.6875rem] font-semibold text-ink backdrop-blur xs:px-2.5 xs:py-1 xs:text-xs">
                            <Star className="size-3 fill-amber-400 text-amber-400 xs:size-3.5" aria-hidden />
                            {product.ratingAvg.toFixed(1)}
                            <span className="font-normal text-muted">({product.ratingCount})</span>
                        </span>
                    )}
                </div>

                <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-ink/90 px-2.5 py-1 text-xs font-semibold text-canvas backdrop-blur xs:bottom-2.5 xs:left-2.5 xs:px-3 xs:py-1.5 xs:text-sm">
                    {formatRupiah(product.pricePerDay)}
                    <span className="text-[0.65rem] font-normal text-canvas/70 xs:text-xs"> / hari</span>
                </span>
            </div>

            <div className="flex flex-1 items-end justify-between gap-2 px-2 pb-2 pt-2.5 xs:gap-3 xs:px-3 xs:pb-3 xs:pt-4">
                <div className="min-w-0">
                    <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug tracking-tight text-ink xs:text-base ml:text-lg">
                        {product.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted xs:mt-1.5 xs:gap-1.5 xs:text-sm">
                        <MapPin className="size-3 shrink-0 xs:size-3.5" aria-hidden />
                        <span className="truncate">
                            {product.store.name}
                            {product.store.city ? ` · ${product.store.city}` : ""}
                        </span>
                    </p>
                    {product.rentalCount > 0 && (
                        <p className="mt-1 text-[0.6875rem] text-muted xs:text-xs">Disewa {product.rentalCount}x</p>
                    )}
                </div>

                <span
                    aria-hidden
                    className="grid size-7.5 shrink-0 place-items-center rounded-full bg-canvas text-ink transition duration-500 ease-out-expo group-hover:rotate-45 group-hover:bg-signal xs:size-9 ml:size-10"
                >
                    <ArrowUpRight className="size-3.5 xs:size-4.5" />
                </span>
            </div>

        </Link>
    );
}
