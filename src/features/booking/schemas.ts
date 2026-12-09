import { z } from "zod";
import { isDateKey } from "@/lib/dates";

export const createBookingSchema = z.object({
  productId: z.string().min(1, "Produk harus dipilih."),
  startDate: z.string().refine(isDateKey, "Format tanggal mulai salah."),
  endDate: z.string().refine(isDateKey, "Format tanggal selesai salah."),
  quantity: z.coerce.number().int().min(1, "Minimal 1 unit.").max(100).optional().default(1),
  customerNote: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const uploadPaymentProofSchema = z.object({
  bookingId: z.string().min(1),
  fileId: z.string().min(1),
  method: z.enum(["BANK_TRANSFER", "QRIS"]).optional().default("BANK_TRANSFER"),
  senderName: z.string().trim().min(3, "Nama pengirim minimal 3 karakter.").optional(),
});

export type UploadPaymentProofInput = z.infer<typeof uploadPaymentProofSchema>;
