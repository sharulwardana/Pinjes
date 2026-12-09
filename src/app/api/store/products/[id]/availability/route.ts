import { z } from "zod";
import { route, readJson, ok } from "@/server/api";
import { ownStoreId } from "@/server/policies";
import { isDateKey, toDateKey } from "@/lib/dates";
import { getStoreProductBlockedDates, setProductDateBlocked } from "@/server/services/products";

const toggleAvailabilitySchema = z.object({
  date: z.string().refine(isDateKey, "Format tanggal tidak valid."),
  blocked: z.boolean(),
  type: z.enum(["BLOCKED", "MAINTENANCE"]).optional().default("MAINTENANCE"),
  note: z.string().trim().max(200).optional(),
});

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
  await setProductDateBlocked(user, storeId, params.id, input.date, input.blocked, input.type, input.note, meta);
  return ok({}, input.blocked ? "Tanggal berhasil diblokir." : "Blokir tanggal dibuka kembali.");
});
