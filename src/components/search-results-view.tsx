"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutGrid, Map as MapIcon } from "lucide-react";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { MapView, type ExploreMapStore, type MapBounds } from "@/components/maps/map-view";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { cn } from "@/lib/utils";

interface SearchResultsViewProps {
  items: ProductCardData[];
  baseParams: Record<string, string | undefined>;
}

export function SearchResultsView({ items, baseParams }: SearchResultsViewProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [hoveredStoreId, setHoveredStoreId] = useState<string | null>(null);
  const [showDesktopMap, setShowDesktopMap] = useState(true);
  const [mobileMode, setMobileMode] = useState<"list" | "map">("list");

  const mapStores = useMemo<ExploreMapStore[]>(() => {
    const grouped = new Map<string, ExploreMapStore>();
    for (const item of items) {
      const s = item.store;
      if (!s.id || s.latitude == null || s.longitude == null) continue;
      const existing = grouped.get(s.id);
      if (!existing) {
        grouped.set(s.id, {
          id: s.id,
          name: s.name,
          slug: s.slug ?? "",
          city: s.city,
          latitude: s.latitude,
          longitude: s.longitude,
          minPrice: item.pricePerDay,
          productCount: 1,
          sampleProductSlug: item.slug,
          sampleProductName: item.name,
          samplePhoto: item.photos[0] ?? null,
        });
      } else {
        existing.productCount += 1;
        if (item.pricePerDay < existing.minPrice) {
          existing.minPrice = item.pricePerDay;
          existing.sampleProductSlug = item.slug;
          existing.sampleProductName = item.name;
          existing.samplePhoto = item.photos[0] ?? null;
        }
      }
    }
    return [...grouped.values()];
  }, [items]);

  const hasMap = mapStores.length > 0;
  // Mount MapView HANYA saat benar-benar terlihat, supaya fitBounds tidak jalan di kontainer 0x0
  const mapVisible = hasMap && (isDesktop ? showDesktopMap : mobileMode === "map");

  const handleSearchBounds = (b: MapBounds) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({
      ...baseParams,
      north: String(b.north),
      south: String(b.south),
      east: String(b.east),
      west: String(b.west),
      page: undefined,
    })) {
      if (v) sp.set(k, v);
    }
    router.push(`/search?${sp.toString()}`);
  };

  return (
    <div className="space-y-4">
      {hasMap && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">
            Menampilkan {mapStores.length} lokasi toko pada peta
          </p>

          {/* Toggle desktop */}
          <button
            type="button"
            onClick={() => setShowDesktopMap((v) => !v)}
            className="hidden h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:border-ink lg:inline-flex"
          >
            {showDesktopMap ? <LayoutGrid className="size-3.5" aria-hidden /> : <MapIcon className="size-3.5" aria-hidden />}
            {showDesktopMap ? "Sembunyikan peta" : "Tampilkan peta"}
          </button>

          {/* Toggle mobile/tablet */}
          <div className="ml-auto inline-flex rounded-full border border-line bg-surface p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMode("list")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition",
                mobileMode === "list" ? "bg-ink text-canvas" : "text-muted",
              )}
            >
              <LayoutGrid className="size-3.5" aria-hidden />
              Daftar
            </button>
            <button
              type="button"
              onClick={() => setMobileMode("map")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition",
                mobileMode === "map" ? "bg-ink text-canvas" : "text-muted",
              )}
            >
              <MapIcon className="size-3.5" aria-hidden />
              Peta
            </button>
          </div>
        </div>
      )}

      <div
        className={cn(
          "grid gap-5 xl:gap-6",
          hasMap &&
          showDesktopMap &&
          "lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_24rem] 3xl:grid-cols-[minmax(0,1fr)_30rem]",
        )}
      >
        <div
          className={cn(
            "grid min-w-0 grid-cols-1 gap-3.5 xs:grid-cols-2 xs:gap-3.5 ml:gap-4 md:grid-cols-3 md:gap-5",
            hasMap && showDesktopMap
              ? "lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-2 3xl:grid-cols-3"
              : "lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5",
            hasMap && mobileMode === "map" && "hidden lg:grid",
          )}
        >
          {items.map((product, i) => (
            <ProductCard
              key={product.id}
              product={product}
              priority={i < 2}
              onHoverStore={mapVisible && isDesktop ? setHoveredStoreId : undefined}
            />
          ))}
        </div>

        {mapVisible && (
          <div className="mb-16 h-[60dvh] min-w-0 overflow-hidden rounded-3xl border border-line bg-surface shadow-xs md:mb-14 lg:sticky lg:top-28 lg:mb-0 lg:h-[calc(100dvh-8.5rem)] lg:rounded-4xl">
            <MapView
              mode="explore"
              stores={mapStores}
              hoveredStoreId={hoveredStoreId}
              onSearchBounds={handleSearchBounds}
              title="Peta sebaran toko rental"
              className="size-full"
            />
          </div>
        )}
      </div>
    </div>
  );
}
