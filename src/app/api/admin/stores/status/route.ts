import { z } from "zod";
import { route, readJson, ok } from "@/server/api";
import { reactivateStore, suspendStore } from "@/server/services/store-review";

const schema = z.object({
  storeId: z.string().min(1),
  action: z.enum(["SUSPEND", "REACTIVATE"]),
  reason: z.string().trim().max(300).optional(),
});

export const POST = route({ auth: true, roles: ["ADMIN"] }, async ({ req, user, meta }) => {
  const { storeId, action, reason } = await readJson(req, schema);
  if (action === "SUSPEND") {
    await suspendStore(user.id, storeId, reason ?? "", meta);
    return ok({}, "Toko berhasil dinonaktifkan.");
  }
  await reactivateStore(user.id, storeId, meta);
  return ok({}, "Toko berhasil diaktifkan kembali.");
});
