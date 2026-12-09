import "server-only";
import { db } from "@/server/db";
import { NotFoundError } from "@/server/errors";

export async function isProductFavorited(userId: string, productId: string): Promise<boolean> {
  const fav = await db.favorite.findUnique({
    where: {
      userId_productId: { userId, productId },
    },
  });
  return Boolean(fav);
}

export async function toggleProductFavorite(
  userId: string,
  productId: string,
): Promise<{ favorited: boolean }> {
  const existing = await db.favorite.findUnique({
    where: {
      userId_productId: { userId, productId },
    },
  });

  if (existing) {
    await db.favorite.delete({
      where: {
        userId_productId: { userId, productId },
      },
    });
    return { favorited: false };
  }

  const product = await db.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true, deletedAt: true, store: { select: { status: true, deletedAt: true } } },
  });
  if (!product || product.deletedAt || product.status !== "ACTIVE" || product.store.deletedAt || product.store.status !== "ACTIVE") {
    throw new NotFoundError("Barang tidak ditemukan.");
  }

  try {
    await db.favorite.create({
      data: { userId, productId },
    });
  } catch (err) {
    // Abaikan duplicate P2002 akibat klik ganda bersamaan
    if (typeof err === "object" && err && "code" in err && (err as { code?: string }).code === "P2002") {
      return { favorited: true };
    }
    throw err;
  }
  return { favorited: true };
}

export async function getUserFavorites(userId: string) {
  const rows = await db.favorite.findMany({
    where: {
      userId,
      product: {
        status: "ACTIVE",
        deletedAt: null,
        store: { status: "ACTIVE", deletedAt: null },
      },
    },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        include: {
          store: { select: { name: true, city: true } },
          category: { select: { name: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.product.id,
    name: r.product.name,
    slug: r.product.slug,
    pricePerDay: r.product.pricePerDay,
    photos: r.product.images.map((i) => i.path),
    ratingAvg: r.product.ratingAvg,
    ratingCount: r.product.ratingCount,
    rentalCount: r.product.rentalCount,
    store: r.product.store,
    category: r.product.category,
  }));
}
