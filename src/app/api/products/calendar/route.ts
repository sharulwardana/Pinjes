import { route, ok } from "@/server/api";
import { RATE_LIMITS } from "@/server/rate-limit";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { getProductCalendar } from "@/server/services/availability";
import { isDateKey, rentalDays } from "@/lib/dates";

const MAX_RANGE_DAYS = 400;

export const GET = route({ rateLimit: RATE_LIMITS.get }, async ({ req }) => {
    const sp = req.nextUrl.searchParams;
    const productId = sp.get("productId");
    const from = sp.get("from");
    const to = sp.get("to");

    if (!productId || !from || !to || !isDateKey(from) || !isDateKey(to) || from > to) {
        throw new AppError("Parameter kalender tidak valid.", 400);
    }
    // Hitung dengan aritmetika, jangan membuat daftar tanggalnya dulu
    // (rentang 0001..9999 akan menjadi jutaan iterasi).
    if (rentalDays(from, to) > MAX_RANGE_DAYS) {
        throw new AppError("Rentang tanggal terlalu panjang.", 400);
    }

    // Kalender hanya untuk barang yang bisa dipesan publik.
    const product = await db.product.findUnique({
        where: { id: productId },
        select: { status: true, deletedAt: true, store: { select: { status: true, deletedAt: true } } },
    });
    if (!product || product.deletedAt || product.status !== "ACTIVE" || product.store.deletedAt || product.store.status !== "ACTIVE") {
        throw new AppError("Barang tidak ditemukan.", 404);
    }

    const calendar = await getProductCalendar(productId, from, to);
    if (!calendar) throw new AppError("Barang tidak ditemukan.", 404);

    return ok(calendar);
});