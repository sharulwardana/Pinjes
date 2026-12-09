import "server-only";
import { db, TX_OPTIONS } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { notifyAdmins } from "../notifications";
import type { RequestMeta, SessionUser } from "./auth";

/** Yang harus lengkap sebelum toko boleh diajukan untuk ditinjau. */
export async function submitStoreForReview(user: SessionUser, meta: RequestMeta = {}) {
  if (user.role !== "STORE_OWNER" || !user.storeId) {
    throw new AppError("Fitur ini khusus pemilik toko.", 403);
  }
  const storeId = user.storeId;

  return await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({ where: { id: storeId } });
    if (!store || store.deletedAt) throw new AppError("Toko tidak ditemukan.", 404);

    if (store.status !== "DRAFT" && store.status !== "REJECTED") {
      throw new AppError(
        store.status === "PENDING_REVIEW"
          ? "Tokomu sudah diajukan dan sedang ditinjau."
          : "Status tokomu tidak memungkinkan pengajuan.",
        409,
      );
    }

    const missing: string[] = [];
    if (!store.address.trim()) missing.push("alamat lengkap");
    if (!store.city.trim()) missing.push("kota");
    if (!store.whatsapp.trim()) missing.push("nomor WhatsApp");
    if (!store.bankAccountNumber && !store.qrisImagePath) missing.push("rekening bank atau QRIS");
    if (missing.length > 0) {
      throw new AppError(`Lengkapi dulu di Pengaturan Toko: ${missing.join(", ")}.`, 400);
    }

    // Syarat status lama mencegah dua klik bersamaan.
    const claimed = await tx.store.updateMany({
      where: { id: storeId, status: store.status },
      data: { status: "PENDING_REVIEW", submittedAt: new Date(), rejectionReason: null },
    });
    if (claimed.count === 0) throw new AppError("Status tokomu baru saja berubah. Muat ulang halaman.", 409);

    await audit(
      {
        actorId: user.id,
        action: "STORE_SUBMITTED",
        entityType: "Store",
        entityId: storeId,
        metadata: { from: store.status },
        ipAddress: meta.ip,
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "STORE_SUBMITTED",
        title: "Toko baru menunggu tinjauan",
        body: `${store.name} mengajukan pembukaan toko.`,
        href: "/admin",
      },
      tx,
    );

    return true;
  }, TX_OPTIONS);
}

export async function getPendingStores() {
  return await db.store.findMany({
    where: { status: "PENDING_REVIEW", deletedAt: null },
    orderBy: { submittedAt: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
      phone: true,
      whatsapp: true,
      description: true,
      bankName: true,
      bankAccountName: true,
      bankAccountNumber: true,
      qrisImagePath: true,
      submittedAt: true,
      owner: { select: { name: true, email: true } },
      documents: {
        orderBy: { createdAt: "desc" },
        select: { id: true, type: true, filePath: true, mimeType: true, createdAt: true },
      },
    },
  });
}

export async function approveStore(adminId: string, storeId: string, meta: RequestMeta = {}) {
  return await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({ where: { id: storeId }, select: { id: true, name: true, ownerId: true } });
    if (!store) throw new AppError("Toko tidak ditemukan.", 404);

    const claimed = await tx.store.updateMany({
      where: { id: storeId, status: "PENDING_REVIEW" },
      data: { status: "ACTIVE", verifiedAt: new Date(), rejectionReason: null },
    });
    if (claimed.count === 0) throw new AppError("Toko ini sudah diproses.", 409);

    await audit(
      {
        actorId: adminId,
        action: "STORE_APPROVED",
        entityType: "Store",
        entityId: storeId,
        ipAddress: meta.ip,
      },
      tx,
    );
    await tx.notification.create({
      data: {
        userId: store.ownerId,
        type: "STORE_APPROVED",
        title: "Tokomu disetujui",
        body: "Tokomu sekarang aktif. Tambahkan barang dan pastikan saldo deposit cukup agar bisa menerima pesanan.",
        href: "/dashboard/store",
      },
    });
    return true;
  }, TX_OPTIONS);
}

export async function rejectStore(adminId: string, storeId: string, reason: string, meta: RequestMeta = {}) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new AppError("Tulis alasan penolakan.", 400);

  return await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({ where: { id: storeId }, select: { id: true, ownerId: true } });
    if (!store) throw new AppError("Toko tidak ditemukan.", 404);

    const claimed = await tx.store.updateMany({
      where: { id: storeId, status: "PENDING_REVIEW" },
      data: { status: "REJECTED", rejectionReason: cleanReason },
    });
    if (claimed.count === 0) throw new AppError("Toko ini sudah diproses.", 409);

    await audit(
      {
        actorId: adminId,
        action: "STORE_REJECTED",
        entityType: "Store",
        entityId: storeId,
        metadata: { reason: cleanReason },
        ipAddress: meta.ip,
      },
      tx,
    );
    await tx.notification.create({
      data: {
        userId: store.ownerId,
        type: "STORE_REJECTED",
        title: "Pengajuan tokomu ditolak",
        body: `Alasan: ${cleanReason}. Perbaiki lalu ajukan lagi.`,
        href: "/dashboard/store",
      },
    });
    return true;
  }, TX_OPTIONS);
}

export async function suspendStore(adminId: string, storeId: string, reason: string, meta: RequestMeta = {}) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new AppError("Tulis alasan penangguhan.", 400);

  return await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({
      where: { id: storeId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!store) throw new AppError("Toko tidak ditemukan.", 404);

    const claimed = await tx.store.updateMany({
      where: { id: storeId, status: "ACTIVE" },
      data: { status: "SUSPENDED", rejectionReason: cleanReason },
    });
    if (claimed.count === 0) throw new AppError("Hanya toko aktif yang bisa dinonaktifkan.", 409);

    await audit(
      {
        actorId: adminId,
        action: "STORE_SUSPENDED",
        entityType: "Store",
        entityId: storeId,
        metadata: { reason: cleanReason },
        ipAddress: meta.ip,
      },
      tx,
    );
    await tx.notification.create({
      data: {
        userId: store.ownerId,
        type: "STORE_SUSPENDED",
        title: "Tokomu dinonaktifkan sementara",
        body: `Alasan: ${cleanReason}. Hubungi admin PinjeS untuk klarifikasi.`,
        href: "/dashboard/store",
      },
    });
    return true;
  }, TX_OPTIONS);
}

export async function reactivateStore(adminId: string, storeId: string, meta: RequestMeta = {}) {
  return await db.$transaction(async (tx) => {
    const store = await tx.store.findUnique({
      where: { id: storeId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!store) throw new AppError("Toko tidak ditemukan.", 404);

    const claimed = await tx.store.updateMany({
      where: { id: storeId, status: "SUSPENDED" },
      data: { status: "ACTIVE", rejectionReason: null },
    });
    if (claimed.count === 0) throw new AppError("Hanya toko nonaktif yang bisa diaktifkan kembali.", 409);

    await audit(
      {
        actorId: adminId,
        action: "STORE_REACTIVATED",
        entityType: "Store",
        entityId: storeId,
        ipAddress: meta.ip,
      },
      tx,
    );
    await tx.notification.create({
      data: {
        userId: store.ownerId,
        type: "STORE_REACTIVATED",
        title: "Tokomu aktif kembali",
        body: "Tokomu sudah diaktifkan kembali oleh admin.",
        href: "/dashboard/store",
      },
    });
    return true;
  }, TX_OPTIONS);
}
