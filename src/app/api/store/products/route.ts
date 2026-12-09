import { route, readJson, ok } from "@/server/api";
import { createProductSchema } from "@/features/products/schemas";
import { createProduct } from "@/server/services/products";
import { ownStoreId } from "@/server/policies";
import { db } from "@/server/db";

export const GET = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ user }) => {
  const storeId = ownStoreId(user);

  const items = await db.product.findMany({
    where: { storeId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });

  return ok({
    items: items.map((item) => ({
      ...item,
      photos: item.images.map((img) => img.path),
    })),
    total: items.length,
  });
});

export const POST = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, user, meta }) => {
  const storeId = ownStoreId(user);
  const input = await readJson(req, createProductSchema);
  const product = await createProduct(user, storeId, input, meta);
  return ok(product);
});
