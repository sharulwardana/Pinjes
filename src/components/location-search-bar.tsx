"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const QUICK_SEARCHES = ["Kamera", "Drone", "Tenda", "PlayStation", "Proyektor", "Speaker"];

export function LocationSearchBar({ cities = [] }: { cities?: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");

  const go = (qVal: string, cityVal = city) => {
    const sp = new URLSearchParams();
    const q = qVal.trim();
    const c = cityVal.trim();
    if (q) sp.set("q", q);
    if (c) sp.set("city", c);
    const qs = sp.toString();
    router.push(qs ? `/search?${qs}` : "/search");
  };

  return (
    <div className="w-full max-w-2xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(query);
        }}
        className="flex flex-wrap items-center gap-1.5 rounded-[1.75rem] border border-line bg-surface p-1.5 pl-3.5 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)] transition duration-300 focus-within:border-ink focus-within:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.4)] xs:flex-nowrap xs:gap-2 xs:rounded-full xs:pl-5"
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
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none xs:py-3 xs:text-base"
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

        <Button type="submit" size="default" className="shrink-0 px-3 xs:px-5 ml:h-12 ml:px-7 ml:text-base">
          <span className="hidden xs:inline">Cari</span>
          <ArrowRight aria-hidden className="size-4" />
        </Button>
      </form>

      <div className="mt-4 flex items-center gap-2">
        <span className="shrink-0 text-xs font-medium text-muted">Sering dicari</span>
        <div className="hide-scrollbar -mr-4 flex gap-2 overflow-x-auto pr-4">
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
