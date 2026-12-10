"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Settings,
  ShieldAlert,
  Star,
  Store,
  Users,
  Wallet,
  X,
} from "lucide-react";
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
import { fileUrl } from "@/lib/files";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { ProductImage } from "@/components/product-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface PreviewItem {
  path: string;
  title: string;
  isPdf?: boolean;
}

const DOC_TYPE_LABEL: Record<"STOREFRONT_PHOTO" | "BUSINESS_LICENSE" | "OTHER", string> = {
  STOREFRONT_PHOTO: "Foto Depan Toko",
  BUSINESS_LICENSE: "SIUP / NIB / Legalitas",
  OTHER: "Dokumen Lainnya",
};

function FilePreviewModal({ item, onClose }: { item: PreviewItem | null; onClose: () => void }) {
  useEffect(() => {
    if (!item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [item, onClose]);

  if (!item) return null;
  const href = fileUrl(item.path) || `/api/files/${item.path}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
      className="fixed inset-0 z-80 flex items-center justify-center bg-ink/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl lg:max-w-3xl 3xl:max-w-4xl"
      >
        <div className="flex items-center justify-between gap-2.5 border-b border-line px-4 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
          <p className="min-w-0 truncate font-display text-sm font-bold text-ink xs:text-base">{item.title}</p>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka di tab baru"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-semibold text-ink transition hover:border-ink xs:px-3"
            >
              <span className="hidden xs:inline">Tab baru</span>
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="grid size-8 place-items-center rounded-full bg-canvas text-ink transition hover:bg-line"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex max-h-[78dvh] items-center justify-center overflow-auto bg-canvas p-3 sm:p-4">
          {item.isPdf ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                <FileText className="size-7" aria-hidden />
              </span>
              <p className="text-sm font-semibold text-ink">Dokumen PDF</p>
              <p className="max-w-sm text-xs text-muted">
                Klik tombol di bawah untuk mengunduh atau membuka dokumen PDF dengan aman di tab baru.
              </p>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-xs font-semibold text-canvas transition hover:bg-ink/85"
              >
                Buka PDF
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          ) : (
            <ProductImage
              path={item.path}
              alt={item.title}
              priority
              className="h-auto max-h-[70dvh] w-auto max-w-full rounded-2xl object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}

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
        onChange={(e) => {
          setReason(e.target.value);
          if (error) setError("");
        }}
        maxLength={300}
        rows={2}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full resize-none rounded-xl border border-line bg-surface p-2.5 text-base text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none sm:text-xs"
      />
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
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
  const [platformName, setPlatformName] = useState(initial.platform_name);
  const [supportWhatsapp, setSupportWhatsapp] = useState(initial.support_whatsapp);
  const [serviceFeeStr, setServiceFeeStr] = useState(String(initial.service_fee));
  const [minimumDepositStr, setMinimumDepositStr] = useState(String(initial.minimum_deposit));
  const [lowBalanceStr, setLowBalanceStr] = useState(String(initial.low_balance_threshold));
  const [paymentWindowStr, setPaymentWindowStr] = useState(String(initial.payment_window_hours));
  const [adminBankName, setAdminBankName] = useState(initial.admin_bank_name);
  const [adminBankAccount, setAdminBankAccount] = useState(initial.admin_bank_account);
  const [adminBankAccountName, setAdminBankAccountName] = useState(initial.admin_bank_account_name);
  const [maintenanceMode, setMaintenanceMode] = useState(initial.maintenance_mode);
  const [formError, setFormError] = useState("");

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const service_fee = serviceFeeStr.trim() === "" ? Number.NaN : Number(serviceFeeStr);
    const minimum_deposit = minimumDepositStr.trim() === "" ? Number.NaN : Number(minimumDepositStr);
    const low_balance_threshold = lowBalanceStr.trim() === "" ? Number.NaN : Number(lowBalanceStr);
    const payment_window_hours = paymentWindowStr.trim() === "" ? Number.NaN : Number(paymentWindowStr);

    if (!platformName.trim()) {
      setFormError("Nama platform wajib diisi.");
      return;
    }
    if (!Number.isFinite(service_fee) || service_fee < 0) {
      setFormError("Biaya layanan tidak valid.");
      return;
    }
    if (!Number.isFinite(minimum_deposit) || minimum_deposit < 10000) {
      setFormError("Minimal top-up minimal Rp10.000.");
      return;
    }
    if (!Number.isFinite(low_balance_threshold) || low_balance_threshold < 0) {
      setFormError("Ambang saldo rendah tidak valid.");
      return;
    }
    if (!Number.isFinite(payment_window_hours) || payment_window_hours < 1 || payment_window_hours > 72) {
      setFormError("Batas bayar harus antara 1 sampai 72 jam.");
      return;
    }

    updateSettings.mutate({
      platform_name: platformName.trim(),
      support_whatsapp: supportWhatsapp.trim(),
      service_fee: Math.trunc(service_fee),
      minimum_deposit: Math.trunc(minimum_deposit),
      low_balance_threshold: Math.trunc(low_balance_threshold),
      payment_window_hours: Math.trunc(payment_window_hours),
      admin_bank_name: adminBankName.trim(),
      admin_bank_account: adminBankAccount.trim(),
      admin_bank_account_name: adminBankAccountName.trim(),
      maintenance_mode: maintenanceMode,
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="max-w-3xl space-y-6 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6 3xl:max-w-4xl"
    >
      <div className="border-b border-line pb-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <Settings className="size-5 shrink-0 text-brand" aria-hidden />
          Pengaturan Platform
        </h2>
        <p className="mt-1 text-xs text-muted">
          Mengatur rekening tujuan top-up deposit toko, tarif biaya layanan, dan mode pemeliharaan.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="platform_name" className="text-xs font-semibold text-muted">
            Nama Platform
          </Label>
          <Input
            id="platform_name"
            value={platformName}
            onChange={(e) => setPlatformName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="support_whatsapp" className="text-xs font-semibold text-muted">
            WhatsApp Dukungan
          </Label>
          <Input
            id="support_whatsapp"
            type="tel"
            inputMode="tel"
            value={supportWhatsapp}
            onChange={(e) => setSupportWhatsapp(e.target.value)}
            placeholder="6281234567890"
            className="font-mono"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-end space-y-1.5">
          <Label htmlFor="service_fee" className="text-xs font-semibold text-muted">
            Biaya Layanan (Rp)
          </Label>
          <Input
            id="service_fee"
            type="number"
            inputMode="numeric"
            min={0}
            value={serviceFeeStr}
            onChange={(e) => setServiceFeeStr(e.target.value)}
          />
        </div>
        <div className="flex flex-col justify-end space-y-1.5">
          <Label htmlFor="minimum_deposit" className="text-xs font-semibold text-muted">
            Minimal Top-up (Rp)
          </Label>
          <Input
            id="minimum_deposit"
            type="number"
            inputMode="numeric"
            min={10000}
            value={minimumDepositStr}
            onChange={(e) => setMinimumDepositStr(e.target.value)}
          />
        </div>
        <div className="flex flex-col justify-end space-y-1.5">
          <Label htmlFor="low_balance_threshold" className="text-xs font-semibold text-muted">
            Ambang Saldo Rendah
          </Label>
          <Input
            id="low_balance_threshold"
            type="number"
            inputMode="numeric"
            min={0}
            value={lowBalanceStr}
            onChange={(e) => setLowBalanceStr(e.target.value)}
          />
        </div>
        <div className="flex flex-col justify-end space-y-1.5">
          <Label htmlFor="payment_window_hours" className="text-xs font-semibold text-muted">
            Batas Bayar (Jam)
          </Label>
          <Input
            id="payment_window_hours"
            type="number"
            inputMode="numeric"
            min={1}
            max={72}
            value={paymentWindowStr}
            onChange={(e) => setPaymentWindowStr(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-line pt-5">
        <h3 className="text-sm font-bold text-ink">Rekening Bank Tujuan Top-up Deposit</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_name" className="text-xs font-semibold text-muted">
              Nama Bank
            </Label>
            <Input
              id="admin_bank_name"
              value={adminBankName}
              onChange={(e) => setAdminBankName(e.target.value)}
              placeholder="Contoh: BCA"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_account" className="text-xs font-semibold text-muted">
              Nomor Rekening
            </Label>
            <Input
              id="admin_bank_account"
              inputMode="numeric"
              value={adminBankAccount}
              onChange={(e) => setAdminBankAccount(e.target.value)}
              placeholder="1234567890"
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin_bank_account_name" className="text-xs font-semibold text-muted">
              Atas Nama
            </Label>
            <Input
              id="admin_bank_account_name"
              value={adminBankAccountName}
              onChange={(e) => setAdminBankAccountName(e.target.value)}
              placeholder="PT PinjeS Nusantara"
            />
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-line bg-canvas p-3.5 xs:items-center xs:p-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldAlert className="size-4 shrink-0 text-warning" aria-hidden />
            <span>Mode Pemeliharaan (Maintenance Mode)</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Jika aktif, semua mutasi non-admin (booking, upload, daftar) diblokir sementara dengan status 503.
          </p>
        </div>
        <input
          type="checkbox"
          checked={maintenanceMode}
          onChange={(e) => setMaintenanceMode(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-brand xs:mt-0"
        />
      </label>

      {formError && (
        <p role="alert" className="text-sm font-medium text-danger">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" variant="signal" disabled={updateSettings.isPending} className="w-full sm:w-auto">
        {updateSettings.isPending ? "Menyimpan..." : "Simpan Pengaturan Platform"}
      </Button>
    </form>
  );
}

const STORE_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Aktif", cls: "bg-brand-soft text-brand" },
  PENDING_REVIEW: { label: "Menunggu", cls: "bg-warning/20 text-ink ring-1 ring-inset ring-warning/35" },
  DRAFT: { label: "Draf", cls: "bg-line text-muted" },
  REJECTED: { label: "Ditolak", cls: "bg-danger/12 text-danger" },
  SUSPENDED: { label: "Dinonaktifkan", cls: "bg-danger/12 text-danger" },
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<"stores" | "deposits" | "managed" | "reviews" | "settings">("stores");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewItem | null>(null);

  const { data: overviewData, isLoading: overviewLoading } = useAdminOverview();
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
      "shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition duration-200 xs:px-4 sm:text-sm",
      active ? "bg-ink text-canvas shadow-xs" : "text-muted hover:bg-ink/5 hover:text-ink",
    );

  const ov = overviewData?.overview;

  return (
    <div className="max-w-6xl space-y-6 xs:space-y-8 3xl:max-w-none">
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:pb-6">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink xs:text-3xl md:text-4xl">
            Admin PinjeS
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pusat kendali verifikasi toko, deposit, moderasi ulasan, dan pengaturan platform.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="outline" className="w-full rounded-full text-xs font-semibold xs:w-auto">
            <Link href="/" target="_blank" rel="noopener noreferrer">
              Lihat website utama
            </Link>
          </Button>
        </div>
      </div>

      {/* Ringkasan KPI Platform */}
      {overviewLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-3xl border border-line bg-surface p-4 last:col-span-2 lg:last:col-span-1"
            >
              <div className="size-4 rounded bg-line" />
              <div className="mt-3 h-3 w-20 rounded bg-line" />
              <div className="mt-2 h-6 w-24 rounded bg-line" />
            </div>
          ))}
        </div>
      ) : ov ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { icon: Users, label: "Total Pengguna", val: ov.usersCount },
            { icon: Store, label: "Toko Aktif", val: ov.activeStoresCount },
            { icon: Boxes, label: "Barang Aktif", val: ov.activeProductsCount },
            {
              icon: ClipboardList,
              label: "Pesanan Aktif / Selesai",
              val: `${ov.activeBookingsCount} / ${ov.completedBookingsCount}`,
            },
            { icon: Wallet, label: "Total Deposit Toko", val: formatRupiah(ov.totalDepositBalance) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="min-w-0 rounded-3xl border border-line bg-surface p-3.5 shadow-xs last:col-span-2 xs:p-4 lg:last:col-span-1"
            >
              <stat.icon className="size-4 text-brand" aria-hidden />
              <p className="mt-2 text-xs text-muted">{stat.label}</p>
              <p className="mt-1 wrap-break-word font-display text-lg font-bold tracking-tight text-ink tabular-nums xs:text-xl lg:text-lg xl:text-xl">
                {stat.val}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Menu Admin"
        className="hide-scrollbar flex w-full max-w-full gap-1.5 overflow-x-auto rounded-full bg-surface p-1.5 ring-1 ring-line lg:w-fit"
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
            <div className="rounded-3xl border border-dashed border-line p-10 text-center text-sm text-muted xs:rounded-[1.75rem] xs:p-12">
              <p className="font-bold text-ink">Tidak ada toko yang menunggu tinjauan</p>
              <p className="mt-1 text-xs text-muted">Pengajuan toko baru akan muncul di sini.</p>
            </div>
          ) : (
            stores.map((s) => {
              const approvingThis = approveStore.isPending && approveStore.variables === s.id;
              return (
                <article
                  key={s.id}
                  className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                    <h2 className="wrap-break-word font-display text-lg font-bold tracking-tight text-ink xs:text-xl">
                      {s.name}
                    </h2>
                    <p className="shrink-0 text-xs text-muted">
                      Diajukan {s.submittedAt ? `${formatDateTime(s.submittedAt)} WIB` : "-"}
                    </p>
                  </div>

                  <dl className="grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-muted">Pemilik</dt>
                      <dd className="wrap-break-word font-semibold text-ink">
                        {s.owner.name}{" "}
                        <span className="break-all font-normal text-muted">({s.owner.email})</span>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">WhatsApp</dt>
                      <dd className="break-all font-mono text-ink">{s.whatsapp || "-"}</dd>
                    </div>
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="text-muted">Alamat</dt>
                      <dd className="wrap-break-word text-ink">{[s.address, s.city].filter(Boolean).join(", ") || "-"}</dd>
                    </div>
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="text-muted">Deskripsi</dt>
                      <dd className="whitespace-pre-wrap wrap-break-word text-ink">{s.description || "-"}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Rekening</dt>
                      <dd className="wrap-break-word text-ink">
                        {s.bankAccountNumber
                          ? `${s.bankName ?? ""} ${s.bankAccountNumber} a.n. ${s.bankAccountName ?? ""}`
                          : "-"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">QRIS</dt>
                      <dd>
                        {s.qrisImagePath ? (
                          <button
                            type="button"
                            onClick={() => setPreview({ path: s.qrisImagePath!, title: `QRIS — ${s.name}` })}
                            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
                          >
                            <ImageIcon className="size-3.5" aria-hidden />
                            Lihat QRIS
                          </button>
                        ) : (
                          "-"
                        )}
                      </dd>
                    </div>
                  </dl>

                  {s.documents && s.documents.length > 0 && (
                    <div className="space-y-2 border-t border-line pt-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                        <FileCheck2 className="size-4 shrink-0 text-brand" aria-hidden />
                        Dokumen verifikasi toko ({s.documents.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {s.documents.map((doc) => {
                          const isPdf =
                            doc.mimeType === "application/pdf" || doc.filePath.toLowerCase().endsWith(".pdf");
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() =>
                                setPreview({
                                  path: doc.filePath,
                                  title: `${DOC_TYPE_LABEL[doc.type]} — ${s.name}`,
                                  isPdf,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
                            >
                              {isPdf ? (
                                <FileText className="size-3.5 shrink-0 text-brand" aria-hidden />
                              ) : (
                                <ImageIcon className="size-3.5 shrink-0 text-brand" aria-hidden />
                              )}
                              {DOC_TYPE_LABEL[doc.type]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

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
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="signal"
                          disabled={busy}
                          onClick={() => approveStore.mutate(s.id)}
                          className="rounded-full font-bold text-ink"
                        >
                          {approvingThis ? "Menyetujui..." : "Setujui toko"}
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
              );
            })
          )}
        </section>
      )}

      {/* Tab 2: Deposit Menunggu */}
      {tab === "deposits" && (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm xs:rounded-[1.75rem]">
          <div className="flex flex-col gap-1 border-b border-line bg-canvas/60 p-4 xs:p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-bold text-ink">
                Deposit menunggu verifikasi ({deposits?.length ?? 0})
              </h2>
              <p className="text-xs text-muted">
                Saldo ini dipotong biaya layanan setiap toko mengonfirmasi pesanan.
              </p>
            </div>
            {deposits && deposits.length > 0 && (
              <span className="shrink-0 text-[0.6875rem] text-muted lg:hidden">Geser tabel ke samping →</span>
            )}
          </div>

          {depositsLoading ? (
            <div className="p-10 text-center text-sm text-muted xs:p-12">Memuat permohonan deposit...</div>
          ) : !deposits || deposits.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted xs:p-12">
              <p className="font-bold text-ink">Tidak ada deposit yang menunggu</p>
              <p className="mt-1 text-xs text-muted">Permohonan top-up dari toko akan muncul di sini.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-3xl text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas/40 text-left text-muted">
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Waktu (WIB)</th>
                    <th className="px-3 py-3 font-semibold sm:p-4">Toko</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Jumlah</th>
                    <th className="px-3 py-3 font-semibold sm:p-4">Pengirim</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Bukti transfer</th>
                    <th className="px-3 py-3 font-semibold sm:p-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {deposits.map((d) => {
                    const sender =
                      [d.senderName, d.senderBank ? `(${d.senderBank})` : null].filter(Boolean).join(" ") || "-";
                    const isPdf = d.proofPath.toLowerCase().endsWith(".pdf");
                    const approvingThis = approveDeposit.isPending && approveDeposit.variables === d.id;
                    return (
                      <tr key={d.id} className="align-top transition hover:bg-canvas/50">
                        <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">{formatDateTime(d.createdAt)}</td>
                        <td className="px-3 py-3 font-bold text-ink sm:p-4">{d.store.name}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-sm font-bold text-ink tabular-nums sm:p-4">
                          {formatRupiah(d.amount)}
                        </td>
                        <td className="px-3 py-3 text-muted sm:p-4">{sender}</td>
                        <td className="whitespace-nowrap px-3 py-3 sm:p-4">
                          <button
                            type="button"
                            onClick={() =>
                              setPreview({
                                path: d.proofPath,
                                title: `Bukti Top-up — ${d.store.name} (${formatRupiah(d.amount)})`,
                                isPdf,
                              })
                            }
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                          >
                            {isPdf ? (
                              <FileText className="size-3.5" aria-hidden />
                            ) : (
                              <ImageIcon className="size-3.5" aria-hidden />
                            )}
                            Lihat bukti
                          </button>
                        </td>
                        <td className="min-w-60 px-3 py-3 sm:p-4">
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
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="signal"
                                disabled={busy}
                                onClick={() => approveDeposit.mutate(d.id)}
                                className="rounded-full text-xs font-bold text-ink"
                              >
                                {approvingThis ? "Menyetujui..." : "Setujui"}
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
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm xs:rounded-[1.75rem]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 p-4 xs:p-5">
            <h2 className="font-display text-base font-bold text-ink">Daftar Toko Terdaftar</h2>
            {overviewData && overviewData.stores.length > 0 && (
              <span className="text-[0.6875rem] text-muted lg:hidden">Geser tabel ke samping →</span>
            )}
          </div>
          {!overviewData ? (
            <div className="p-10 text-center text-sm text-muted xs:p-12">Memuat daftar toko...</div>
          ) : overviewData.stores.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted xs:p-12">Belum ada toko yang terdaftar.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-3xl text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas/40 text-left text-muted">
                    <th className="px-3 py-3 font-semibold sm:p-4">Toko</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Kota</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Status</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Deposit</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold sm:p-4">Barang / Pesanan</th>
                    <th className="px-3 py-3 font-semibold sm:p-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overviewData.stores.map((st) => {
                    const badge = STORE_STATUS_BADGE[st.status] ?? { label: st.status, cls: "bg-line text-muted" };
                    return (
                      <tr key={st.id} className="align-top transition hover:bg-canvas/50">
                        <td className="px-3 py-3 sm:p-4">
                          <Link
                            href={`/toko/${st.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-ink hover:underline"
                          >
                            {st.name}
                          </Link>
                          <p className="mt-0.5 wrap-break-word text-muted">
                            {st.owner.name} <span className="break-all">({st.owner.email})</span>
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">{st.city || "-"}</td>
                        <td className="space-y-1 px-3 py-3 sm:p-4">
                          <span
                            className={cn(
                              "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
                              badge.cls,
                            )}
                          >
                            {badge.label}
                          </span>
                          {(st.status === "REJECTED" || st.status === "SUSPENDED") && st.rejectionReason && (
                            <p className="max-w-52 wrap-break-word text-[0.6875rem] leading-snug text-danger">
                              Alasan: {st.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono font-bold text-ink tabular-nums sm:p-4">
                          {formatRupiah(st.depositBalance)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">
                          {st._count.products} barang · {st._count.bookings} pesanan
                        </td>
                        <td className="min-w-52 px-3 py-3 sm:p-4">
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
            <div className="p-10 text-center text-sm text-muted xs:p-12">Memuat ulasan...</div>
          ) : !reviews || reviews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line p-10 text-center text-sm text-muted xs:rounded-[1.75rem] xs:p-12">
              Belum ada ulasan dari penyewa.
            </div>
          ) : (
            reviews.map((rev) => {
              const togglingThis = toggleReview.isPending && toggleReview.variables?.reviewId === rev.id;
              return (
                <article
                  key={rev.id}
                  className={cn(
                    "flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-4 shadow-xs xs:rounded-[1.75rem] xs:p-5 sm:flex-row sm:items-center",
                    rev.isHidden && "opacity-60",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="inline-flex shrink-0 items-center gap-1 font-bold text-ink">
                        <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                        {rev.rating}/5
                      </span>
                      <span className="text-muted">·</span>
                      <Link
                        href={`/p/${rev.product.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="wrap-break-word font-semibold text-brand hover:underline"
                      >
                        {rev.product.name}
                      </Link>
                      <span className="text-muted">({rev.store.name})</span>
                      {rev.isHidden && (
                        <span className="rounded-full bg-danger/12 px-2 py-0.5 text-[0.6875rem] font-semibold text-danger">
                          Disembunyikan
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap wrap-break-word text-sm text-ink">{rev.comment}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="wrap-break-word">
                        Oleh {rev.customer.name} <span className="break-all">({rev.customer.email})</span> ·{" "}
                        {formatDateTime(rev.createdAt)} WIB
                      </span>
                      {rev.photoPath && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreview({
                              path: rev.photoPath!,
                              title: `Foto Ulasan — ${rev.product.name}`,
                            })
                          }
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand hover:underline"
                        >
                          <ImageIcon className="size-3.5" aria-hidden />
                          Lihat foto ulasan
                        </button>
                      )}
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={toggleReview.isPending}
                    onClick={() => toggleReview.mutate({ reviewId: rev.id, hidden: !rev.isHidden })}
                    className="w-full shrink-0 rounded-full text-xs sm:w-auto"
                  >
                    {togglingThis ? (
                      "Memproses..."
                    ) : rev.isHidden ? (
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
              );
            })
          )}
        </section>
      )}

      {/* Tab 5: Pengaturan Platform */}
      {tab === "settings" &&
        (settingsLoading || !settings ? (
          <div className="p-10 text-center text-sm text-muted xs:p-12">Memuat pengaturan platform...</div>
        ) : (
          <SettingsEditor initial={settings} />
        ))}

      <FilePreviewModal item={preview} onClose={() => setPreview(null)} />
    </div>
  );
}