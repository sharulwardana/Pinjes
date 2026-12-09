"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Jeda dalam detik, berguna untuk memberi efek berurutan. */
  delay?: number;
  /** Jarak geser awal dalam piksel. */
  y?: number;
  /** true = langsung beranimasi saat dimuat (untuk bagian paling atas halaman). */
  immediate?: boolean;
}

/**
 * Muncul dengan naik halus.
 * Memiliki fallback timeout dan observer toleran agar di Chrome DevTools full-page
 * screenshot, mode hemat daya mobile, dan scroll cepat tidak pernah ada konten yang blank.
 */
export function Reveal({ children, className, delay = 0, y = 20, immediate = false }: RevealProps) {
  const reduceMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => {
    if (immediate) return true;
    if (typeof window !== "undefined" && !("IntersectionObserver" in window)) return true;
    return false;
  });

  const shouldBeVisible = visible || reduceMotion;

  useEffect(() => {
    if (shouldBeVisible) return;
    const el = ref.current;
    if (!el) return;

    // Safety fallback: setelah 900ms, pastikan elemen terlihat otomatis
    // Menjamin capture screenshot DevTools dan koneksi lambat tidak pernah blank
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 900);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          window.clearTimeout(timer);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px 300px 0px" },
    );

    observer.observe(el);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [shouldBeVisible]);

  if (immediate || reduceMotion) {
    return (
      <div
        className={cn(!reduceMotion && "animate-rise", className)}
        style={!reduceMotion && delay ? { animationDelay: `${delay}s` } : undefined}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={cn("transition-all duration-700", className)}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : `translateY(${y}px)`,
        transitionTimingFunction: EASE,
        transitionDelay: visible && delay ? `${delay}s` : undefined,
      }}
    >
      {children}
    </div>
  );
}


