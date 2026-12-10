import Link from "next/link";
import { ExternalLink, ImageOff, Pencil, Plus, Star } from "lucide-react";
import { requireRole } from "@/server/session";
import { db } from "@/server/db";
import { ownStoreId } from "@/server/policies";
import { formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

export const metadata = { title: "Daftar Barang | PinjeS" };

const PRODUCT_STATUS: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Aktif", className: "bg-brand-soft text-brand" },
  DRAFT: { label: "Draf", className: "bg-warning/20 text-ink ring-1 ring-inset ring-warning/35" },
  INACTIVE: { label: "Nonaktif", className: "bg-line text-muted" },
};

const TABS = [
  { value: "all", label: "Aktif & Draf" },
  { value: "ACTIVE", label: "Aktif" },
  { value: "DRAFT", label: "Draf" },
  { value: "INACTIVE", label: "Nonaktif" },
] as const;

export default async function StoreProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(["STORE_OWNER"]);
  const storeId = ownStoreId(user);
  const sp = await searchParams;
  const activeTab = TABS.find((t) => t.value === sp.status)?.value ?? "all";

  const allProducts = await db.product.findMany({
    where: { storeId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { images: { take: 1, orderBy: { sortOrder: "asc" }, select: { path: true } } },
  });

  const products = allProducts.filter((p) =>
    activeTab === "all" ? p.status !== "INACTIVE" : p.status === activeTab,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-muted">Kelola toko</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">Daftar barang</h1>
        </div>
        <Button asChild variant="brand" className="w-full xs:w-auto">
          <Link href="/dashboard/store/products/new">
            <Plus aria-hidden /> Tambah barang
          </Link>
        </Button>
      </div>

      {allProducts.length > 0 && (
        <nav aria-label="Filter status barang" className="hide-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 py-1 xs:-mx-4 xs:px-4 md:mx-0 md:px-0">
          {TABS.map((t) => {
            const count =
              t.value === "all"
                ? allProducts.filter((p) => p.status !== "INACTIVE").length
                : allProducts.filter((p) => p.status === t.value).length;
            const active = activeTab === t.value;
            return (
              <Link
                key={t.value}
                href={t.value === "all" ? "/dashboard/store/products" : `/dashboard/store/products?status=${t.value}`}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold transition",
                  active ? "bg-ink text-canvas" : "bg-surface text-muted ring-1 ring-line hover:text-ink",
                )}
              >
                <span>{t.label}</span>
                <span className={cn("rounded-full px-1.5 py-0.5 text-[0.65rem]", active ? "bg-canvas/20 text-canvas" : "bg-canvas text-ink")}>
                  {count}
                </span>
              </Link>
            );
          })}
        </nav>
      )}

      {products.length === 0 ? (
        <div className="grid place-items-center gap-3 rounded-[1.75rem] border border-dashed border-line px-6 py-24 text-center">
          <p className="text-lg font-semibold">Belum ada barang di daftar ini</p>
          <p className="max-w-sm text-sm text-muted">Mulai sewakan barang atau periksa tab status lain.</p>
          <Button asChild variant="outline">
            <Link href="/dashboard/store/products/new">Tambah barang</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
          {products.map((product) => {
            const photo = product.images[0]?.path;
            const status = PRODUCT_STATUS[product.status] ?? { label: product.status, className: "bg-line/70 text-muted" };
            return (
              <li key={product.id}>
                <div className="group flex h-full flex-col rounded-[1.75rem] bg-surface p-2 ring-1 ring-line transition duration-500 ease-out-expo hover:-translate-y-1 hover:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.3)]">
                  <div className="relative aspect-4/3 overflow-hidden rounded-[1.4rem] bg-line/60">
                    {photo ? (
                      <ProductImage
                        path={photo}
                        alt={product.name}
                        className="size-full object-cover transition duration-700 ease-out-expo group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-muted">
                        <ImageOff className="size-7" aria-label="Belum ada foto" />
                      </div>
                    )}
                    <span
                      className={cn(
                        "absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur",
                        status.className,
                      )}
                    >
                      {status.label}
                    </span>
                    {product.stock <= 0 && (
                      <span className="absolute right-3 top-3 rounded-full bg-ink/90 px-3 py-1 text-xs font-semibold text-canvas">
                        Stok habis
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-3">
                    <p className="line-clamp-2 font-semibold leading-snug">{product.name}</p>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {formatRupiah(product.pricePerDay)}
                      <span className="font-sans text-xs font-normal text-muted"> / hari</span>
                    </p>
                    <dl className="mt-auto grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-t border-line pt-3 text-xs">
                      <div>
                        <dt className="text-muted">Stok</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums">{product.stock}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-muted">Deposit</dt>
                        <dd className="mt-0.5 truncate font-semibold tabular-nums">{formatRupiah(product.securityDeposit)}</dd>
                      </div>
                      <div className="text-right">
                        <dt className="text-muted">Ulasan</dt>
                        <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold tabular-nums">
                          <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden />
                          {product.ratingCount > 0 ? product.ratingAvg.toFixed(1) : "–"}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex items-center gap-2 border-t border-line pt-3">
                      <Button asChild size="sm" variant="default" className="flex-1 rounded-full text-xs">
                        <Link href={`/dashboard/store/products/${product.id}`}>
                          <Pencil className="size-3.5" aria-hidden /> Edit
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="rounded-full text-xs">
                        <Link href={`/p/${product.slug}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="size-3.5" aria-hidden /> Lihat
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
