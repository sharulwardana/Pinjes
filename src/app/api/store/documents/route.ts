import { z } from "zod";
import { route, readJson, ok } from "@/server/api";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { ownStoreId } from "@/server/policies";
import { deleteUpload, readUpload, resolveUploadPath } from "@/server/uploads";
import { audit } from "@/server/audit";

const addDocSchema = z.object({
  type: z.enum(["STOREFRONT_PHOTO", "BUSINESS_LICENSE", "OTHER"]),
  fileId: z.string().min(1),
});

export const GET = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ user }) => {
  const storeId = ownStoreId(user);
  const docs = await db.storeDocument.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, filePath: true, mimeType: true, sizeBytes: true, createdAt: true },
  });
  return ok(docs);
});

export const POST = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, user, meta }) => {
  const storeId = ownStoreId(user);
  const input = await readJson(req, addDocSchema);

  const relativePath = input.fileId.replace(/\\/g, "/");
  if (resolveUploadPath(relativePath)?.kind !== "store-doc") {
    throw new AppError("File dokumen toko tidak valid.", 400);
  }
  const file = await readUpload(relativePath);
  if (!file) {
    throw new AppError("File dokumen tidak ditemukan di server.", 400);
  }

  const used = await db.storeDocument.findFirst({ where: { filePath: relativePath }, select: { id: true } });
  if (used) throw new AppError("File dokumen ini sudah pernah dipakai.", 409);

  const count = await db.storeDocument.count({ where: { storeId } });
  if (count >= 10) throw new AppError("Maksimal 10 dokumen verifikasi per toko.", 400);

  const doc = await db.storeDocument.create({
    data: {
      storeId,
      type: input.type,
      filePath: relativePath,
      mimeType: file.mimeType,
      sizeBytes: file.buf.length,
    },
  });

  await audit({
    actorId: user.id,
    action: "STORE_DOCUMENT_UPLOADED",
    entityType: "StoreDocument",
    entityId: doc.id,
    metadata: { storeId, type: input.type },
    ipAddress: meta.ip,
  });

  return ok(doc, "Dokumen verifikasi ditambahkan.", 201);
});

export const DELETE = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, user, meta }) => {
  const storeId = ownStoreId(user);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) throw new AppError("ID dokumen wajib diisi.", 400);

  const doc = await db.storeDocument.findUnique({ where: { id }, select: { id: true, storeId: true, filePath: true } });
  if (!doc || doc.storeId !== storeId) throw new AppError("Dokumen tidak ditemukan.", 404);

  await db.storeDocument.delete({ where: { id: doc.id } });
  await deleteUpload(doc.filePath).catch(() => {});

  await audit({
    actorId: user.id,
    action: "STORE_DOCUMENT_DELETED",
    entityType: "StoreDocument",
    entityId: doc.id,
    metadata: { storeId },
    ipAddress: meta.ip,
  });

  return ok({}, "Dokumen dihapus.");
});
