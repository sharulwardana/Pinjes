import { route, readJson, ok } from "@/server/api";
import { audit } from "@/server/audit";
import { AppError } from "@/server/errors";
import { db, TX_OPTIONS } from "@/server/db";
import { ownStoreId } from "@/server/policies";
import { toWhatsAppNumber } from "@/lib/utils";
import { deleteUpload, readUpload, resolveUploadPath } from "@/server/uploads";
import { z } from "zod";

const maskAccount = (n: string | null | undefined) => (n ? `****${n.slice(-4)}` : null);

const storeSettingsSchema = z
  .object({
    name: z.string().trim().min(3, "Nama toko minimal 3 karakter.").max(80, "Nama toko terlalu panjang."),
    tagline: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    city: z.string().trim().min(2, "Kota wajib diisi.").max(80),
    address: z.string().trim().max(200).optional(),
    phone: z
      .string()
      .trim()
      .max(20)
      .optional()
      .refine((v) => !v || /^[0-9+\-\s()]{6,20}$/.test(v), "Nomor telepon tidak valid."),
    whatsapp: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^\d{9,15}$/.test(v.replace(/\D/g, "")), "Nomor WhatsApp tidak valid."),
    openingHours: z.string().trim().max(120).optional(),
    latitude: z.coerce.number().min(-90, "Latitude tidak valid.").max(90, "Latitude tidak valid.").nullable().optional(),
    longitude: z.coerce.number().min(-180, "Longitude tidak valid.").max(180, "Longitude tidak valid.").nullable().optional(),
    bankName: z.string().trim().max(60).optional(),
    bankAccountNumber: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ?? "").replace(/[\s-]/g, ""))
      .refine((v) => v === "" || /^\d{5,20}$/.test(v), "Nomor rekening harus 5-20 angka."),
    bankAccountName: z.string().trim().max(80).optional(),
    // undefined = tidak berubah, null = hapus, string = path baru
    qrisImagePath: z.string().nullable().optional(),
    logoPath: z.string().nullable().optional(),
    coverPath: z.string().nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if ((v.latitude == null) !== (v.longitude == null)) {
      ctx.addIssue({ code: "custom", path: ["latitude"], message: "Isi latitude dan longitude bersamaan." });
    }
    if (v.bankAccountNumber) {
      if (!v.bankName) ctx.addIssue({ code: "custom", path: ["bankName"], message: "Nama bank wajib diisi." });
      if (!v.bankAccountName) {
        ctx.addIssue({ code: "custom", path: ["bankAccountName"], message: "Nama pemilik rekening wajib diisi." });
      }
    }
  });

async function assertStoreAssetPath(
  newPath: string | null | undefined,
  currentPath: string | null,
  expectedKind: "qris" | "store-logo" | "store-cover",
  storeId: string,
  fieldLabel: string,
) {
  const changed = newPath !== undefined && newPath !== currentPath;
  if (!changed || !newPath) return changed;

  if (resolveUploadPath(newPath)?.kind !== expectedKind) {
    throw new AppError(`File ${fieldLabel} tidak valid.`, 400);
  }
  const stored = await readUpload(newPath);
  if (!stored) {
    throw new AppError(`File ${fieldLabel} tidak ditemukan di server.`, 400);
  }

  const whereField =
    expectedKind === "qris" ? "qrisImagePath" : expectedKind === "store-logo" ? "logoPath" : "coverPath";
  const usedByOther = await db.store.findFirst({
    where: { [whereField]: newPath, NOT: { id: storeId } },
    select: { id: true },
  });
  if (usedByOther) throw new AppError(`File ${fieldLabel} tidak valid.`, 400);

  return true;
}

