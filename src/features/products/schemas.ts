import { z } from "zod";
import { isDateKey } from "@/lib/dates";

export const PRODUCT_CATEGORIES = [
  "kamera",
  "camping",
  "elektronik",
  "kendaraan",
  "fashion",
  "lainnya",
] as const;

export const MAX_MONEY = 100_000_000;
export const MAX_DEPOSIT = 500_000_000;
export const MAX_SEARCH_PRICE = 1_000_000_000;

export const createProductSchema = z
  .object({
    name: z.string().trim().min(3, "Nama barang minimal 3 karakter.").max(100),
    description: z.string().trim().min(10, "Deskripsi minimal 10 karakter.").max(2000),
    category: z.enum(PRODUCT_CATEGORIES, { error: "Pilih kategori." }),
    pricePerDay: z.coerce
      .number()
      .int("Harga sewa harus bilangan bulat.")
      .min(1000, "Harga sewa minimal Rp 1.000 / hari.")
      .max(MAX_MONEY, "Harga sewa melebihi batas maksimal."),
    deposit: z.coerce
      .number()
      .int("Uang jaminan harus bilangan bulat.")
      .min(0, "Deposit tidak boleh negatif.")
      .max(MAX_DEPOSIT, "Uang jaminan melebihi batas maksimal."),
    stock: z.coerce.number().int().min(1, "Stok minimal 1.").max(1000, "Stok maksimal 1000 unit."),
    minRentalDays: z.coerce.number().int().min(1, "Minimal sewa minimal 1 hari.").max(365, "Maksimal 365 hari.").default(1),
    maxRentalDays: z.coerce.number().int().min(1, "Maksimal sewa minimal 1 hari.").max(365, "Maksimal 365 hari.").default(30),
    rentalTerms: z.string().trim().max(2000, "Syarat sewa maksimal 2000 karakter.").optional().default(""),
    // The first array element is the primary photo
    photos: z.array(z.string()).min(1, "Unggah minimal 1 foto barang.").max(5, "Maksimal 5 foto."),
    status: z.enum(["ACTIVE", "DRAFT", "INACTIVE"]).default("ACTIVE"),
  })
  .refine((v) => v.maxRentalDays >= v.minRentalDays, {
    message: "Maksimal hari sewa harus sama dengan atau lebih besar dari minimal hari sewa.",
    path: ["maxRentalDays"],
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema;
export type UpdateProductInput = CreateProductInput;

export const searchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  minPrice: z.coerce.number().int().min(0).max(MAX_SEARCH_PRICE).optional(),
  maxPrice: z.coerce.number().int().min(0).max(MAX_SEARCH_PRICE).optional(),
  startDate: z.string().refine(isDateKey, "Format tanggal mulai salah.").optional(),
  endDate: z.string().refine(isDateKey, "Format tanggal selesai salah.").optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  north: z.coerce.number().min(-90).max(90).optional(),
  south: z.coerce.number().min(-90).max(90).optional(),
  east: z.coerce.number().min(-180).max(180).optional(),
  west: z.coerce.number().min(-180).max(180).optional(),
  sort: z.enum(["popular", "newest", "price_asc", "price_desc", "rating", "nearest"]).default("popular"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export type SearchInput = z.infer<typeof searchSchema>;
