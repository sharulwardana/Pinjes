import { route, readJson, ok } from "@/server/api";
import { updateProductSchema } from "@/features/products/schemas";
import { updateProduct, deleteProduct } from "@/server/services/products";
import { ownStoreId } from "@/server/policies";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";

export const GET = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ params, user }) => {
  const storeId = ownStoreId(user);
  const { id } = params;

  const product = await db.product.findUnique({
    where: { id, storeId, deletedAt: null },
    include: {
      category: { select: { slug: true, name: true } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!product) throw new AppError("Barang tidak ditemukan.", 404);

  return ok({
    ...product,
    category: product.category.slug,
    deposit: product.securityDeposit,
    photos: product.images.map((img) => img.path),
  });
});

export const PATCH = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, params, user, meta }) => {
  const storeId = ownStoreId(user);
  const { id } = params;

  const input = await readJson(req, updateProductSchema);
  const updated = await updateProduct(user, storeId, id, input, meta);
  return ok(updated, "Barang berhasil diperbarui.");
});

export const DELETE = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ params, user, meta }) => {
  const storeId = ownStoreId(user);
  const { id } = params;

  await deleteProduct(user, storeId, id, meta);
  return ok({}, "Barang berhasil dinonaktifkan.");
});
