import Link from "next/link";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/product-image";
import type { ProductCardData } from "@/components/product-card";

// Posisi tiga kartu yang saling menumpuk. Rotasi ada di pembungkus luar,
// animasi melayang di pembungkus dalam, supaya transform keduanya tidak bentrok.
const SLOTS = [
  { box: "left-2.5 sm:left-1 top-[8%] w-[49%] -rotate-6", delay: "0s" },
  { box: "right-2.5 sm:right-1 top-0 w-[45%] rotate-5", delay: "1.4s" },
  { box: "left-[25%] bottom-0 w-[49%] -rotate-2", delay: "2.8s" },
];

export function HeroCollage({ products }: { products: ProductCardData[] }) {
  const items = products.filter((p) => p.photos[0]).slice(0, 3);
  if (items.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Contoh barang yang bisa disewa"
      className="relative mx-auto h-70 w-full max-w-74 px-1.5 xs:h-88 xs:max-w-sm xs:px-0 ml:h-104 ml:max-w-md lg:h-144 lg:max-w-xl 3xl:h-160 3xl:max-w-2xl"
    >
      {items.map((p, i) => {
        const slot = SLOTS[i];
        return (
          <div key={p.id} className={cn("absolute transition-[z-index] hover:z-20 focus-within:z-20", slot.box)}>
            <div className="animate-float" style={{ animationDelay: slot.delay }}>
              <Link
                href={`/p/${p.slug}`}
                className="group relative block aspect-4/5 overflow-hidden rounded-[1.6rem] border-4 border-surface bg-line shadow-[0_30px_60px_-30px_rgb(0_0_0/0.45)]"
              >
                <ProductImage
                  path={p.photos[0]}
                  alt={p.name}
                  priority={i === 0}
                  className="size-full object-cover transition duration-700 ease-out-expo group-hover:scale-105"
                />
                <span className="absolute inset-x-1.5 bottom-1.5 flex flex-col gap-0.5 rounded-2xl bg-ink/85 px-2.5 py-1.5 text-[0.65rem] font-semibold leading-tight text-canvas backdrop-blur ml:inset-x-2 ml:bottom-2 ml:flex-row ml:items-center ml:justify-between ml:gap-2 ml:rounded-full ml:px-3 ml:text-[0.7rem]">
                  <span className="truncate">{p.name}</span>
                  <span className="shrink-0 text-signal">{formatRupiah(p.pricePerDay)}</span>
                </span>
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
