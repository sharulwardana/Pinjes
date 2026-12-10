"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileSchema, type ProfileInput } from "@/features/auth/schemas";
import { useUpdateProfile } from "@/features/auth/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: "Penyewa",
  STORE_OWNER: "Pemilik toko",
  ADMIN: "Admin",
};

export function ProfileForm({
  email,
  role,
  defaultName,
  defaultPhone,
}: {
  email: string;
  role: string;
  defaultName: string;
  defaultPhone: string;
}) {
  const updateProfile = useUpdateProfile();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: defaultName,
      phone: defaultPhone,
    },
  });

  const onSubmit = (data: ProfileInput) => {
    updateProfile.mutate(data);
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5 rounded-3xl border border-line bg-surface p-4 shadow-xs xs:rounded-[1.75rem] xs:p-5 md:p-6"
    >
      <div className="space-y-1.5">
        <Label htmlFor="email">Email akun</Label>
        <Input id="email" type="email" value={email} disabled className="bg-canvas opacity-70" />
        <p className="text-xs text-muted">Peran akun: {ROLE_LABELS[role] ?? role}</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="name">Nama lengkap</Label>
        <Input
          id="name"
          autoComplete="name"
          {...register("name")}
          aria-invalid={Boolean(errors.name)}
          disabled={updateProfile.isPending}
        />
        {errors.name && (
          <p role="alert" className="text-xs text-danger">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="phone">Nomor HP / WhatsApp</Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Contoh: 081234567890"
          className="font-mono"
          aria-invalid={Boolean(errors.phone)}
          {...register("phone")}
          disabled={updateProfile.isPending}
        />
        <p className="text-xs text-muted">
          Dipakai agar toko atau penyewa dapat menghubungimu langsung lewat WhatsApp saat koordinasi serah terima barang.
        </p>
        {errors.phone && (
          <p role="alert" className="text-xs text-danger">
            {errors.phone.message}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" variant="signal" disabled={updateProfile.isPending} className="w-full sm:w-auto">
        {updateProfile.isPending ? "Menyimpan..." : "Simpan profil"}
      </Button>
    </form>
  );
}
