import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { Wordmark } from "@/components/navbar";

interface AuthShellProps {
  eyebrow: string;
  headline: string;
  children: ReactNode;
}

/**
 * Tata letak split-screen berbingkai di dalam `.shell` agar sejajar dengan Navbar
 * dan Footer pada semua ukuran layar (Laptop, Laptop L, hingga 4K).
 */
export function AuthShell({ eyebrow, headline, children }: AuthShellProps) {
  return (
    <div className="shell flex flex-1 py-6 md:py-10 lg:items-center">
      <div className="grid w-full overflow-hidden rounded-4xl border border-line bg-surface shadow-xs lg:min-h-148 lg:grid-cols-2">
        {/* Panel merek, hanya di layar lebar */}
        <aside className="relative hidden overflow-hidden bg-ink p-12 text-canvas lg:flex lg:flex-col lg:justify-between 2xl:p-16">
          <div aria-hidden className="hero-glow pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative">
            <span className="font-display text-3xl font-bold tracking-tight">pinjes</span>
          </div>
          <div className="relative max-w-lg">
            <p className="text-eyebrow text-signal">{eyebrow}</p>
            <p
              className="text-display mt-5 text-canvas"
              style={{ fontSize: "clamp(2.25rem, 1rem + 2.2vw, 3.5rem)" }}
            >
              {headline}
            </p>
          </div>
        </aside>

        {/* Formulir */}
        <section className="flex items-center justify-center px-5 py-10 xs:px-8 md:py-14 lg:px-12 2xl:p-16">
          <Reveal immediate className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <Wordmark />
            </div>
            {children}
          </Reveal>
        </section>
      </div>
    </div>
  );
}
