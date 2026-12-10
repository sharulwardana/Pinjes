"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LocateFixed, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const QUICK_SEARCHES = ["Kamera", "Drone", "Tenda", "PlayStation", "Proyektor", "Speaker"];

export function LocationSearchBar({ cities = [] }: { cities?: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [locating, setLocating] = useState(false);

  const go = (qVal: string, cityVal = city) => {
    const sp = new URLSearchParams();
    const q = qVal.trim();
    const c = cityVal.trim();
    if (q) sp.set("q", q);
    if (c) sp.set("city", c);
    const qs = sp.toString();
    router.push(qs ? `/search?${qs}` : "/search");
  };

  const goNearMe = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Browser belum mendukung akses lokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const sp = new URLSearchParams();
        if (query.trim()) sp.set("q", query.trim());
        sp.set("sort", "nearest");
        sp.set("lat", pos.coords.latitude.toFixed(5));
        sp.set("lng", pos.coords.longitude.toFixed(5));
        router.push(`/search?${sp.toString()}`);
      },
      () => {
        setLocating(false);
        toast.error("Izin lokasi ditolak. Pilih kota atau cari manual.");
      },
    );
  };

  return (
    <div className="w-full min-w-0 max-w-2xl 3xl:max-w-3xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(query);
        }}
        className="flex w-full min-w-0 flex-nowrap items-center gap-1.5 rounded-full border border-line bg-surface p-1.5 pl-3.5 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)] transition duration-300 focus-within:border-ink focus-within:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.4)] xs:gap-2 xs:pl-5"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Search className="size-4.5 shrink-0 text-muted xs:size-5" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Mau sewa apa hari ini?"
            aria-label="Cari barang"
            enterKeyHint="search"
            className="w-full min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none xs:py-3 xs:text-base"
          />
        </div>

        {cities.length > 0 && (
          <div className="hidden items-center gap-1.5 border-l border-line pl-3 sm:flex">
            <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Filter kota"
              className="max-w-36 bg-transparent py-2 pr-2 text-sm font-medium text-ink focus:outline-none"
            >
              <option value="">Semua kota</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <Button type="submit" size="default" className="size-10 shrink-0 p-0 xs:h-11 xs:w-auto xs:px-5 ml:h-12 ml:px-7 ml:text-base">
          <span className="hidden xs:inline">Cari</span>
          <ArrowRight aria-hidden className="size-4" />
        </Button>
      </form>

      {/* Pilihan kota untuk HP & tombol sekitar saya */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {cities.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 sm:hidden">
            <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden />
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                go(query, e.target.value);
              }}
              aria-label="Filter kota"
              className="max-w-40 bg-transparent text-xs font-medium text-ink focus:outline-none"
            >
              <option value="">Semua kota</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={goNearMe}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-brand transition hover:border-brand disabled:opacity-50"
        >
          <LocateFixed className="size-3.5" aria-hidden />
          {locating ? "Mencari..." : "Terdekat dariku"}
        </button>
      </div>

      <div className="mt-3 flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-xs font-medium text-muted">Sering dicari</span>
        <div className="hide-scrollbar -mr-3 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-3 xs:-mr-4 xs:pr-4 md:mr-0 md:pr-0">
          {QUICK_SEARCHES.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => go(label)}
              className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition duration-300 hover:border-ink hover:bg-ink hover:text-canvas xs:px-4 xs:py-2 xs:text-sm"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
