import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { RATE_LIMITS } from "@/server/rate-limit";
import { getSettings } from "@/server/settings";
import { updateAdminSettings, toggleReviewVisibility } from "@/server/services/admin";
import { createBooking } from "@/server/services/bookings";
import { toggleProductFavorite } from "@/server/services/favorites";
import { setProductDateBlocked } from "@/server/services/products";
import { addDays, makeCategory, makeOwnerWithStore, makeProduct, makeUser, resetDb } from "@/test/helpers";
import { todayKey } from "@/lib/dates";

beforeEach(resetDb);

describe("perbaikan keamanan, booking, dan admin", () => {
  it("setiap rule RATE_LIMITS memiliki key unik agar bucket tidak bentrok", () => {
    const keys = Object.values(RATE_LIMITS).map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("createBooking mendukung quantity > 1 dan mengurangi sisa stok", async () => {
    const cat = await makeCategory();
    const { store } = await makeOwnerWithStore();
    const product = await makeProduct(store.id, cat.id, { stock: 3, pricePerDay: 50_000, securityDeposit: 20_000 });
    const c1 = await makeUser("CUSTOMER");
    const c2 = await makeUser("CUSTOMER");
    const s = addDays(todayKey(), 2);
    const e = addDays(todayKey(), 3); // 2 hari

    const booking = await createBooking(c1.session, product.id, s, e, undefined, 2);
    expect(booking.subtotal).toBe(200_000); // 2 hari * 50.000 * 2 unit
    expect(booking.total).toBe(240_000); // + 2 * 20.000 jaminan

    // Sisa stok 1: pesan 2 lagi harus ditolak, pesan 1 berhasil
    await expect(createBooking(c2.session, product.id, s, e, undefined, 2)).rejects.toThrow(/baru saja dipesan/);
    await expect(createBooking(c2.session, product.id, s, e, undefined, 1)).resolves.toBeDefined();
  });

  it("pemilik toko dapat memblokir dan membuka tanggal maintenance produk", async () => {
    const cat = await makeCategory();
    const { session: ownerSession, store } = await makeOwnerWithStore();
    const product = await makeProduct(store.id, cat.id, { stock: 2 });
    const customer = await makeUser("CUSTOMER");
    const date = addDays(todayKey(), 5);

    await setProductDateBlocked(ownerSession, store.id, product.id, date, true, "MAINTENANCE", "Servis");
    await expect(createBooking(customer.session, product.id, date, date)).rejects.toThrow(/baru saja dipesan/);

    await setProductDateBlocked(ownerSession, store.id, product.id, date, false);
    await expect(createBooking(customer.session, product.id, date, date)).resolves.toBeDefined();
  });

  it("toggleProductFavorite menolak produk yang tidak ada dengan NotFoundError", async () => {
    const customer = await makeUser("CUSTOMER");
    await expect(toggleProductFavorite(customer.row.id, "id-tidak-ada")).rejects.toThrow(/tidak ditemukan/);
  });

  it("updateAdminSettings menyimpan dan membaca ulang pengaturan platform", async () => {
    const admin = await makeUser("ADMIN");
    await updateAdminSettings(admin.row.id, {
      platform_name: "PinjeS Uji",
      service_fee: 7500,
      minimum_deposit: 100000,
      low_balance_threshold: 15000,
      payment_window_hours: 4,
      admin_bank_name: "BCA",
      admin_bank_account: "9876543210",
      admin_bank_account_name: "PT PinjeS",
      support_whatsapp: "628111222333",
      maintenance_mode: false,
    });

    const loaded = await getSettings();
    expect(loaded.platform_name).toBe("PinjeS Uji");
    expect(loaded.service_fee).toBe(7500);
    expect(loaded.admin_bank_account).toBe("9876543210");
  });

  it("toggleReviewVisibility menyembunyikan ulasan dan menghitung ulang rating produk", async () => {
    const cat = await makeCategory();
    const { store } = await makeOwnerWithStore();
    const product = await makeProduct(store.id, cat.id);
    const customer = await makeUser("CUSTOMER");
    const admin = await makeUser("ADMIN");
    const s = addDays(todayKey(), 2);

    const booking = await createBooking(customer.session, product.id, s, s);
    await db.booking.update({ where: { id: booking.id }, data: { status: "COMPLETED" } });
    const review = await db.review.create({
      data: {
        bookingId: booking.id,
        productId: product.id,
        storeId: store.id,
        customerId: customer.row.id,
        rating: 2,
        comment: "Ulasan uji untuk moderasi",
      },
    });

    await toggleReviewVisibility(admin.row.id, review.id, true);
    let updatedProduct = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(updatedProduct.ratingCount).toBe(0);
    expect(updatedProduct.ratingAvg).toBe(0);

    await toggleReviewVisibility(admin.row.id, review.id, false);
    updatedProduct = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(updatedProduct.ratingCount).toBe(1);
    expect(updatedProduct.ratingAvg).toBe(2);
  });
});
