import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { requireUser } from "@/server/session";
import { getUserFavorites } from "@/server/services/favorites";
import { ProductCard } from "@/components/product-card";

export const metadata: Metadata = { title: "Favorit Saya | PinjeS" };

export default async function FavoritesPage() {
  const user = await requireUser("/favorites");
  const items = await getUserFavorites(user.id);

  return (
    <div className="shell space-y-8 pb-12 pt-4 md:pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-brand">Koleksi</p>
          <h1 className="text-title mt-3 text-ink">Barang favorit</h1>
        </div>
        <span className="text-sm text-muted">{items.length} tersimpan</span>
      </header>

      {items.length === 0 ? (
        <div className="flex flex-col items-center rounded-4xl border border-dashed border-line bg-surface/60 px-4 py-14 text-center xs:px-5 xs:py-20">
          <span className="grid size-16 place-items-center rounded-full bg-danger/10 text-danger ring-1 ring-danger/25">
            <Heart className="size-7" aria-hidden />
          </span>
          <p className="mt-5 font-display text-2xl font-bold tracking-tight text-ink">Belum ada barang favorit</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Tekan tombol Favorit di halaman barang untuk menyimpannya di sini agar mudah ditemukan lagi.
          </p>
          <Link
            href="/search"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas transition hover:bg-ink/85 active:scale-95"
          >
            Jelajahi barang
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xs:grid-cols-2 ml:gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4 3xl:grid-cols-5">
          {items.map((product, i) => (
            <ProductCard key={product.id} product={product} priority={i < 4} />
          ))}
        </div>
      )}
    </div>
  );
}
