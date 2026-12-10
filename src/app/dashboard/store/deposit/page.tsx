import { Metadata } from "next";
import { DepositForm } from "./deposit-form";
import { getCurrentUser } from "@/server/session";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";
import { formatDateTime, formatRupiah, formatSignedRupiah, formatTimestampDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Deposit Toko | PinjeS",
};

const TX_TYPE_LABEL: Record<string, string> = {
  TOP_UP: "Top-up disetujui",
  SERVICE_FEE: "Potongan biaya layanan",
  ADJUSTMENT: "Penyesuaian / pengembalian",
};

export default async function StoreDepositPage() {
  const user = await getCurrentUser();
  if (user?.role !== "STORE_OWNER" || !user.storeId) redirect("/login");

  const [store, deposits, transactions, settings] = await Promise.all([
    db.store.findUnique({
      where: { id: user.storeId },
      select: { depositBalance: true },
    }),
    db.deposit.findMany({
      where: { storeId: user.storeId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.depositTransaction.findMany({
      where: { storeId: user.storeId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    getSettings(),
  ]);

  if (!store) redirect("/login");

  const platformAccount =
    settings.admin_bank_name && settings.admin_bank_account && settings.admin_bank_account_name
      ? {
        bankName: settings.admin_bank_name,
        accountNumber: settings.admin_bank_account,
        accountName: settings.admin_bank_account_name,
      }
      : null;

  return (
    <div className="max-w-5xl space-y-6 3xl:max-w-6xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">Dompet Deposit</h1>
        <p className="mt-1 text-sm text-muted">Kelola saldo deposit untuk membayar biaya layanan PinjeS.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-4 shadow-sm xs:rounded-[1.75rem] xs:p-5 md:p-6">
          <div>
            <h2 className="text-sm font-semibold text-muted">Saldo Deposit Saat Ini</h2>
            <p className="mt-2 wrap-break-word font-display text-3xl font-bold tracking-tight text-ink tabular-nums xs:text-4xl">
              {formatRupiah(store.depositBalance)}
            </p>
          </div>
          <div className="mt-6 space-y-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            <p>
              Setiap kali kamu mengonfirmasi pembayaran penyewa, biaya layanan {formatRupiah(settings.service_fee)}{" "}
              dipotong dari saldo ini. Saldo ini bukan pendapatan sewa dan tidak bisa ditarik.
            </p>
            <p className="font-semibold text-ink">
              Minimal top-up saldo: {formatRupiah(settings.minimum_deposit)}.
            </p>
          </div>
        </div>

        <DepositForm platformAccount={platformAccount} minimumDeposit={settings.minimum_deposit} />
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm xs:rounded-[1.75rem]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-4 xs:p-5">
          <h3 className="font-display text-base font-bold text-ink">Riwayat Top-up</h3>
          {deposits.length > 0 && <span className="text-[0.6875rem] text-muted lg:hidden">Geser tabel ke samping →</span>}
        </div>
        <div>
          {deposits.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted xs:p-12">Belum ada riwayat top-up.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-xl text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/40 text-left text-xs font-semibold text-muted">
                    <th className="whitespace-nowrap px-3 py-3 sm:p-4">Tanggal</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:p-4">Jumlah</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:p-4">Status</th>
                    <th className="whitespace-nowrap px-3 py-3 sm:p-4">Bank Pengirim</th>
                    <th className="px-3 py-3 sm:p-4">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-xs">
                  {deposits.map((d) => (
                    <tr key={d.id} className="transition hover:bg-canvas/40">
                      <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">{formatTimestampDate(d.createdAt)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-sm font-bold text-ink tabular-nums sm:p-4">
                        {formatRupiah(d.amount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 sm:p-4">
                        {d.status === "PENDING" && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-yellow-50 px-2.5 py-1 text-xs font-semibold text-yellow-800 ring-1 ring-inset ring-yellow-600/20">
                            Menunggu Verifikasi
                          </span>
                        )}
                        {d.status === "APPROVED" && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800 ring-1 ring-inset ring-green-600/20">
                            Berhasil
                          </span>
                        )}
                        {d.status === "REJECTED" && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800 ring-1 ring-inset ring-red-600/20">
                            Ditolak
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">{d.senderBank || "-"}</td>
                      <td className="min-w-40 px-3 py-3 text-muted sm:p-4">
                        {d.status === "REJECTED" ? d.rejectionReason || "-" : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Mutasi Ledger Deposit */}
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm xs:rounded-[1.75rem]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-4 xs:p-5">
          <h3 className="font-display text-base font-bold text-ink">Mutasi Saldo (Ledger)</h3>
          {transactions.length > 0 && <span className="text-[0.6875rem] text-muted lg:hidden">Geser tabel ke samping →</span>}
        </div>
        {transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted xs:p-12">Belum ada mutasi saldo.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-160 text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/40 text-left text-xs font-semibold text-muted">
                  <th className="whitespace-nowrap px-3 py-3 sm:p-4">Waktu (WIB)</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:p-4">Jenis</th>
                  <th className="px-3 py-3 sm:p-4">Keterangan</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:p-4">Nominal</th>
                  <th className="whitespace-nowrap px-3 py-3 sm:p-4">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {transactions.map((t) => (
                  <tr key={t.id} className="transition hover:bg-canvas/40">
                    <td className="whitespace-nowrap px-3 py-3 text-muted sm:p-4">{formatDateTime(t.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink sm:p-4">
                      {TX_TYPE_LABEL[t.type] ?? t.type}
                    </td>
                    <td className="min-w-44 px-3 py-3 text-muted sm:p-4">{t.description}</td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-3 py-3 font-mono text-sm font-bold tabular-nums sm:p-4",
                        t.amount < 0 ? "text-danger" : "text-success",
                      )}
                    >
                      {formatSignedRupiah(t.amount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono font-semibold text-ink tabular-nums sm:p-4">
                      {formatRupiah(t.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
