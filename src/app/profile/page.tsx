import type { Metadata } from "next";
import { requireUser } from "@/server/session";
import { ProfileForm } from "@/components/profile-form";

export const metadata: Metadata = { title: "Profil Akun | PinjeS" };

const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: "Penyewa",
  STORE_OWNER: "Pemilik Toko",
  ADMIN: "Administrator",
};

export default async function ProfilePage() {
  const user = await requireUser("/profile");

  return (
    <div className="shell max-w-2xl space-y-6 pb-12 pt-4 md:pt-8">
      <header>
        <p className="text-eyebrow text-brand">Akun</p>
        <h1 className="text-title mt-3 text-ink">Profil saya</h1>
        <p className="mt-2 text-sm text-muted">
          Perbarui nama dan nomor WhatsApp aktif untuk kemudahan komunikasi saat penyewaan.
        </p>
      </header>

      <ProfileForm
        email={user.email}
        role={ROLE_LABEL[user.role] ?? user.role}
        defaultName={user.name}
        defaultPhone={user.phone ?? ""}
      />
    </div>
  );
}
