import { route, readJson, ok } from "@/server/api";
import { profileSchema } from "@/features/auth/schemas";
import { updateUserProfile } from "@/server/services/auth";

export const GET = route({}, async ({ user }) => {
  if (!user) return ok(null);
  return ok({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    storeId: user.storeId,
  });
});

export const PATCH = route({ auth: true }, async ({ req, user, meta }) => {
  const input = await readJson(req, profileSchema);
  const updated = await updateUserProfile(user.id, input, meta);
  return ok(
    {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      role: updated.roleKey,
      storeId: user.storeId,
    },
    "Profil berhasil diperbarui.",
  );
});
