"use client";

import { useState } from "react";
import Link from "next/link";
import { Boxes, ClipboardList, Eye, EyeOff, Settings, ShieldAlert, Star, Store, Users, Wallet } from "lucide-react";
import {
  useAdminOverview,
  useAdminReviews,
  useAdminSettings,
  useApproveDeposit,
  useApproveStore,
  usePendingDeposits,
  usePendingStores,
  useRejectDeposit,
  useRejectStore,
  useToggleReviewVisibility,
  useToggleStoreStatus,
  useUpdateAdminSettings,
  type AdminSettingsFormValues,
} from "@/features/admin/hooks";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Kotak alasan penolakan / penangguhan. */
function ReasonBox({
  busy,
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  busy: boolean;
  placeholder: string;
  submitLabel: string;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="space-y-2 rounded-2xl bg-canvas p-3 ring-1 ring-line">
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        rows={2}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full resize-none rounded-xl border border-line bg-surface p-2.5 text-xs text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
      />
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() => {
            if (reason.trim().length < 3) {
              setError("Tulis alasan minimal 3 karakter.");
              return;
            }
            onSubmit(reason.trim());
          }}
          className="rounded-full text-xs font-bold"
        >
          {busy ? "Memproses..." : submitLabel}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={busy} className="rounded-full text-xs">
          Batal
        </Button>
      </div>
    </div>
  );
}

