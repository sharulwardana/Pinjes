import { route, readJson, ok } from "@/server/api";
import { audit } from "@/server/audit";
import { AppError } from "@/server/errors";
import { db, TX_OPTIONS } from "@/server/db";
import { createReviewSchema } from "@/features/reviews/schemas";
import { readUpload, resolveUploadPath } from "@/server/uploads";

export const POST = route({ auth: true }, async ({ req, user, meta }) => {
  const input = await readJson(req, createReviewSchema);

  let cleanPhotoPath: string | null = null;
  if (input.photoPath) {
    if (resolveUploadPath(input.photoPath)?.kind !== "review") {
      throw new AppError("Foto ulasan tidak valid.", 400);
    }
    const stored = await readUpload(input.photoPath);
    if (!stored) {
      throw new AppError("File foto ulasan tidak ditemukan di server.", 400);
    }
    cleanPhotoPath = input.photoPath;
  }

  return await db.$transaction(async (tx) => {
    // 1. Verify booking
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
      include: { items: true },
    });

    if (!booking) throw new AppError("Pesanan tidak ditemukan.", 404);
    if (booking.customerId !== user.id) throw new AppError("Akses ditolak.", 403);
    if (booking.status !== "COMPLETED") throw new AppError("Pesanan belum selesai.", 400);

    const isProductInBooking = booking.items.some((i) => i.productId === input.productId);
    if (!isProductInBooking) throw new AppError("Barang tidak ada di pesanan ini.", 400);

    // 2. Prevent duplicate reviews
    const existing = await tx.review.findUnique({
      where: { bookingId: booking.id },
    });

    if (existing) {
      throw new AppError("Kamu sudah memberikan ulasan untuk pesanan ini.", 400);
    }

    // Kunci baris produk agar agregasi rating tidak mengalami lost update.
    await tx.product.updateMany({
      where: { id: input.productId },
      data: { lockVersion: { increment: 1 } },
    });

    // 3. Create review
    const review = await tx.review.create({
      data: {
        bookingId: booking.id,
        productId: input.productId,
        storeId: booking.storeId,
        customerId: user.id,
        rating: input.rating,
        comment: input.comment,
        photoPath: cleanPhotoPath,
      },
    });

    // 4. Denormalize rating to Product (hanya hitung ulasan yang tidak disembunyikan)
    const agg = await tx.review.aggregate({
      where: { productId: input.productId, isHidden: false },
      _count: true,
      _sum: { rating: true },
    });

    const newCount = agg._count || 0;
    const newSum = agg._sum.rating || 0;
    const newAvg = newCount > 0 ? newSum / newCount : 0;

    await tx.product.update({
      where: { id: input.productId },
      data: {
        ratingCount: newCount,
        ratingTotal: newSum,
        ratingAvg: newAvg,
      },
    });

    await audit(
      {
        actorId: user.id,
        action: "review.created",
        entityType: "Review",
        entityId: review.id,
        metadata: { productId: input.productId, rating: input.rating },
        ipAddress: meta.ip,
      },
      tx,
    );

    return ok(review, "Ulasan berhasil disimpan.");
  }, TX_OPTIONS);
});
