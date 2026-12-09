import "server-only";
import { Prisma } from "@prisma/client";
import { db, TX_OPTIONS } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { assertStoreAccess, canStoreAcceptBookings } from "../policies";
import type { RequestMeta, SessionUser } from "./auth";
import type { CreateProductInput, SearchInput } from "@/features/products/schemas";
import { unavailableProductIds } from "./availability";
import { deleteUpload, readUpload, resolveUploadPath } from "../uploads";
import { getSettings } from "../settings";
import { slugify } from "@/lib/utils";
import { isDateKey, parseDateKey, todayKey } from "@/lib/dates";

const PAGE_SIZE = 24;

/** Kategori bisa dikirim sebagai id atau slug. Hasilnya selalu id yang valid. */
async function resolveCategoryId(value: string) {
  const category = await db.category.findFirst({
    where: { isActive: true, OR: [{ id: value }, { slug: value }] },
    select: { id: true },
  });
  if (!category) throw new AppError("Kategori tidak valid.", 400);
  return category.id;
}

/**
 * Foto produk harus berupa file berjenis "product", benar-benar ada di storage
 * (atau sudah terpasang di produk milik toko ini), dan tidak dipakai toko lain.
 */
async function assertProductPhotos(photos: string[], storeId: string) {
  for (const p of photos) {
    if (resolveUploadPath(p)?.kind !== "product") {
      throw new AppError("Foto produk tidak valid.", 400);
    }
  }

  const usedElsewhere = await db.productImage.findFirst({
    where: {
      path: { in: photos },
      product: { storeId: { not: storeId } },
    },
    select: { id: true },
  });
  if (usedElsewhere) {
    throw new AppError("Foto produk tidak valid.", 400);
  }

  const existingOwn = await db.productImage.findMany({
    where: { path: { in: photos }, product: { storeId } },
    select: { path: true },
  });
  const knownOwn = new Set(existingOwn.map((e) => e.path));

  for (const p of photos) {
    if (knownOwn.has(p)) continue;
    const stored = await readUpload(p);
    if (!stored) {
      throw new AppError("File foto produk tidak ditemukan di server.", 400);
    }
  }
}

