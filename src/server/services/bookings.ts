import "server-only";
import { db, TX_OPTIONS } from "../db";
import { audit } from "../audit";
import { assertRole, canStoreAcceptBookings } from "../policies";
import type { RequestMeta, SessionUser } from "./auth";
import { isDateKey, parseDateKey, todayKey } from "@/lib/dates";
import { AppError } from "../errors";
import { getSettings } from "../settings";
import { assertRangeAvailable } from "./availability";
import { customAlphabet } from "nanoid";
import { EXPIRING_STATUSES } from "@/features/booking/status";
import { notify, sendWhatsApp } from "../notifications";

const nanoid = customAlphabet("1234567890ABCDEF", 8);

const DAY_MS = 24 * 60 * 60 * 1000;

export async function createBooking(
  user: SessionUser,
  productId: string,
  startDateStr: string,
  endDateStr: string,
  customerNote?: string,
  quantity: number = 1,
  meta: RequestMeta = {},
) {
  assertRole(user, ["CUSTOMER", "STORE_OWNER"]);

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new AppError("Jumlah barang tidak valid.", 400);
  }
  if (!isDateKey(startDateStr) || !isDateKey(endDateStr) || startDateStr > endDateStr) {
    throw new AppError("Tanggal sewa tidak valid.", 400);
  }
  if (startDateStr < todayKey()) {
    throw new AppError("Tanggal mulai sewa tidak boleh di masa lalu.", 400);
  }

  const start = parseDateKey(startDateStr);
  const end = parseDateKey(endDateStr);
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

  const settings = await getSettings();
  const serviceFee = settings.service_fee;

  const result = await db.$transaction(async (tx) => {
    // 1. Kunci produk dan toko agar stok harian & saldo deposit tidak lolos bersamaan.
    const lockedProduct = await tx.product.updateMany({
      where: { id: productId },
      data: { lockVersion: { increment: 1 } },
    });
    if (lockedProduct.count === 0) throw new AppError("Barang tidak ditemukan.", 404);

    const productMeta = await tx.product.findUnique({
      where: { id: productId },
      select: { storeId: true },
    });
    if (!productMeta) throw new AppError("Barang tidak ditemukan.", 404);

    await tx.store.updateMany({
      where: { id: productMeta.storeId },
      data: { lockVersion: { increment: 1 } },
    });

    const product = await tx.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        storeId: true,
        pricePerDay: true,
        securityDeposit: true,
        stock: true,
        minRentalDays: true,
        maxRentalDays: true,
        status: true,
        deletedAt: true,
        store: {
          select: { ownerId: true, status: true, deletedAt: true, depositBalance: true, whatsapp: true },
        },
      },
    });

    if (!product || product.deletedAt) throw new AppError("Barang tidak ditemukan.", 404);
    if (product.status !== "ACTIVE") throw new AppError("Barang ini sedang tidak tersedia untuk disewa.", 400);
    if (product.store.status !== "ACTIVE" || product.store.deletedAt) {
      throw new AppError("Toko ini sedang tidak menerima pesanan.", 400);
    }
    if (product.store.ownerId === user.id) {
      throw new AppError("Kamu tidak bisa menyewa barang dari tokomu sendiri.", 400);
    }
    if (days < product.minRentalDays) {
      throw new AppError(`Minimal sewa ${product.minRentalDays} hari.`, 400);
    }
    if (days > product.maxRentalDays) {
      throw new AppError(`Maksimal sewa ${product.maxRentalDays} hari.`, 400);
    }
    if (!canStoreAcceptBookings(product.store.depositBalance, serviceFee)) {
      throw new AppError("Toko ini belum bisa menerima pesanan saat ini.", 400);
    }

    // 2. Ketersediaan (stok per hari, blokir manual, booking kedaluwarsa diabaikan).
    await assertRangeAvailable(tx, product, startDateStr, endDateStr, quantity);

    // 3. Harga
    const lineTotal = product.pricePerDay * days * quantity;
    const total = lineTotal + product.securityDeposit * quantity;
    const code = `PJ-${nanoid()}`;

    const nowMs = Date.now();
    const windowDueMs = nowMs + settings.payment_window_hours * 60 * 60 * 1000;
    // Batas waktu bayar tidak boleh melebihi akhir hari selesai sewa (23:59:59 WIB = 16:59:59 UTC).
    const rentalEndMs = end.getTime() + 17 * 60 * 60 * 1000 - 1;
    const dueMs = Math.max(nowMs + 5 * 60 * 1000, Math.min(windowDueMs, rentalEndMs));

    // 4. Simpan booking dan data pembayarannya
    const booking = await tx.booking.create({
      data: {
        code,
        customerId: user.id,
        storeId: product.storeId,
        status: "PENDING_PAYMENT",
        startDate: start,
        endDate: end,
        days,
        subtotal: lineTotal,
        platformFee: serviceFee, // dipotong dari deposit toko, bukan dari pelanggan
        total,
        customerNote: customerNote?.trim() || null,
        paymentDueAt: new Date(dueMs),
        items: {
          create: {
            productId: product.id,
            productName: product.name,
            pricePerDay: product.pricePerDay,
            securityDeposit: product.securityDeposit,
            quantity,
            days,
            lineTotal,
          },
        },
      },
    });

    await tx.payment.create({
      data: { bookingId: booking.id, amount: total, status: "PENDING" },
    });

    await audit(
      {
        actorId: user.id,
        action: "BOOKING_CREATED",
        entityType: "Booking",
        entityId: booking.id,
        metadata: { code, days, quantity, total, platformFee: serviceFee },
        ipAddress: meta.ip,
      },
      tx,
    );

    await notify(
      product.store.ownerId,
      {
        type: "BOOKING_CREATED",
        title: `Pesanan baru #${booking.code}`,
        body: `${user.name} memesan ${product.name}${quantity > 1 ? ` (${quantity} unit)` : ""} selama ${days} hari.`,
        href: `/dashboard/store/orders/${booking.code}`,
      },
      tx,
    );

    return { booking, productName: product.name, storeWhatsapp: product.store.whatsapp };
  }, TX_OPTIONS);

  // Efek samping eksternal selalu dijalankan SETELAH transaksi commit.
  if (result.storeWhatsapp) {
    sendWhatsApp(
      result.storeWhatsapp,
      `Halo! Ada pesanan sewa baru #${result.booking.code} untuk "${result.productName}" (${days} hari, total Rp ${result.booking.total.toLocaleString("id-ID")}). Silakan periksa dashboard toko kamu di PinjeS.`,
    ).catch(() => {});
  }

  return result.booking;
}

