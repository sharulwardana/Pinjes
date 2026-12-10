"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Heart, Menu, ReceiptText, Search, User, X } from "lucide-react";
import { useAuth, useLogout } from "@/features/auth/hooks";
import { NotificationsMenu } from "@/components/notifications-menu";
import { cn, initials } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const LINKS = [
  { href: "/search", label: "Jelajahi", category: null },
  { href: "/search?category=kamera", label: "Kamera", category: "kamera" },
  { href: "/search?category=camping", label: "Camping", category: "camping" },
  { href: "/search?category=kendaraan", label: "Kendaraan", category: "kendaraan" },
];

function accountLink(role?: string) {
  if (role === "ADMIN") return { href: "/admin", label: "Panel admin" };
  if (role === "STORE_OWNER") return { href: "/dashboard/store", label: "Dashboard toko" };
  return { href: "/orders", label: "Pesanan saya" };
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-0.5 font-display text-xl font-bold tracking-tight text-ink xs:text-2xl", className)}>
      pinjes
      <span aria-hidden className="size-1.5 translate-y-[-0.1em] rounded-full bg-signal ring-2 ring-ink xs:size-2" />
    </span>
  );
}

function DesktopNavLinks() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCategory = pathname === "/search" ? searchParams.get("category") : null;

  return (
    <nav aria-label="Menu utama" className="hidden items-center gap-1 lg:flex">
      {LINKS.map((link) => {
        const active =
          pathname === "/search" &&
          (link.category === null ? !activeCategory : activeCategory === link.category);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300",
              active ? "bg-ink text-canvas" : "text-muted hover:bg-ink/5 hover:text-ink",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SearchParamsClose({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;
  const isFirst = useRef(true);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const raf = window.requestAnimationFrame(() => onNavigateRef.current());
    return () => window.cancelAnimationFrame(raf);
  }, [key]);

  return null;
}

export function Navbar() {
  const { user, isLoading } = useAuth();
  const logout = useLogout();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const account = accountLink(user?.role);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu modal: kunci scroll, dukung Escape, trap fokus keyboard, dan kembalikan fokus ke trigger button
  useEffect(() => {
    if (!open) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const triggerEl = triggerRef.current;

    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      '[tabindex]:not([tabindex="-1"])',
    ].join(",");

    const frame = window.requestAnimationFrame(() => {
      closeRef.current?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;

      const focusable = menuRef.current
        ? Array.from(menuRef.current.querySelectorAll<HTMLElement>(focusableSelector))
        : [];
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      triggerEl?.focus();
    };
  }, [open]);

  return (
    <header className={cn("sticky top-0 pt-3 md:pt-4", open ? "z-60" : "z-50")}>
      <div className="shell">
        <div
          className={cn(
            "relative flex h-13 items-center justify-between gap-2 rounded-full border pl-4 pr-1.5 transition-all duration-500 ease-out-expo xs:h-14 xs:gap-3 xs:pl-5 xs:pr-2 md:h-16",
            scrolled
              ? "border-line bg-surface/80 shadow-[0_12px_40px_-16px_rgb(0_0_0/0.25)] backdrop-blur-xl"
              : "border-line/60 bg-surface/75 shadow-sm backdrop-blur-md xs:border-transparent xs:bg-transparent xs:shadow-none xs:backdrop-blur-none",
          )}
        >
          <Link href="/" aria-label="PinjeS, ke beranda" className="shrink-0">
            <Wordmark />
          </Link>

          <Suspense fallback={null}>
            <SearchParamsClose onNavigate={() => setOpen(false)} />
          </Suspense>

          <Suspense
            fallback={
              <nav aria-label="Menu utama" className="hidden items-center gap-1 lg:flex">
                {LINKS.map((l) => (
                  <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-sm font-medium text-muted">
                    {l.label}
                  </Link>
                ))}
              </nav>
            }
          >
            <DesktopNavLinks />
          </Suspense>

          <div className="flex items-center gap-1.5 md:gap-2">
            <Link
              href="/search"
              aria-label="Cari barang"
              className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5 xs:size-11"
            >
              <Search className="size-4.5 xs:size-5" aria-hidden />
            </Link>

            {isLoading ? (
              <div className="hidden h-11 w-32 animate-pulse rounded-full bg-ink/5 lg:block" />
            ) : user ? (
              <>
                <Link
                  href="/favorites"
                  aria-label="Barang favorit"
                  title="Favorit saya"
                  className="hidden size-10 place-items-center rounded-full text-ink/75 transition-colors hover:bg-ink/5 hover:text-ink lg:grid"
                >
                  <Heart className="size-4.5" aria-hidden />
                </Link>
                {(user.role === "STORE_OWNER" || user.role === "ADMIN") && (
                  <Link
                    href="/orders"
                    aria-label="Pesanan saya"
                    title="Pesanan saya"
                    className="hidden size-10 place-items-center rounded-full text-ink/75 transition-colors hover:bg-ink/5 hover:text-ink lg:grid"
                  >
                    <ReceiptText className="size-4.5" aria-hidden />
                  </Link>
                )}
                <NotificationsMenu />
                <Link
                  href="/profile"
                  title={`Profil ${user.name}`}
                  aria-label={`Profil ${user.name}`}
                  className="hidden h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3 text-xs font-semibold text-ink transition hover:border-ink lg:inline-flex"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-brand-soft text-[0.6875rem] font-bold text-brand">
                    {initials(user.name) || <User className="size-3.5" aria-hidden />}
                  </span>
                  <span className="max-w-24 truncate">{user.name.split(" ")[0]}</span>
                </Link>
                <Link
                  href={account.href}
                  className="hidden h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-canvas transition hover:bg-ink/85 lg:inline-flex"
                >
                  {account.label}
                  <ArrowUpRight className="size-4" aria-hidden />
                </Link>
                <button
                  type="button"
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                  className="hidden h-11 items-center rounded-full px-3 text-sm font-medium text-muted transition-colors hover:text-ink disabled:opacity-50 lg:inline-flex"
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-11 items-center rounded-full px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/5 lg:inline-flex"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="hidden h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-canvas transition hover:bg-ink/85 lg:inline-flex"
                >
                  Mulai sewa
                  <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              </>
            )}

            <button
              type="button"
              aria-label="Buka menu"
              aria-expanded={open}
              aria-controls="menu-mobile"
              onClick={() => setOpen(true)}
              ref={triggerRef}
              className="grid size-10 place-items-center rounded-full bg-ink text-canvas transition active:scale-95 xs:size-11 lg:hidden"
            >
              <Menu className="size-4.5 xs:size-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            id="menu-mobile"
            role="dialog"
            aria-modal="true"
            aria-label="Menu utama"
            className="fixed inset-0 z-60 flex flex-col overflow-y-auto bg-canvas pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 md:pt-4 lg:hidden"
            initial={{ clipPath: "circle(0% at 90% 4%)" }}
            animate={{ clipPath: "circle(150% at 90% 4%)" }}
            exit={{ clipPath: "circle(0% at 90% 4%)" }}
            transition={{ duration: reduceMotion ? 0.01 : 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="shell flex flex-1 flex-col">
              <div className="flex h-13 items-center justify-between gap-2 rounded-full border border-transparent pl-4 pr-1.5 xs:h-14 xs:gap-3 xs:pl-5 xs:pr-2 md:h-16">
                <Link href="/" onClick={() => setOpen(false)} aria-label="PinjeS, ke beranda" className="shrink-0">
                  <Wordmark />
                </Link>
                <button
                  type="button"
                  ref={closeRef}
                  aria-label="Tutup menu"
                  onClick={() => setOpen(false)}
                  className="grid size-10 place-items-center rounded-full bg-ink text-canvas transition active:scale-95 xs:size-11"
                >
                  <X className="size-4.5 xs:size-5" aria-hidden />
                </button>
              </div>

              <ul className="mt-8 flex flex-col">
                {LINKS.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.07, duration: reduceMotion ? 0.01 : 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="border-b border-line"
                  >
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between py-4 font-display text-3xl font-bold tracking-tight text-ink xs:py-5 xs:text-4xl ml:text-5xl"
                    >
                      {link.label}
                      <ArrowUpRight className="size-6 text-muted xs:size-7" aria-hidden />
                    </Link>
                  </motion.li>
                ))}
              </ul>

              <div className="mt-auto flex flex-col gap-3 pt-10">
                {user ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Link
                        href="/favorites"
                        onClick={() => setOpen(false)}
                        className="flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold text-ink"
                      >
                        <Heart className="size-4" aria-hidden />
                        Favorit
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setOpen(false)}
                        className="flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold text-ink"
                      >
                        <User className="size-4" aria-hidden />
                        Profil
                      </Link>
                    </div>
                    <Link
                      href={account.href}
                      onClick={() => setOpen(false)}
                      className="flex h-14 items-center justify-center rounded-full bg-ink text-base font-semibold text-canvas"
                    >
                      {account.label}
                    </Link>
                    {(user.role === "STORE_OWNER" || user.role === "ADMIN") && (
                      <Link
                        href="/orders"
                        onClick={() => setOpen(false)}
                        className="flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold text-ink"
                      >
                        <ReceiptText className="size-4" aria-hidden />
                        Pesanan saya (Penyewa)
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        logout.mutate();
                      }}
                      className="flex h-14 items-center justify-center rounded-full border border-line text-base font-semibold text-ink"
                    >
                      Keluar
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      onClick={() => setOpen(false)}
                      className="flex h-14 items-center justify-center rounded-full bg-signal text-base font-semibold text-ink"
                    >
                      Mulai sewa
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="flex h-14 items-center justify-center rounded-full border border-line text-base font-semibold text-ink"
                    >
                      Masuk
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