export async function createProduct(
  user: SessionUser,
  storeId: string,
  input: CreateProductInput,
  meta: RequestMeta = {},
) {
  assertStoreAccess(user, storeId);

  const store = await db.store.findUnique({ where: { id: storeId } });
  if (!store || store.deletedAt) throw new AppError("Toko tidak ditemukan.", 404);

  if (input.maxRentalDays < input.minRentalDays) {
    throw new AppError("Maksimal hari sewa harus >= minimal hari sewa.", 400);
  }

  await assertProductPhotos(input.photos, storeId);
  const categoryId = await resolveCategoryId(input.category);

  const baseSlug = slugify(input.name);
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 8)}`;

  return await db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        storeId,
        name: input.name,
        slug,
        description: input.description,
        categoryId,
        pricePerDay: input.pricePerDay,
        securityDeposit: input.deposit,
        stock: input.stock,
        minRentalDays: input.minRentalDays,
        maxRentalDays: input.maxRentalDays,
        rentalTerms: input.rentalTerms ?? "",
        status: input.status,
        city: store.city,
        images: {
          create: input.photos.map((p, i) => ({ path: p, sortOrder: i })),
        },
      },
    });

    await audit(
      {
        actorId: user.id,
        action: "product.created",
        entityType: "Product",
        entityId: product.id,
        metadata: { storeId, name: input.name },
        ipAddress: meta.ip,
      },
      tx,
    );

    return product;
  }, TX_OPTIONS);
}

export async function updateProduct(
  user: SessionUser,
  storeId: string,
  productId: string,
  input: CreateProductInput,
  meta: RequestMeta = {},
) {
  assertStoreAccess(user, storeId);

  const existing = await db.product.findUnique({
    where: { id: productId, storeId, deletedAt: null },
    include: { images: { select: { path: true } }, store: { select: { city: true } } },
  });
  if (!existing) throw new AppError("Barang tidak ditemukan.", 404);

  if (input.maxRentalDays < input.minRentalDays) {
    throw new AppError("Maksimal hari sewa harus >= minimal hari sewa.", 400);
  }

  const categoryId = await resolveCategoryId(input.category);
  if (input.photos?.length) {
    await assertProductPhotos(input.photos, storeId);
  }

  const removedPhotos = input.photos?.length
    ? existing.images.map((i) => i.path).filter((p) => !input.photos.includes(p))
    : [];

  const updated = await db.$transaction(async (tx) => {
    if (input.photos?.length) {
      await tx.productImage.deleteMany({ where: { productId } });
      await tx.productImage.createMany({
        data: input.photos.map((p, i) => ({ productId, path: p, sortOrder: i })),
      });
    }

    const res = await tx.product.update({
      where: { id: productId },
      data: {
        name: input.name,
        description: input.description,
        categoryId,
        pricePerDay: input.pricePerDay,
        securityDeposit: input.deposit,
        stock: input.stock,
        minRentalDays: input.minRentalDays,
        maxRentalDays: input.maxRentalDays,
        rentalTerms: input.rentalTerms ?? "",
        status: input.status,
        city: existing.store.city,
      },
    });

    await audit(
      {
        actorId: user.id,
        action: "product.updated",
        entityType: "Product",
        entityId: productId,
        metadata: { status: input.status },
        ipAddress: meta.ip,
      },
      tx,
    );

    return res;
  }, TX_OPTIONS);

  for (const oldPath of removedPhotos) {
    const stillUsed = await db.productImage.findFirst({ where: { path: oldPath }, select: { id: true } });
    if (!stillUsed) {
      await deleteUpload(oldPath).catch(() => {});
    }
  }

  return updated;
}

export async function deleteProduct(user: SessionUser, storeId: string, productId: string, meta: RequestMeta = {}) {
  assertStoreAccess(user, storeId);
  await db.$transaction(async (tx) => {
    const existing = await tx.product.findUnique({ where: { id: productId, storeId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new AppError("Barang tidak ditemukan.", 404);

    await tx.product.update({
      where: { id: productId },
      data: { status: "INACTIVE" },
    });

    await audit(
      {
        actorId: user.id,
        action: "product.deleted",
        entityType: "Product",
        entityId: productId,
        ipAddress: meta.ip,
      },
      tx,
    );
  }, TX_OPTIONS);
}

export async function getAvailableCities(): Promise<string[]> {
  const rows = await db.product.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      store: { status: "ACTIVE", deletedAt: null },
      city: { not: "" },
    },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return rows.map((r) => r.city).filter(Boolean);
}

export async function searchProducts(input: SearchInput) {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    deletedAt: null,
    store: { status: "ACTIVE", deletedAt: null },
  };

  if (input.q) {
    where.OR = [
      { name: { contains: input.q, mode: "insensitive" } },
      { description: { contains: input.q, mode: "insensitive" } },
      { store: { name: { contains: input.q, mode: "insensitive" } } },
    ];
  }
  if (input.city) {
    where.city = { contains: input.city, mode: "insensitive" };
  }
  if (input.category) {
    where.category = { slug: input.category };
  }
  if (input.minPrice !== undefined || input.maxPrice !== undefined) {
    where.pricePerDay = {};
    if (input.minPrice !== undefined) where.pricePerDay.gte = input.minPrice;
    if (input.maxPrice !== undefined) where.pricePerDay.lte = input.maxPrice;
  }

  if (input.startDate && input.endDate) {
    const unavailableIds = await unavailableProductIds(input.startDate, input.endDate);
    if (unavailableIds.length > 0) {
      where.id = { notIn: unavailableIds };
    }
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput = {};
  switch (input.sort) {
    case "newest":
      orderBy = { createdAt: "desc" };
      break;
    case "price_asc":
      orderBy = { pricePerDay: "asc" };
      break;
    case "price_desc":
      orderBy = { pricePerDay: "desc" };
      break;
    case "rating":
      orderBy = { ratingAvg: "desc" };
      break;
    case "popular":
    default:
      orderBy = { rentalCount: "desc" };
      break;
  }

  const skip = (input.page - 1) * PAGE_SIZE;

  const [items, total] = await Promise.all([
    db.product.findMany({
      where,
      orderBy,
      skip,
      take: PAGE_SIZE,
      include: {
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            city: true,
            address: true,
            latitude: true,
            longitude: true,
            phone: true,
            whatsapp: true,
            status: true,
          },
        },
        images: { orderBy: { sortOrder: "asc" } },
        category: { select: { name: true, slug: true } },
      },
    }),
    db.product.count({ where }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      deposit: item.securityDeposit,
      photos: item.images.map((img) => img.path),
    })),
    total,
    page: input.page,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

/**
 * Produk publik hanya yang ACTIVE dari toko ACTIVE.
 * Pemilik toko dan admin boleh melihat produk lain miliknya (pratinjau DRAFT/INACTIVE)
 * kalau `viewer` diteruskan.
 */
export async function getProductBySlug(slug: string, viewer?: SessionUser | null) {
  const [product, settings] = await Promise.all([
    db.product.findUnique({
      where: { slug },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            tagline: true,
            city: true,
            address: true,
            latitude: true,
            longitude: true,
            phone: true,
            whatsapp: true,
            status: true,
            logoPath: true,
            coverPath: true,
            openingHours: true,
            description: true,
            depositBalance: true,
            bankAccountNumber: true,
            qrisImagePath: true,
          },
        },
        images: { orderBy: { sortOrder: "asc" } },
        category: { select: { name: true, slug: true } },
        reviews: {
          where: { isHidden: false },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            customer: { select: { name: true } },
          },
        },
      },
    }),
    getSettings(),
  ]);
  if (!product || product.deletedAt) return null;

  const isOwnerOrAdmin =
    viewer?.role === "ADMIN" ||
    (viewer?.role === "STORE_OWNER" && viewer.storeId === product.storeId);

  if (!isOwnerOrAdmin && (product.status !== "ACTIVE" || product.store.status !== "ACTIVE")) {
    return null;
  }

  const hasPaymentSetup = Boolean(product.store.bankAccountNumber || product.store.qrisImagePath);
  const canAcceptOrders =
    product.status === "ACTIVE" &&
    product.store.status === "ACTIVE" &&
    hasPaymentSetup &&
    canStoreAcceptBookings(product.store.depositBalance, settings.service_fee);

  return {
    ...product,
    deposit: product.securityDeposit,
    categoryName: product.category.name,
    photos: product.images.map((img) => img.path),
    canAcceptOrders,
    hasPaymentSetup,
    hasEnoughBalance: canStoreAcceptBookings(product.store.depositBalance, settings.service_fee),
  };
}

export async function getStorePublicProfile(slug: string) {
  const store = await db.store.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      tagline: true,
      description: true,
      city: true,
      address: true,
      latitude: true,
      longitude: true,
      openingHours: true,
      logoPath: true,
      coverPath: true,
      whatsapp: true,
      phone: true,
      status: true,
      deletedAt: true,
      verifiedAt: true,
      products: {
        where: { status: "ACTIVE", deletedAt: null },
        orderBy: { rentalCount: "desc" },
        include: {
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
          category: { select: { name: true } },
        },
      },
      reviews: {
        where: { isHidden: false },
        select: { rating: true },
      },
    },
  });

  if (!store || store.deletedAt || store.status !== "ACTIVE") return null;

  const reviewCount = store.reviews.length;
  const ratingAvg =
    reviewCount > 0 ? store.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount : 0;

  return {
    ...store,
    reviewCount,
    ratingAvg,
    items: store.products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      pricePerDay: p.pricePerDay,
      photos: p.images.map((i) => i.path),
      ratingAvg: p.ratingAvg,
      ratingCount: p.ratingCount,
      rentalCount: p.rentalCount,
      store: { name: store.name, city: store.city },
      category: p.category,
    })),
  };
}

export async function getStoreProductBlockedDates(user: SessionUser, storeId: string, productId: string) {
  assertStoreAccess(user, storeId);
  const product = await db.product.findUnique({
    where: { id: productId, storeId, deletedAt: null },
    select: { id: true },
  });
  if (!product) throw new AppError("Barang tidak ditemukan.", 404);

  const from = parseDateKey(todayKey());
  return await db.productAvailability.findMany({
    where: { productId, date: { gte: from } },
    orderBy: { date: "asc" },
    select: { id: true, date: true, type: true, note: true },
  });
}

export async function setProductDateBlocked(
  user: SessionUser,
  storeId: string,
  productId: string,
  dateKey: string,
  blocked: boolean,
  type: "BLOCKED" | "MAINTENANCE" = "MAINTENANCE",
  note?: string,
  meta: RequestMeta = {},
) {
  assertStoreAccess(user, storeId);
  if (!isDateKey(dateKey) || dateKey < todayKey()) {
    throw new AppError("Tanggal tidak valid atau sudah lewat.", 400);
  }
  const product = await db.product.findUnique({
    where: { id: productId, storeId, deletedAt: null },
    select: { id: true },
  });
  if (!product) throw new AppError("Barang tidak ditemukan.", 404);

  const date = parseDateKey(dateKey);

  return await db.$transaction(async (tx) => {
    if (blocked) {
      await tx.productAvailability.upsert({
        where: { productId_date: { productId, date } },
        update: { type, note: note?.trim() || null },
        create: { productId, date, type, note: note?.trim() || null },
      });
    } else {
      await tx.productAvailability.deleteMany({
        where: { productId, date },
      });
    }

    await audit(
      {
        actorId: user.id,
        action: "product.availability_updated",
        entityType: "Product",
        entityId: productId,
        metadata: { date: dateKey, blocked, type },
        ipAddress: meta.ip,
      },
      tx,
    );

    return true;
  }, TX_OPTIONS);
}
