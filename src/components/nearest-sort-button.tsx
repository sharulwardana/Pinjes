"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface NearestSortButtonProps {
  active: boolean;
  baseParams: Record<string, string | undefined>;
}

export function NearestSortButton({ active, baseParams }: NearestSortButtonProps) {
  const router = useRouter();
  const [locating, setLocating] = useState(false);

  const handleClick = () => {
    if (baseParams.lat && baseParams.lng) {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries({ ...baseParams, sort: "nearest", page: undefined })) {
        if (v) sp.set(k, v);
      }
      router.push(`/search?${sp.toString()}`);
      return;
    }

    if (!("geolocation" in navigator)) {
      toast.error("Browser tidak mendukung akses lokasi.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const sp = new URLSearchParams();
        for (const [k, v] of Object.entries({
          ...baseParams,
          sort: "nearest",
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
          page: undefined,
        })) {
          if (v) sp.set(k, v);
        }
        router.push(`/search?${sp.toString()}`);
      },
      () => {
        setLocating(false);
        toast.error("Izin lokasi ditolak oleh browser.");
      },
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={locating}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition duration-300",
        active ? "bg-brand-soft text-brand" : "text-muted hover:bg-ink/5 hover:text-ink",
      )}
    >
      <LocateFixed className="size-3.5" aria-hidden />
      {locating ? "Mencari lokasi..." : "Terdekat"}
    </button>
  );
}
