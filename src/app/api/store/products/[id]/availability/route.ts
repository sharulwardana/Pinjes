import { z } from "zod";
import { route, readJson, ok } from "@/server/api";
import { ownStoreId } from "@/server/policies";
import { eachDateKey, isDateKey, rentalDays, toDateKey } from "@/lib/dates";
import { AppError } from "@/server/errors";
import { getStoreProductBlockedDates, setProductDatesBlocked } from "@/server/services/products";

const toggleAvailabilitySchema = z
  .object({
    date: z.string().refine(isDateKey, "Format tanggal tidak valid.").optional(),
    endDate: z.string().refine(isDateKey, "Format tanggal selesai tidak valid.").optional(),
    blocked: z.boolean(),
    type: z.enum(["BLOCKED", "MAINTENANCE"]).optional().default("MAINTENANCE"),
    note: z.string().trim().max(200).optional(),
  })
  .refine((v) => Boolean(v.date), { message: "Tanggal wajib diisi.", path: ["date"] });

export const GET = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ params, user }) => {
  const storeId = ownStoreId(user);
  const rows = await getStoreProductBlockedDates(user, storeId, params.id);
  return ok(
    rows.map((r) => ({
      id: r.id,
      date: toDateKey(r.date),
      type: r.type,
      note: r.note,
    })),
  );
});

export const POST = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, params, user, meta }) => {
  const storeId = ownStoreId(user);
  const input = await readJson(req, toggleAvailabilitySchema);
  const startKey = input.date!;
  const endKey = input.endDate && input.endDate >= startKey ? input.endDate : startKey;

  if (rentalDays(startKey, endKey) > 60) {
    throw new AppError("Maksimal blokir 60 hari sekaligus.", 400);
  }
  const dateKeys = startKey === endKey ? [startKey] : eachDateKey(startKey, endKey);

  await setProductDatesBlocked(user, storeId, params.id, dateKeys, input.blocked, input.type, input.note, meta);
  return ok(
    { count: dateKeys.length },
    input.blocked
      ? dateKeys.length > 1
        ? `${dateKeys.length} tanggal berhasil diblokir.`
        : "Tanggal berhasil diblokir."
      : "Blokir tanggal dibuka kembali.",
  );
});
