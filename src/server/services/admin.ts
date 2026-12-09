import "server-only";
import { db, TX_OPTIONS } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { serializeSetting, SETTING_KEYS, type Settings } from "../settings";
import { EXPIRING_STATUSES } from "@/features/booking/status";
import type { RequestMeta } from "./auth";

export async function getPendingDeposits() {
  return await db.deposit.findMany({
    where: { status: "PENDING" },
    include: {
      store: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function approveDeposit(adminId: string, depositId: string, meta: RequestMeta = {}) {
  return await db.$transaction(async (tx) => {
    const deposit = await tx.deposit.findUnique({
      where: { id: depositId },
      include: { store: { select: { ownerId: true } } },
    });

    if (!deposit) throw new AppError("Deposit tidak ditemukan.", 404);

    // Kunci: hanya satu permintaan yang berhasil mengubah PENDING menjadi APPROVED.
    const claimed = await tx.deposit.updateMany({
      where: { id: deposit.id, status: "PENDING" },
      data: { status: "APPROVED", reviewedById: adminId, reviewedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new AppError("Deposit ini sudah diproses.", 409);
    }

    const store = await tx.store.update({
      where: { id: deposit.storeId },
      data: { depositBalance: { increment: deposit.amount }, lockVersion: { increment: 1 } },
      select: { depositBalance: true },
    });

    await tx.depositTransaction.create({
      data: {
        storeId: deposit.storeId,
        type: "TOP_UP",
        amount: deposit.amount,
        balanceBefore: store.depositBalance - deposit.amount,
        balanceAfter: store.depositBalance,
        referenceType: "DEPOSIT",
        referenceId: deposit.id,
        description: `Top-up sebesar Rp ${deposit.amount.toLocaleString("id-ID")} via ${deposit.senderBank || "transfer"}`,
        createdById: adminId,
      },
    });

    await audit(
      {
        actorId: adminId,
        action: "APPROVE_DEPOSIT",
        entityType: "Deposit",
        entityId: deposit.id,
        metadata: { amount: deposit.amount, storeId: deposit.storeId },
        ipAddress: meta.ip,
      },
      tx,
    );

    await tx.notification.create({
      data: {
        userId: deposit.store.ownerId,
        type: "DEPOSIT_APPROVED",
        title: "Top-up deposit disetujui",
        body: `Saldo deposit sebesar Rp ${deposit.amount.toLocaleString("id-ID")} telah ditambahkan.`,
        href: "/dashboard/store/deposit",
      },
    });

    return true;
  }, TX_OPTIONS);
}

export async function rejectDeposit(adminId: string, depositId: string, reason: string, meta: RequestMeta = {}) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    throw new AppError("Tulis alasan penolakan.", 400);
  }

  return await db.$transaction(async (tx) => {
    const deposit = await tx.deposit.findUnique({
      where: { id: depositId },
      include: { store: { select: { ownerId: true } } },
    });
    if (!deposit) throw new AppError("Deposit tidak ditemukan.", 404);

    const claimed = await tx.deposit.updateMany({
      where: { id: deposit.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        reviewedById: adminId,
        reviewedAt: new Date(),
        rejectionReason: cleanReason,
      },
    });
    if (claimed.count === 0) {
      throw new AppError("Deposit ini sudah diproses.", 409);
    }

    await audit(
      {
        actorId: adminId,
        action: "REJECT_DEPOSIT",
        entityType: "Deposit",
        entityId: deposit.id,
        metadata: { reason: cleanReason, storeId: deposit.storeId },
        ipAddress: meta.ip,
      },
      tx,
    );

    await tx.notification.create({
      data: {
        userId: deposit.store.ownerId,
        type: "DEPOSIT_REJECTED",
        title: "Top-up deposit ditolak",
        body: `Alasan: ${cleanReason}`,
        href: "/dashboard/store/deposit",
      },
    });

    return true;
  }, TX_OPTIONS);
}

export async function getAdminOverview() {
  const now = new Date();
  const [usersCount, activeStoresCount, activeProductsCount, activeBookingsCount, completedBookingsCount, depositAgg] =
    await Promise.all([
      db.user.count({ where: { deletedAt: null } }),
      db.store.count({ where: { status: "ACTIVE", deletedAt: null } }),
      db.product.count({ where: { status: "ACTIVE", deletedAt: null } }),
      db.booking.count({
        where: {
          status: { in: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "PAYMENT_CONFIRMED", "READY_FOR_PICKUP", "RENTED", "RETURNED"] },
          NOT: { status: { in: EXPIRING_STATUSES }, paymentDueAt: { lt: now } },
        },
      }),
      db.booking.count({ where: { status: "COMPLETED" } }),
      db.store.aggregate({ where: { deletedAt: null }, _sum: { depositBalance: true } }),
    ]);

  return {
    usersCount,
    activeStoresCount,
    activeProductsCount,
    activeBookingsCount,
    completedBookingsCount,
    totalDepositBalance: depositAgg._sum.depositBalance ?? 0,
  };
}

export async function getManagedStores() {
  return await db.store.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      status: true,
      depositBalance: true,
      rejectionReason: true,
      createdAt: true,
      owner: { select: { name: true, email: true } },
      _count: { select: { products: { where: { deletedAt: null } }, bookings: true } },
    },
    take: 100,
  });
}

export async function getReviewsForAdmin() {
  return await db.review.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      customer: { select: { name: true, email: true } },
      product: { select: { name: true, slug: true } },
      store: { select: { name: true } },
    },
  });
}

export async function toggleReviewVisibility(
  adminId: string,
  reviewId: string,
  hidden: boolean,
  meta: RequestMeta = {},
) {
  return await db.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id: reviewId }, select: { id: true, productId: true } });
    if (!review) throw new AppError("Ulasan tidak ditemukan.", 404);

    await tx.review.update({ where: { id: reviewId }, data: { isHidden: hidden } });

    await tx.product.updateMany({
      where: { id: review.productId },
      data: { lockVersion: { increment: 1 } },
    });

    const agg = await tx.review.aggregate({
      where: { productId: review.productId, isHidden: false },
      _count: true,
      _sum: { rating: true },
    });
    const newCount = agg._count || 0;
    const newSum = agg._sum.rating || 0;
    const newAvg = newCount > 0 ? newSum / newCount : 0;

    await tx.product.update({
      where: { id: review.productId },
      data: { ratingCount: newCount, ratingTotal: newSum, ratingAvg: newAvg },
    });

    await audit(
      {
        actorId: adminId,
        action: hidden ? "review.hidden" : "review.restored",
        entityType: "Review",
        entityId: reviewId,
        ipAddress: meta.ip,
      },
      tx,
    );
    return true;
  }, TX_OPTIONS);
}

export async function updateAdminSettings(adminId: string, input: Settings, meta: RequestMeta = {}) {
  return await db.$transaction(async (tx) => {
    for (const key of SETTING_KEYS) {
      await tx.adminSetting.upsert({
        where: { key },
        update: { value: serializeSetting(input[key]), updatedById: adminId },
        create: { key, value: serializeSetting(input[key]), updatedById: adminId },
      });
    }

    await audit(
      {
        actorId: adminId,
        action: "settings.updated",
        entityType: "AdminSetting",
        metadata: {
          service_fee: input.service_fee,
          minimum_deposit: input.minimum_deposit,
          maintenance_mode: input.maintenance_mode,
        },
        ipAddress: meta.ip,
      },
      tx,
    );

    return input;
  }, TX_OPTIONS);
}
