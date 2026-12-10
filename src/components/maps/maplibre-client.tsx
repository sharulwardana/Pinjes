"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin, RefreshCw, X } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/workers/maplibre-gl-worker.mjs");
}

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const DEFAULT_CENTER: [number, number] = [106.8272, -6.1754]; // Monas / Jakarta

export interface ExploreMapStore {
  id: string;
  name: string;
  slug: string;
  city: string;
  latitude: number;
  longitude: number;
  minPrice: number;
  productCount: number;
  sampleProductSlug: string;
  sampleProductName: string;
  samplePhoto?: string | null;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface MapLibreProps {
  mode: "view" | "pick" | "explore";
  lat?: number | null;
  lng?: number | null;
  title?: string;
  zoom?: number;
  onPick?: (lat: number, lng: number) => void;
  stores?: ExploreMapStore[];
  hoveredStoreId?: string | null;
  onSearchBounds?: (bounds: MapBounds) => void;
  className?: string;
}

function compactPrice(amount: number): string {
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    return `Rp ${Number.isInteger(jt) ? jt : jt.toFixed(1).replace(".", ",")}jt`;
  }
  return `Rp ${Math.round(amount / 1000)}rb`;
}

export default function MapLibreClient({
  mode,
  lat,
  lng,
  title,
  zoom = 15,
  onPick,
  stores = [],
  hoveredStoreId,
  onSearchBounds,
  className,
}: MapLibreProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const singleMarkerRef = useRef<maplibregl.Marker | null>(null);
  const exploreMarkersRef = useRef<Map<string, { marker: maplibregl.Marker; btn: HTMLButtonElement }>>(new Map());
  const onPickRef = useRef(onPick);
  const userMovedRef = useRef(false);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const [selectedStore, setSelectedStore] = useState<ExploreMapStore | null>(null);
  const [dirtyBounds, setDirtyBounds] = useState<MapBounds | null>(null);
  const [mapError, setMapError] = useState(false);

  // Inisialisasi MapLibre instance sekali
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const exploreMarkers = exploreMarkersRef.current;

    const initialCenter: [number, number] =
      lat != null && lng != null
        ? [lng, lat]
        : stores.length > 0
          ? [stores[0].longitude, stores[0].latitude]
          : DEFAULT_CENTER;

    const initialZoom = lat != null && lng != null ? zoom : mode === "explore" ? 11 : 12;

    const map = new maplibregl.Map({
      container: el,
      style: STYLE_URL,
      center: initialCenter,
      zoom: initialZoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;

    map.on("error", () => {
      // Hanya menandai error jika style/peta utama gagal total saat offline
      if (!map.isStyleLoaded()) setMapError(true);
    });

    map.on("style.load", () => {
      for (const id of ["highway-shield-non-us", "highway-shield-us-interstate", "road_shield_us"]) {
        if (map.getLayer(id)) map.removeLayer(id);
      }
    });

    map.on("load", () => {
      setMapError(false);
    });

    if (mode === "pick") {
      map.getCanvas().style.cursor = "crosshair";
      map.on("click", (e: maplibregl.MapMouseEvent) => {
        const nextLat = parseFloat(e.lngLat.lat.toFixed(6));
        const nextLng = parseFloat(e.lngLat.lng.toFixed(6));
        onPickRef.current?.(nextLat, nextLng);
      });
    }

    if (mode === "explore") {
      map.on("dragstart", () => {
        userMovedRef.current = true;
      });
      map.on("zoomstart", (e: { originalEvent?: unknown }) => {
        if (e.originalEvent) userMovedRef.current = true;
      });
      map.on("moveend", () => {
        if (!userMovedRef.current) return;
        const b = map.getBounds();
        setDirtyBounds({
          north: Number(b.getNorth().toFixed(5)),
          south: Number(b.getSouth().toFixed(5)),
          east: Number(b.getEast().toFixed(5)),
          west: Number(b.getWest().toFixed(5)),
        });
      });
    }

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      singleMarkerRef.current?.remove();
      singleMarkerRef.current = null;
      exploreMarkers.forEach(({ marker }) => marker.remove());
      exploreMarkers.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Update marker tunggal untuk mode view & pick
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode === "explore") return;

    if (lat == null || lng == null) {
      singleMarkerRef.current?.remove();
      singleMarkerRef.current = null;
      return;
    }

    if (!singleMarkerRef.current) {
      const pin = document.createElement("div");
      pin.className =
        "grid size-10 -translate-y-1/2 place-items-center rounded-full border-2 border-surface bg-ink text-signal shadow-lg cursor-grab active:cursor-grabbing";
      const dot = document.createElement("span");
      dot.className = "size-3 rounded-full bg-signal";
      pin.appendChild(dot);

      const marker = new maplibregl.Marker({
        element: pin,
        draggable: mode === "pick",
      })
        .setLngLat([lng, lat])
        .addTo(map);

      if (mode === "pick") {
        marker.on("dragend", () => {
          const p = marker.getLngLat();
          onPickRef.current?.(parseFloat(p.lat.toFixed(6)), parseFloat(p.lng.toFixed(6)));
        });
      }

      singleMarkerRef.current = marker;
    } else {
      singleMarkerRef.current.setLngLat([lng, lat]);
    }

    map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), zoom), duration: 450 });
  }, [lat, lng, mode, zoom]);

  // Sinkronkan pin harga toko untuk mode explore
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== "explore") return;

    exploreMarkersRef.current.forEach(({ marker }) => marker.remove());
    exploreMarkersRef.current.clear();

    if (stores.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();

    for (const store of stores) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = compactPrice(store.minPrice);
      btn.setAttribute("aria-label", `${store.name} · mulai ${formatRupiah(store.minPrice)}`);
      btn.className =
        "rounded-full bg-ink px-3 py-1.5 font-display text-xs font-bold text-canvas shadow-md ring-2 ring-surface transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand";

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setSelectedStore(store);
      });

      const marker = new maplibregl.Marker({ element: btn })
        .setLngLat([store.longitude, store.latitude])
        .addTo(map);

      exploreMarkersRef.current.set(store.id, { marker, btn });
      bounds.extend([store.longitude, store.latitude]);
    }

    if (!userMovedRef.current) {
      if (stores.length === 1) {
        map.jumpTo({ center: [stores[0].longitude, stores[0].latitude], zoom: 13 });
      } else {
        map.fitBounds(bounds, { padding: 56, maxZoom: 14, duration: 0 });
      }
    }
  }, [mode, stores]);

  // Highlight marker saat card di-hover atau dipilih
  useEffect(() => {
    if (mode !== "explore") return;
    exploreMarkersRef.current.forEach(({ marker, btn }, storeId) => {
      const active = storeId === hoveredStoreId || storeId === selectedStore?.id;
      const el = marker.getElement();
      if (active) {
        el.style.zIndex = "30";
        btn.className =
          "rounded-full bg-signal px-3.5 py-1.5 font-display text-xs font-bold text-ink shadow-xl ring-2 ring-ink scale-110 transition-transform duration-150";
      } else {
        el.style.zIndex = "1";
        btn.className =
          "rounded-full bg-ink px-3 py-1.5 font-display text-xs font-bold text-canvas shadow-md ring-2 ring-surface transition-transform duration-150 hover:scale-110";
      }
    });
  }, [mode, hoveredStoreId, selectedStore?.id]);

  return (
    <div className={cn("relative overflow-hidden bg-canvas", className)}>
      <div ref={containerRef} className="size-full" aria-label={title ?? "Peta lokasi"} />

      {mode === "explore" && dirtyBounds && onSearchBounds && (
        <button
          type="button"
          onClick={() => {
            const b = dirtyBounds;
            userMovedRef.current = false;
            setDirtyBounds(null);
            onSearchBounds(b);
          }}
          className="absolute left-1/2 top-3 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-lg ring-1 ring-line transition hover:bg-signal active:scale-95"
        >
          <RefreshCw className="size-3.5" aria-hidden />
          Cari di area peta ini
        </button>
      )}

      {mode === "explore" && selectedStore && (
        <div className="absolute inset-x-3 bottom-3 z-30 mx-auto max-w-sm rounded-3xl border border-line bg-surface p-3 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-2xl bg-line/60">
              {selectedStore.samplePhoto ? (
                <ProductImage path={selectedStore.samplePhoto} alt={selectedStore.sampleProductName} className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-muted">
                  <MapPin className="size-5" aria-hidden />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-ink">{selectedStore.name}</p>
              <p className="truncate text-xs text-muted">
                {selectedStore.city} · {selectedStore.productCount} barang
              </p>
              <p className="mt-1 text-xs font-semibold text-brand">
                Mulai {formatRupiah(selectedStore.minPrice)}/hari
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedStore(null)}
              aria-label="Tutup info toko"
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <Link
              href={`/p/${selectedStore.sampleProductSlug}`}
              className="flex-1 rounded-full bg-ink py-2 text-center text-xs font-semibold text-canvas transition hover:bg-ink/85"
            >
              Lihat barang
            </Link>
            <Link
              href={`/toko/${selectedStore.slug}`}
              className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-ink"
            >
              Profil toko
            </Link>
          </div>
        </div>
      )}

      {mapError && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-canvas/90 p-4 text-center text-xs text-muted">
          Peta interaktif gagal dimuat. Periksa koneksi internetmu atau buka langsung lewat Google Maps.
        </div>
      )}
    </div>
  );
}