function SettingsEditor({ initial }: { initial: AdminSettingsFormValues }) {
  const updateSettings = useUpdateAdminSettings();
  const [form, setForm] = useState<AdminSettingsFormValues>(initial);

  const set = <K extends keyof AdminSettingsFormValues>(key: K, value: AdminSettingsFormValues[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings.mutate(form);
  };

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6 rounded-[1.75rem] border border-line bg-surface p-6 shadow-sm">
      <div className="border-b border-line pb-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <Settings className="size-5 text-brand" aria-hidden />
          Pengaturan Platform
        </h2>
        <p className="mt-1 text-xs text-muted">
          Mengatur rekening tujuan top-up deposit toko, tarif biaya layanan, dan mode pemeliharaan.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="platform_name" className="text-xs font-semibold text-muted">Nama Platform</Label>
          <Input
            id="platform_name"
            value={form.platform_name}
            onChange={(e) => set("platform_name", e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="support_whatsapp" className="text-xs font-semibold text-muted">WhatsApp Dukungan</Label>
          <Input
            id="support_whatsapp"
            value={form.support_whatsapp}
            onChange={(e) => set("support_whatsapp", e.target.value)}
            placeholder="6281234567890"
            className="font-mono"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="service_fee" className="text-xs font-semibold text-muted">Biaya Layanan (Rp)</Label>
          <Input
            id="service_fee"
            type="number"
            min={0}
            value={form.service_fee}
            onChange={(e) => set("service_fee", Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="minimum_deposit" className="text-xs font-semibold text-muted">Minimal Top-up (Rp)</Label>
          <Input
            id="minimum_deposit"
            type="number"
            min={10000}
            value={form.minimum_deposit}
            onChange={(e) => set("minimum_deposit", Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="low_balance_threshold" className="text-xs font-semibold text-muted">Ambang Saldo Rendah</Label>
          <Input
            id="low_balance_threshold"
            type="number"
            min={0}
            value={form.low_balance_threshold}
            onChange={(e) => set("low_balance_threshold", Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payment_window_hours" className="text-xs font-semibold text-muted">Batas Bayar (Jam)</Label>
          <Input
            id="payment_window_hours"
            type="number"
            min={1}
            max={72}
            value={form.payment_window_hours}
            onChange={(e) => set("payment_window_hours", Number(e.target.value))}
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-line pt-5">
        <h3 className="text-sm font-bold text-ink">Rekening Bank Tujuan Top-up Deposit</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_name" className="text-xs font-semibold text-muted">Nama Bank</Label>
            <Input
              id="admin_bank_name"
              value={form.admin_bank_name}
              onChange={(e) => set("admin_bank_name", e.target.value)}
              placeholder="Contoh: BCA"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_account" className="text-xs font-semibold text-muted">Nomor Rekening</Label>
            <Input
              id="admin_bank_account"
              value={form.admin_bank_account}
              onChange={(e) => set("admin_bank_account", e.target.value)}
              placeholder="1234567890"
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_account_name" className="text-xs font-semibold text-muted">Atas Nama</Label>
            <Input
              id="admin_bank_account_name"
              value={form.admin_bank_account_name}
              onChange={(e) => set("admin_bank_account_name", e.target.value)}
              placeholder="PT PinjeS Nusantara"
            />
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line bg-canvas p-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldAlert className="size-4 text-warning" aria-hidden />
            Mode Pemeliharaan (Maintenance Mode)
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Jika aktif, semua mutasi non-admin (booking, upload, daftar) diblokir sementara dengan status 503.
          </p>
        </div>
        <input
          type="checkbox"
          checked={form.maintenance_mode}
          onChange={(e) => set("maintenance_mode", e.target.checked)}
          className="size-5 accent-brand"
        />
      </label>

      <Button type="submit" size="lg" variant="signal" disabled={updateSettings.isPending}>
        {updateSettings.isPending ? "Menyimpan..." : "Simpan Pengaturan Platform"}
      </Button>
    </form>
  );
}

const STORE_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Aktif", cls: "bg-brand-soft text-brand" },
  PENDING_REVIEW: { label: "Menunggu", cls: "bg-amber-100 text-amber-900" },
  DRAFT: { label: "Draf", cls: "bg-line text-muted" },
  REJECTED: { label: "Ditolak", cls: "bg-red-100 text-red-800" },
  SUSPENDED: { label: "Dinonaktifkan", cls: "bg-red-100 text-red-800" },
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<"stores" | "deposits" | "managed" | "reviews" | "settings">("stores");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const { data: overviewData } = useAdminOverview();
  const { data: deposits, isLoading: depositsLoading } = usePendingDeposits();
  const approveDeposit = useApproveDeposit();
  const rejectDeposit = useRejectDeposit();

  const { data: stores, isLoading: storesLoading } = usePendingStores();
  const approveStore = useApproveStore();
  const rejectStore = useRejectStore();

  const toggleStoreStatus = useToggleStoreStatus();
  const { data: reviews, isLoading: reviewsLoading } = useAdminReviews();
  const toggleReview = useToggleReviewVisibility();
  const { data: settings, isLoading: settingsLoading } = useAdminSettings();

  const busy =
    approveDeposit.isPending ||
    rejectDeposit.isPending ||
    approveStore.isPending ||
    rejectStore.isPending ||
    toggleStoreStatus.isPending;

  const tabClass = (active: boolean) =>
    cn(
      "shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition duration-200 sm:text-sm",
      active ? "bg-ink text-canvas shadow-xs" : "text-muted hover:bg-ink/5 hover:text-ink",
    );

  const ov = overviewData?.overview;

  return (
    <div className="max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">Admin PinjeS</h1>
          <p className="mt-1 text-sm text-muted">
            Pusat kendali verifikasi toko, deposit, moderasi ulasan, dan pengaturan platform.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" className="rounded-full text-xs font-semibold">
            <Link href="/" target="_blank">
              Lihat website utama
            </Link>
          </Button>
        </div>
      </div>

      {/* Ringkasan KPI Platform */}
      {ov && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { icon: Users, label: "Total Pengguna", val: ov.usersCount },
            { icon: Store, label: "Toko Aktif", val: ov.activeStoresCount },
            { icon: Boxes, label: "Barang Aktif", val: ov.activeProductsCount },
            { icon: ClipboardList, label: "Pesanan Aktif / Selesai", val: `${ov.activeBookingsCount} / ${ov.completedBookingsCount}` },
            { icon: Wallet, label: "Total Deposit Toko", val: formatRupiah(ov.totalDepositBalance) },
          ].map((stat) => (
            <div key={stat.label} className="rounded-3xl border border-line bg-surface p-4 shadow-xs">
              <stat.icon className="size-4 text-brand" aria-hidden />
              <p className="mt-2 text-xs text-muted">{stat.label}</p>
              <p className="mt-1 font-display text-xl font-bold tracking-tight text-ink">{stat.val}</p>
            </div>
          ))}
        </div>
      )}

      <div
        role="tablist"
        aria-label="Menu Admin"
        className="hide-scrollbar flex w-full gap-1.5 overflow-x-auto rounded-full bg-surface p-1.5 ring-1 ring-line sm:w-fit"
      >
        <button
          role="tab"
          type="button"
          aria-selected={tab === "stores"}
          onClick={() => {
            setTab("stores");
            setRejectingId(null);
          }}
          className={tabClass(tab === "stores")}
        >
          Toko menunggu ({stores?.length ?? 0})
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === "deposits"}
          onClick={() => {
            setTab("deposits");
            setRejectingId(null);
          }}
          className={tabClass(tab === "deposits")}
        >
          Deposit menunggu ({deposits?.length ?? 0})
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === "managed"}
          onClick={() => {
            setTab("managed");
            setRejectingId(null);
          }}
          className={tabClass(tab === "managed")}
        >
          Semua toko ({overviewData?.stores.length ?? 0})
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === "reviews"}
          onClick={() => {
            setTab("reviews");
            setRejectingId(null);
          }}
          className={tabClass(tab === "reviews")}
        >
          Ulasan
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === "settings"}
          onClick={() => {
            setTab("settings");
            setRejectingId(null);
          }}
          className={tabClass(tab === "settings")}
        >
          Pengaturan
        </button>
      </div>

      {/* Tab 1: Toko Menunggu */}
      {tab === "stores" && (
        <section className="space-y-4">
          {storesLoading ? (
            <p className="p-12 text-center text-sm text-muted">Memuat pengajuan toko...</p>
          ) : !stores || stores.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-line p-12 text-center text-sm text-muted">
              <p className="font-bold text-ink">Tidak ada toko yang menunggu tinjauan</p>
              <p className="mt-1 text-xs text-muted">Pengajuan toko baru akan muncul di sini.</p>
            </div>
          ) : (
            stores.map((s) => (
              <article key={s.id} className="space-y-4 rounded-[1.75rem] border border-line bg-surface p-6 shadow-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2 className="font-display text-xl font-bold tracking-tight text-ink">{s.name}</h2>
                  <p className="text-xs text-muted">
                    Diajukan {s.submittedAt ? `${formatDateTime(s.submittedAt)} WIB` : "-"}
                  </p>
                </div>

                <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">Pemilik</dt>
                    <dd className="font-semibold text-ink">
                      {s.owner.name} ({s.owner.email})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">WhatsApp</dt>
                    <dd className="font-mono text-ink">{s.whatsapp || "-"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted">Alamat</dt>
                    <dd className="text-ink">{[s.address, s.city].filter(Boolean).join(", ") || "-"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted">Deskripsi</dt>
                    <dd className="text-ink">{s.description || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Rekening</dt>
                    <dd className="text-ink">
                      {s.bankAccountNumber
                        ? `${s.bankName ?? ""} ${s.bankAccountNumber} a.n. ${s.bankAccountName ?? ""}`
                        : "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">QRIS</dt>
                    <dd>
                      {s.qrisImagePath ? (
                        <a
                          href={`/api/files/${s.qrisImagePath}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-brand hover:underline"
                        >
                          Lihat QRIS
                        </a>
                      ) : (
                        "-"
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-line pt-4">
                  {rejectingId === s.id ? (
                    <ReasonBox
                      busy={rejectStore.isPending}
                      placeholder="Alasan penolakan toko..."
                      submitLabel="Kirim penolakan"
                      onCancel={() => setRejectingId(null)}
                      onSubmit={(reason) =>
                        rejectStore.mutate({ storeId: s.id, reason }, { onSuccess: () => setRejectingId(null) })
                      }
                    />
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="signal"
                        disabled={busy}
                        onClick={() => approveStore.mutate(s.id)}
                        className="rounded-full font-bold text-ink"
                      >
                        {approveStore.isPending ? "Menyetujui..." : "Setujui toko"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setRejectingId(s.id)}
                        className="rounded-full"
                      >
                        Tolak
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Tab 2: Deposit Menunggu */}
      {tab === "deposits" && (
        <section className="overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-sm">
          <div className="flex flex-col gap-1 border-b border-line bg-canvas/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-base font-bold text-ink">
              Deposit menunggu verifikasi ({deposits?.length ?? 0})
            </h2>
            <span className="text-xs text-muted">
              Saldo ini dipotong biaya layanan setiap toko mengonfirmasi pesanan.
            </span>
          </div>

          {depositsLoading ? (
            <div className="p-12 text-center text-sm text-muted">Memuat permohonan deposit...</div>
          ) : !deposits || deposits.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted">
              <p className="font-bold text-ink">Tidak ada deposit yang menunggu</p>
              <p className="mt-1 text-xs text-muted">Permohonan top-up dari toko akan muncul di sini.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas/40 text-left text-muted">
                    <th className="p-4 font-semibold">Waktu (WIB)</th>
                    <th className="p-4 font-semibold">Toko</th>
                    <th className="p-4 font-semibold">Jumlah</th>
                    <th className="p-4 font-semibold">Pengirim</th>
                    <th className="p-4 font-semibold">Bukti transfer</th>
                    <th className="p-4 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {deposits.map((d) => {
                    const sender =
                      [d.senderName, d.senderBank ? `(${d.senderBank})` : null].filter(Boolean).join(" ") || "-";
                    return (
                      <tr key={d.id} className="align-top transition hover:bg-canvas/50">
                        <td className="p-4 text-muted">{formatDateTime(d.createdAt)}</td>
                        <td className="p-4 font-bold text-ink">{d.store.name}</td>
                        <td className="p-4 font-mono text-sm font-bold text-ink">{formatRupiah(d.amount)}</td>
                        <td className="p-4 text-muted">{sender}</td>
                        <td className="p-4">
                          <a
                            href={`/api/files/${d.proofPath}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-brand hover:underline"
                          >
                            Lihat bukti
                          </a>
                        </td>
                        <td className="min-w-60 p-4">
                          {rejectingId === d.id ? (
                            <ReasonBox
                              busy={rejectDeposit.isPending}
                              placeholder="Alasan penolakan deposit..."
                              submitLabel="Kirim penolakan"
                              onCancel={() => setRejectingId(null)}
                              onSubmit={(reason) =>
                                rejectDeposit.mutate(
                                  { depositId: d.id, reason },
                                  { onSuccess: () => setRejectingId(null) },
                                )
                              }
                            />
                          ) : (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="signal"
                                disabled={busy}
                                onClick={() => approveDeposit.mutate(d.id)}
                                className="rounded-full text-xs font-bold text-ink"
                              >
                                {approveDeposit.isPending ? "Menyetujui..." : "Setujui"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => setRejectingId(d.id)}
                                className="rounded-full text-xs font-bold"
                              >
                                Tolak
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Kelola Semua Toko */}
      {tab === "managed" && (
        <section className="overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-sm">
          <div className="border-b border-line bg-canvas/60 p-5">
            <h2 className="font-display text-base font-bold text-ink">Daftar Toko Terdaftar</h2>
          </div>
          {!overviewData ? (
            <div className="p-12 text-center text-sm text-muted">Memuat daftar toko...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas/40 text-left text-muted">
                    <th className="p-4 font-semibold">Toko</th>
                    <th className="p-4 font-semibold">Kota</th>
                    <th className="p-4 font-semibold">Status</th>
                    <th className="p-4 font-semibold">Deposit</th>
                    <th className="p-4 font-semibold">Barang / Pesanan</th>
                    <th className="p-4 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overviewData.stores.map((st) => {
                    const badge = STORE_STATUS_BADGE[st.status] ?? { label: st.status, cls: "bg-line text-muted" };
                    return (
                      <tr key={st.id} className="align-top transition hover:bg-canvas/50">
                        <td className="p-4">
                          <Link href={`/toko/${st.slug}`} target="_blank" className="font-bold text-ink hover:underline">
                            {st.name}
                          </Link>
                          <p className="text-muted">{st.owner.name} ({st.owner.email})</p>
                        </td>
                        <td className="p-4 text-muted">{st.city || "-"}</td>
                        <td className="p-4">
                          <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", badge.cls)}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="p-4 font-mono font-bold text-ink">{formatRupiah(st.depositBalance)}</td>
                        <td className="p-4 text-muted">
                          {st._count.products} barang · {st._count.bookings} pesanan
                        </td>
                        <td className="min-w-52 p-4">
                          {rejectingId === `suspend-${st.id}` ? (
                            <ReasonBox
                              busy={toggleStoreStatus.isPending}
                              placeholder="Alasan penonaktifan..."
                              submitLabel="Nonaktifkan"
                              onCancel={() => setRejectingId(null)}
                              onSubmit={(reason) =>
                                toggleStoreStatus.mutate(
                                  { storeId: st.id, action: "SUSPEND", reason },
                                  { onSuccess: () => setRejectingId(null) },
                                )
                              }
                            />
                          ) : st.status === "ACTIVE" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setRejectingId(`suspend-${st.id}`)}
                              className="rounded-full text-xs text-danger"
                            >
                              Nonaktifkan
                            </Button>
                          ) : st.status === "SUSPENDED" ? (
                            <Button
                              size="sm"
                              variant="brand"
                              disabled={busy}
                              onClick={() => toggleStoreStatus.mutate({ storeId: st.id, action: "REACTIVATE" })}
                              className="rounded-full text-xs"
                            >
                              Aktifkan kembali
                            </Button>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Moderasi Ulasan */}
      {tab === "reviews" && (
        <section className="space-y-3">
          {reviewsLoading ? (
            <div className="p-12 text-center text-sm text-muted">Memuat ulasan...</div>
          ) : !reviews || reviews.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-line p-12 text-center text-sm text-muted">
              Belum ada ulasan dari penyewa.
            </div>
          ) : (
            reviews.map((rev) => (
              <article
                key={rev.id}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-[1.75rem] border border-line bg-surface p-5 shadow-xs sm:flex-row sm:items-center",
                  rev.isHidden && "opacity-60",
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-ink">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                      {rev.rating}/5
                    </span>
                    <span className="text-muted">·</span>
                    <Link href={`/p/${rev.product.slug}`} target="_blank" className="font-semibold text-brand hover:underline">
                      {rev.product.name}
                    </Link>
                    <span className="text-muted">({rev.store.name})</span>
                    {rev.isHidden && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-red-800">
                        Disembunyikan
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-ink">{rev.comment}</p>
                  <p className="text-xs text-muted">
                    Oleh {rev.customer.name} ({rev.customer.email}) · {formatDateTime(rev.createdAt)} WIB
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={toggleReview.isPending}
                  onClick={() => toggleReview.mutate({ reviewId: rev.id, hidden: !rev.isHidden })}
                  className="shrink-0 rounded-full text-xs"
                >
                  {rev.isHidden ? (
                    <>
                      <Eye className="size-3.5" aria-hidden /> Tampilkan
                    </>
                  ) : (
                    <>
                      <EyeOff className="size-3.5" aria-hidden /> Sembunyikan
                    </>
                  )}
                </Button>
              </article>
            ))
          )}
        </section>
      )}

      {/* Tab 5: Pengaturan Platform */}
      {tab === "settings" && (
        settingsLoading || !settings ? (
          <div className="p-12 text-center text-sm text-muted">Memuat pengaturan platform...</div>
        ) : (
          <SettingsEditor initial={settings} />
        )
      )}
    </div>
  );
}
