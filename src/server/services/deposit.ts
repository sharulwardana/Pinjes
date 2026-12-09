import "server-only";
import { createHash } from "node:crypto";
import { db, TX_OPTIONS } from "../db";
import { audit } from "../audit";
import { CreateDepositInput } from "@/features/deposit/schemas";
import { AppError } from "../errors";
import { todayKey } from "@/lib/dates";
import type { RequestMeta, SessionUser } from "./auth";
import { notifyAdmins } from "../notifications";
import { readUpload } from "../uploads";
import { getSettings } from "../settings";

const PROOF_FOLDER = "deposit-proof";

export async function createDepositRequest(user: SessionUser, input: CreateDepositInput, meta: RequestMeta = {}) {
  if (user.role !== "STORE_OWNER" || !user.storeId) {
    throw new AppError("Akses ditolak.", 403);
  }
  const storeId = user.storeId;

  if (input.transferDate > todayKey()) {
    throw new AppError("Tanggal transfer tidak boleh di masa depan.", 400, "VALIDATION", {
      transferDate: ["Tanggal transfer tidak boleh di masa depan."],
    });
  }

  const [store, settings] = await Promise.all([
    db.store.findUnique({ where: { id: storeId }, select: { status: true, deletedAt: true } }),
    getSettings(),
  ]);
  if (!store || store.deletedAt) throw new AppError("Toko tidak ditemukan.", 404);
  if (store.status === "SUSPENDED") {
    throw new AppError("Toko sedang dinonaktifkan dan tidak bisa mengajukan top-up.", 403);
  }
  if (!settings.admin_bank_account.trim()) {
    throw new AppError("Rekening tujuan top-up belum diatur oleh admin.", 400);
  }
  const minimum = settings.minimum_deposit;
  if (Number.isFinite(minimum) && minimum > 0 && input.amount < minimum) {
    throw new AppError(
      `Minimal top-up Rp ${minimum.toLocaleString("id-ID")}.`,
      400,
    );
  }

  const relativePath = input.proofFileId.replace(/\\/g, "/");
  if (
    relativePath.includes("..") ||
    relativePath.startsWith("/") ||
    !relativePath.startsWith(`${PROOF_FOLDER}/`)
  ) {
    throw new AppError("File bukti transfer tidak valid.", 400);
  }

  const file = await readUpload(relativePath);
  if (!file) {
    throw new AppError("File bukti transfer tidak ditemukan di server.", 400);
  }

  const sha256 = createHash("sha256").update(file.buf).digest("hex");

  return await db.$transaction(async (tx) => {
    const duplicate = await tx.deposit.findFirst({
      where: { OR: [{ proofSha256: sha256 }, { proofPath: relativePath }] },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError("Bukti transfer ini sudah pernah diajukan.", 409);
    }

    const deposit = await tx.deposit.create({
      data: {
        storeId,
        amount: input.amount,
        senderBank: input.senderBank,
        senderName: input.senderName,
        transferDate: new Date(`${input.transferDate}T00:00:00.000Z`),
        proofPath: relativePath,
        proofMime: file.mimeType,
        proofSha256: sha256,
        status: "PENDING",
      },
    });

    await audit(
      {
        actorId: user.id,
        action: "deposit.requested",
        entityType: "Deposit",
        entityId: deposit.id,
        metadata: { storeId, amount: input.amount },
        ipAddress: meta.ip,
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "DEPOSIT_REQUESTED",
        title: "Permintaan top-up deposit baru",
        body: `Top-up sebesar Rp ${input.amount.toLocaleString("id-ID")} menunggu verifikasi.`,
        href: "/admin",
      },
      tx,
    );

    return deposit;
  }, TX_OPTIONS);
}

export async function getStoreDeposits(storeId: string) {
  return await db.deposit.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
  });
}