/**
 * Mengubah booking yang melewati batas bayar menjadi CANCELLED, supaya daftar
 * pesanan tidak menampilkan "Menunggu pembayaran" untuk pesanan yang sudah mati.
 * Aman dijalankan berulang dan bersamaan: update bersyarat status + batas waktu.
 */
export async function expireOverdueBookings(now: Date = new Date()): Promise<number> {
  const overdue = await db.booking.findMany({
    where: { status: { in: EXPIRING_STATUSES }, paymentDueAt: { lt: now } },
    select: { id: true, code: true, customerId: true },
    take: 200,
  });

  let expired = 0;
  for (const b of overdue) {
    await db.$transaction(async (tx) => {
      const res = await tx.booking.updateMany({
        where: { id: b.id, status: { in: EXPIRING_STATUSES }, paymentDueAt: { lt: now } },
        data: { status: "CANCELLED", cancelledAt: now, cancelReason: "Batas waktu pembayaran habis." },
      });
      if (res.count === 0) return; // sudah berubah oleh request lain
      expired += 1;
      await audit(
        {
          action: "BOOKING_EXPIRED",
          entityType: "Booking",
          entityId: b.id,
          metadata: { code: b.code },
        },
        tx,
      );
      await notify(
        b.customerId,
        {
          type: "BOOKING_EXPIRED",
          title: "Pesanan dibatalkan",
          body: `Pesanan ${b.code} dibatalkan karena batas waktu pembayaran habis.`,
          href: `/orders/${b.code}`,
        },
        tx,
      );
    }, TX_OPTIONS);
  }
  return expired;
}

export async function cleanupExpiredSessions(now: Date = new Date()): Promise<number> {
  const res = await db.session.deleteMany({
    where: { expiresAt: { lt: now } },
  });
  return res.count;
}

export async function getCustomerBookings(user: SessionUser) {
  await expireOverdueBookings();
  return await db.booking.findMany({
    where: { customerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      store: { select: { name: true, city: true } },
      items: {
        include: {
          product: { select: { slug: true, images: { take: 1 } } },
        },
      },
      payment: true,
    },
  });
}
