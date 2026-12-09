import { route, ok } from "@/server/api";
import { isProductFavorited, toggleProductFavorite } from "@/server/services/favorites";

export const GET = route<{ id: string }>({ auth: false }, async ({ params, user }) => {
  if (!user) return ok({ favorited: false });
  const favorited = await isProductFavorited(user.id, params.id);
  return ok({ favorited });
});

export const POST = route<{ id: string }>({ auth: true }, async ({ params, user }) => {
  const result = await toggleProductFavorite(user.id, params.id);
  return ok(result);
});
