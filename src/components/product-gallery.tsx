"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, ImageOff, X, ZoomIn } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

const SWIPE_THRESHOLD = 60;

export function ProductGallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const didDragRef = useRef(false);
  const count = photos.length;
  const safeIndex = count > 0 ? index % count : 0;
  const current = photos[safeIndex];

  const go = (next: number) => setIndex(((next % count) + count) % count);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (count < 2) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(index - 1);
    }
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (count > 1 && e.key === "ArrowRight") setIndex((i) => (i + 1) % count);
      if (count > 1 && e.key === "ArrowLeft") setIndex((i) => (i - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightboxOpen, count]);

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label={`Foto ${alt}`}
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={onKeyDown}
        className="group/gallery relative aspect-4/3 w-full touch-pan-y overflow-hidden rounded-[1.75rem] bg-line/60 ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand md:aspect-5/4 md:rounded-[2.25rem] lg:aspect-4/3"
      >
        {current ? (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${current}-${safeIndex}`}
              className="absolute inset-0 cursor-zoom-in"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              drag={count > 1 ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.25}
              onDragStart={() => {
                didDragRef.current = true;
              }}
              onClick={() => {
                if (didDragRef.current) {
                  didDragRef.current = false;
                  return;
                }
                setLightboxOpen(true);
              }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -SWIPE_THRESHOLD) go(safeIndex + 1);
                else if (info.offset.x > SWIPE_THRESHOLD) go(safeIndex - 1);
                window.setTimeout(() => {
                  didDragRef.current = false;
                }, 0);
              }}
            >
              <ProductImage
                path={current}
                alt={index === 0 ? alt : `${alt}, foto ${index + 1}`}
                priority={index === 0}
                className="pointer-events-none size-full select-none object-cover"
              />
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-muted">
            <ImageOff className="size-10" aria-hidden />
            <span className="text-sm">Belum ada foto</span>
          </div>
        )}

        {current && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Perbesar foto"
            className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-surface/85 text-ink opacity-90 shadow-md backdrop-blur transition hover:bg-surface focus-visible:opacity-100 active:scale-95 md:opacity-0 md:group-hover/gallery:opacity-100"
          >
            <ZoomIn className="size-4.5" aria-hidden />
          </button>
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Foto sebelumnya"
              className="absolute left-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/85 text-ink shadow-lg backdrop-blur transition hover:bg-surface active:scale-95 md:grid"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Foto berikutnya"
              className="absolute right-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/85 text-ink shadow-lg backdrop-blur transition hover:bg-surface active:scale-95 md:grid"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>

            <span
              aria-live="polite"
              className="absolute bottom-3 right-3 rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-canvas backdrop-blur"
            >
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="hide-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 py-1 xs:-mx-4 xs:px-4 md:mx-0 md:px-0">
          {photos.map((photo, i) => (
            <button
              key={`${photo}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Lihat foto ${i + 1} dari ${count}`}
              aria-current={i === safeIndex ? "true" : undefined}
              className={cn(
                "relative aspect-4/3 w-20 shrink-0 overflow-hidden rounded-2xl bg-line/60 ring-2 transition duration-300 ml:w-24 3xl:w-28",
                i === safeIndex ? "ring-ink" : "opacity-70 ring-transparent hover:opacity-100",
              )}
            >
              <ProductImage path={photo} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox perbesaran foto */}
      <AnimatePresence>
        {lightboxOpen && current && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Galeri ${alt}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-80 flex items-center justify-center bg-ink/95 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Tutup galeri"
              className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 grid size-11 place-items-center rounded-full bg-ink/70 text-canvas ring-1 ring-white/20 backdrop-blur transition hover:bg-ink"
            >
              <X className="size-6" aria-hidden />
            </button>

            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(safeIndex - 1);
                  }}
                  aria-label="Foto sebelumnya"
                  className="absolute left-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-ink/70 text-canvas ring-1 ring-white/20 backdrop-blur transition hover:bg-ink sm:left-6 sm:size-12"
                >
                  <ChevronLeft className="size-6" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(safeIndex + 1);
                  }}
                  aria-label="Foto berikutnya"
                  className="absolute right-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-ink/70 text-canvas ring-1 ring-white/20 backdrop-blur transition hover:bg-ink sm:right-6 sm:size-12"
                >
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[85dvh] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-ink sm:rounded-3xl lg:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl"
            >
              <ProductImage
                path={current}
                alt={`${alt}, foto ${safeIndex + 1}`}
                priority
                className="h-auto max-h-[85dvh] w-auto max-w-full object-contain"
              />
              {count > 1 && (
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-ink/80 px-3.5 py-1 text-xs font-semibold text-canvas">
                  {safeIndex + 1} / {count}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
