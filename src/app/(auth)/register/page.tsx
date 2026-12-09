"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, ShoppingBag, Store } from "lucide-react";
import { useRegister } from "@/features/auth/hooks";
import { registerSchema, type RegisterInput } from "@/features/auth/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth-shell";

const ACCOUNT_TYPES = [
  { value: "renter", label: "Penyewa", icon: ShoppingBag },
  { value: "owner", label: "Pemilik toko", icon: Store },
] as const;

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}

function RegisterForm() {
  const registerMut = useRegister();
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || undefined;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { accountType: "renter" },
  });

  const accountType = useWatch({ control, name: "accountType" });

  const onSubmit = (data: RegisterInput) => {
    registerMut.mutate({ ...data, next });
  };

  return (
    <AuthShell eyebrow="Ekosistem rental lokal" headline="Mulai sewa atau buka tokomu sendiri.">
      <h1 className="text-title text-ink">Daftar PinjeS</h1>
          <p className="mt-3 text-base text-muted">Mulai menyewa barang atau daftarkan toko rentalmu di sekitarmu.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-ink">Daftar sebagai</legend>
              <div className="grid grid-cols-2 gap-3">
                {ACCOUNT_TYPES.map(({ value, label, icon: Icon }) => (
                  <label
                    key={value}
                    htmlFor={`type-${value}`}
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-line bg-surface p-4 transition-colors hover:border-ink/40 has-checked:border-brand has-checked:bg-brand-soft/40 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
                  >
                    <input
                      type="radio"
                      id={`type-${value}`}
                      value={value}
                      className="sr-only"
                      {...register("accountType")}
                      disabled={registerMut.isPending}
                    />
                    <Icon className="size-6 text-ink/75" aria-hidden />
                    <span className="text-sm font-semibold text-ink">{label}</span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.accountType?.message} />
            </fieldset>

            {accountType === "owner" && (
              <p className="rounded-2xl bg-canvas p-4 text-xs leading-relaxed text-muted ring-1 ring-line">
                Setelah mendaftar, lengkapi profil toko di Pengaturan Toko dan top-up saldo deposit agar tokomu bisa menerima pesanan.
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Nama lengkap</Label>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Budi Santoso"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                {...register("name")}
                disabled={registerMut.isPending}
              />
              <FieldError id="name-error" message={errors.name?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
                disabled={registerMut.isPending}
              />
              <FieldError id="email-error" message={errors.email?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className="pr-11"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error password-hint" : "password-hint"}
                  {...register("password")}
                  disabled={registerMut.isPending}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:text-ink"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
              </div>
              <p id="password-hint" className="text-xs text-muted">
                Minimal 8 karakter dengan kombinasi huruf dan angka.
              </p>
              <FieldError id="password-error" message={errors.password?.message} />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={registerMut.isPending}>
              {registerMut.isPending ? "Memproses..." : "Daftar sekarang"}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-muted">
            Sudah punya akun?{" "}
            <Link
              href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              Masuk
            </Link>
          </p>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-12 text-sm text-muted">
          Memuat...
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}