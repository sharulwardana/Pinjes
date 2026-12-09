import { route, readJson, ok } from "@/server/api";
import { getSettings, settingsSchema } from "@/server/settings";
import { updateAdminSettings } from "@/server/services/admin";

export const GET = route({ auth: true, roles: ["ADMIN"] }, async () => {
  const settings = await getSettings();
  return ok(settings);
});

export const POST = route({ auth: true, roles: ["ADMIN"] }, async ({ req, user, meta }) => {
  const input = await readJson(req, settingsSchema);
  const updated = await updateAdminSettings(user.id, input, meta);
  return ok(updated, "Pengaturan platform berhasil disimpan.");
});