export const POST = route({ auth: true }, async ({ req, user, meta }) => {
  const storeId = ownStoreId(user);
  const input = await readJson(req, storeSettingsSchema);

  const current = await db.store.findUnique({
    where: { id: storeId },
    select: {
      status: true,
      bankAccountNumber: true,
      qrisImagePath: true,
      logoPath: true,
      coverPath: true,
      city: true,
      ownerId: true,
    },
  });
  if (!current) throw new AppError("Toko tidak ditemukan.", 404);

  const resultingQris = input.qrisImagePath !== undefined ? input.qrisImagePath : current.qrisImagePath;
  const resultingBank = input.bankAccountNumber || null;
  if (current.status === "ACTIVE") {
    if (!input.address?.trim()) {
      throw new AppError("Alamat lengkap wajib diisi saat toko aktif.", 400, "VALIDATION", {
        address: ["Alamat lengkap wajib diisi."],
      });
    }
    if (!input.whatsapp?.trim()) {
      throw new AppError("Nomor WhatsApp wajib diisi saat toko aktif.", 400, "VALIDATION", {
        whatsapp: ["Nomor WhatsApp wajib diisi."],
      });
    }
    if (!resultingBank && !resultingQris) {
      throw new AppError("Toko aktif harus tetap memiliki rekening bank atau QRIS.", 400);
    }
  }

  const [qrisChanged, logoChanged, coverChanged] = await Promise.all([
    assertStoreAssetPath(input.qrisImagePath, current.qrisImagePath, "qris", storeId, "QRIS"),
    assertStoreAssetPath(input.logoPath, current.logoPath, "store-logo", storeId, "logo toko"),
    assertStoreAssetPath(input.coverPath, current.coverPath, "store-cover", storeId, "sampul toko"),
  ]);

  const newAccount = input.bankAccountNumber || null;
  const accountChanged = (current.bankAccountNumber ?? null) !== newAccount;

  await db.$transaction(async (tx) => {
    await tx.store.update({
      where: { id: storeId },
      data: {
        name: input.name,
        tagline: input.tagline || null,
        description: input.description ?? "",
        city: input.city,
        address: input.address ?? "",
        phone: input.phone ?? "",
        whatsapp: input.whatsapp ? toWhatsAppNumber(input.whatsapp) : "",
        openingHours: input.openingHours || null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        bankName: newAccount ? input.bankName || null : null,
        bankAccountNumber: newAccount,
        bankAccountName: newAccount ? input.bankAccountName || null : null,
        ...(input.qrisImagePath !== undefined ? { qrisImagePath: input.qrisImagePath } : {}),
        ...(input.logoPath !== undefined ? { logoPath: input.logoPath } : {}),
        ...(input.coverPath !== undefined ? { coverPath: input.coverPath } : {}),
      },
    });

    if (input.city !== current.city) {
      await tx.product.updateMany({
        where: { storeId },
        data: { city: input.city },
      });
    }

    if (accountChanged || qrisChanged) {
      await audit(
        {
          actorId: user.id,
          action: "STORE_PAYMENT_INFO_CHANGED",
          entityType: "Store",
          entityId: storeId,
          metadata: {
            accountFrom: maskAccount(current.bankAccountNumber),
            accountTo: maskAccount(newAccount),
            qrisChanged,
          },
          ipAddress: meta.ip,
        },
        tx,
      );
      await tx.notification.create({
        data: {
          userId: current.ownerId,
          type: "PAYMENT_INFO_CHANGED",
          title: "Informasi pembayaran tokomu diubah",
          body: "Rekening atau QRIS tokomu baru saja diubah. Jika bukan kamu, segera ganti password dan hubungi admin.",
          href: "/dashboard/store/settings",
        },
      });
    }
  }, TX_OPTIONS);

  // Hapus file lama dari disk setelah database berhasil diperbarui.
  if (qrisChanged && current.qrisImagePath) await deleteUpload(current.qrisImagePath).catch(() => {});
  if (logoChanged && current.logoPath) await deleteUpload(current.logoPath).catch(() => {});
  if (coverChanged && current.coverPath) await deleteUpload(current.coverPath).catch(() => {});

  return ok({}, "Pengaturan berhasil disimpan.");
});
