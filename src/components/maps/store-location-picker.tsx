"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LocateFixed, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapView } from "./map-view";

interface GeocodeSuggestion {
  label: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
}

const CITY_PRESETS = [
  { city: "Jakarta Selatan", lat: -6.2615, lng: 106.8106 },
  { city: "Bandung", lat: -6.9175, lng: 107.6191 },
  { city: "Surakarta", lat: -7.5755, lng: 110.8243 },
  { city: "Semarang", lat: -6.9932, lng: 110.4203 },
  { city: "Yogyakarta", lat: -7.7956, lng: 110.3695 },
];

interface StoreLocationPickerProps {
  lat: number | null;
  lng: number | null;
  onChangeCoords: (lat: number | null, lng: number | null) => void;
  onFillAddress?: (address: string, city: string) => void;
  disabled?: boolean;
}

export function StoreLocationPicker({
  lat,
  lng,
  onChangeCoords,
  onFillAddress,
  disabled = false,
}: StoreLocationPickerProps) {
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [latDraft, setLatDraft] = useState<string | null>(null);
  const [lngDraft, setLngDraft] = useState<string | null>(null);

  // Autocomplete alamat ter-debounce dengan AbortController
  useEffect(() => {
    const q = searchText.trim();
    if (q.length < 3) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: GeocodeSuggestion[] };
        setSuggestions(json.data ?? []);
        setDropdownOpen(true);
      } catch {
        /* abaikan abort atau error jaringan sementara */
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 450);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchText]);

  // Tutup dropdown saran saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen]);

  const visibleSuggestions = dropdownOpen && searchText.trim().length >= 3 ? suggestions : [];

  const reverseFill = async (targetLat: number, targetLng: number) => {
    if (!onFillAddress) return;
    try {
      const res = await fetch(`/api/geocode/reverse?lat=${targetLat}&lng=${targetLng}`);
      if (!res.ok) return;
      const json = (await res.json()) as { data?: GeocodeSuggestion | null };
      if (json.data) {
        onFillAddress(json.data.address, json.data.city);
      }
    } catch {
      /* opsional: jika gagal reverse geocode, koordinat tetap tersimpan */
    }
  };

  const handleUseMyLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Browser tidak mendukung geolokasi.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = parseFloat(pos.coords.latitude.toFixed(6));
        const nextLng = parseFloat(pos.coords.longitude.toFixed(6));
        onChangeCoords(nextLat, nextLng);
        reverseFill(nextLat, nextLng);
        setIsLocating(false);
        toast.success("Titik GPS diperbarui. Geser pin bila perlu penyesuaian.");
      },
      () => {
        setIsLocating(false);
        toast.error("Akses lokasi GPS ditolak oleh browser.");
      },
    );
  };

  const latDisplay = latDraft ?? (lat != null && Number.isFinite(lat) ? String(lat) : "");
  const lngDisplay = lngDraft ?? (lng != null && Number.isFinite(lng) ? String(lng) : "");

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-canvas/50 p-3 xs:p-4">
      <div className="flex flex-col items-start justify-between gap-2.5 xs:flex-row xs:flex-wrap xs:items-center">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
            Pin Lokasi di Peta
          </p>
          <p className="text-xs text-muted">
            Cari alamat, klik peta, atau geser pin untuk menandai lokasi pengambilan barang.
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={isLocating || disabled}
          className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition hover:border-ink disabled:opacity-50 xs:w-auto"
        >
          <LocateFixed className="size-3.5 shrink-0 text-brand" aria-hidden />
          {isLocating ? "Mencari..." : "Gunakan lokasi saya"}
        </button>
      </div>

      {/* Pencarian Alamat */}
      <div ref={searchBoxRef} className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          type="search"
          value={searchText}
          onFocus={() => {
            if (suggestions.length > 0) setDropdownOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setSearchText(next);
            setSearching(false);
            if (next.trim().length < 3) setDropdownOpen(false);
          }}
          placeholder="Cari nama jalan, kelurahan, atau gedung..."
          aria-label="Cari alamat di peta"
          disabled={disabled}
          className={searching ? "bg-surface pl-10 pr-20" : "bg-surface pl-10"}
        />
        {searching && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted">
            Mencari...
          </span>
        )}
        {visibleSuggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
          >
            {visibleSuggestions.map((s, idx) => (
              <li key={`${s.lat}-${s.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    onChangeCoords(parseFloat(s.lat.toFixed(6)), parseFloat(s.lng.toFixed(6)));
                    onFillAddress?.(s.address, s.city);
                    setSearchText("");
                    setSuggestions([]);
                    setDropdownOpen(false);
                    setSearching(false);
                  }}
                  className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-canvas"
                >
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden />
                  <span className="line-clamp-2 text-ink">{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Preset Kota */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted">Pusat kota cepat:</span>
        {CITY_PRESETS.map((p) => (
          <button
            key={p.city}
            type="button"
            disabled={disabled}
            onClick={() => {
              onChangeCoords(p.lat, p.lng);
              onFillAddress?.("", p.city);
            }}
            className="rounded-full border border-line bg-surface px-3 py-1 font-medium text-ink transition hover:border-ink disabled:opacity-50"
          >
            {p.city}
          </button>
        ))}
      </div>

      {/* Peta Interaktif Draggable */}
      <div className="h-60 w-full overflow-hidden rounded-2xl border border-line bg-surface xs:h-72 md:h-80 3xl:h-96">
        <MapView
          mode="pick"
          lat={lat}
          lng={lng}
          title="Pilih titik lokasi toko di peta"
          onPick={(nextLat, nextLng) => {
            onChangeCoords(nextLat, nextLng);
          }}
          className="size-full"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="wrap-break-word">
          {lat != null && lng != null
            ? `Koordinat aktif: ${lat.toFixed(5)}, ${lng.toFixed(5)} (geser pin untuk koreksi)`
            : "Klik peta atau cari alamat untuk memasang pin."}
        </span>
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink hover:underline"
        >
          Atur koordinat manual
          <ChevronDown className={`size-3.5 transition-transform ${showManual ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </div>

      {showManual && (
        <div className="grid grid-cols-1 gap-3 pt-1 xs:grid-cols-2 xs:gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="latitude" className="text-xs text-muted">
              Latitude (-90 s.d. 90)
            </Label>
            <Input
              id="latitude"
              type="text"
              inputMode="decimal"
              placeholder="-6.9932"
              value={latDisplay}
              onFocus={() => setLatDraft(lat != null && Number.isFinite(lat) ? String(lat) : "")}
              onChange={(e) => {
                const raw = e.target.value.replace(",", ".");
                setLatDraft(raw);
                if (raw.trim() === "") {
                  onChangeCoords(null, lng);
                  return;
                }
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= -90 && parsed <= 90) {
                  onChangeCoords(parsed, lng);
                }
              }}
              onBlur={() => setLatDraft(null)}
              disabled={disabled}
              className="font-mono text-base sm:text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="longitude" className="text-xs text-muted">
              Longitude (-180 s.d. 180)
            </Label>
            <Input
              id="longitude"
              type="text"
              inputMode="decimal"
              placeholder="110.4203"
              value={lngDisplay}
              onFocus={() => setLngDraft(lng != null && Number.isFinite(lng) ? String(lng) : "")}
              onChange={(e) => {
                const raw = e.target.value.replace(",", ".");
                setLngDraft(raw);
                if (raw.trim() === "") {
                  onChangeCoords(lat, null);
                  return;
                }
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= -180 && parsed <= 180) {
                  onChangeCoords(lat, parsed);
                }
              }}
              onBlur={() => setLngDraft(null)}
              disabled={disabled}
              className="font-mono text-base sm:text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}