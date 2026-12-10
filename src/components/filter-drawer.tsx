"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { cn } from "@/lib/utils";

function CloseOnRouteChange({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;
  const isFirst = useRef(true);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const raf = window.requestAnimationFrame(() => onChangeRef.current());
    return () => window.cancelAnimationFrame(raf);
  }, [key]);

  return null;
}

interface FilterDrawerProps {
  activeCount: number;
  children: ReactNode;
}

export function FilterDrawer({ activeCount, children }: FilterDrawerProps) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const drawerOpen = open && !isDesktop;

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  return (
    <>
      <Suspense fallback={null}>
        <CloseOnRouteChange onChange={() => setOpen(false)} />
      </Suspense>

      {/* Tombol mengambang di atas bottom navigation (mobile) dan di dasar layar (tablet) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center md:bottom-6 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          aria-controls="filter-drawer"
          className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas transition active:scale-95"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filter
          {activeCount > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-signal text-xs font-bold text-ink">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-60 bg-ink/50 backdrop-blur-sm transition-[opacity,visibility] duration-500 lg:hidden",
          drawerOpen ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
        )}
      />

      <div
        id="filter-drawer"
        role={isDesktop ? undefined : "dialog"}
        aria-modal={isDesktop ? undefined : true}
        aria-label="Filter pencarian"
        inert={!isDesktop && !open}
        className={cn(
          "fixed inset-x-0 bottom-0 z-70 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-4xl bg-surface px-4 pt-3 transition-[transform,opacity,visibility] duration-500 ease-out-expo xs:px-5",
          "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
          open
            ? "visible translate-y-0 opacity-100 shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.4)]"
            : "pointer-events-none invisible translate-y-full opacity-0 shadow-none lg:pointer-events-auto lg:visible lg:opacity-100",
          "lg:static lg:z-auto lg:max-h-none lg:translate-y-0 lg:overflow-visible lg:rounded-4xl lg:border lg:border-line lg:p-6 lg:shadow-none lg:transition-none",
        )}
      >
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line lg:hidden" />

        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">Filter</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup filter"
            className="grid size-10 place-items-center rounded-full bg-canvas text-ink transition active:scale-95 lg:hidden"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {children}
      </div>
    </>
  );
}