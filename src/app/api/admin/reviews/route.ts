import { z } from "zod";
import { route, readJson, ok } from "@/server/api";
import { getReviewsForAdmin, toggleReviewVisibility } from "@/server/services/admin";

const toggleSchema = z.object({
  reviewId: z.string().min(1),
  hidden: z.boolean(),
});

export const GET = route({ auth: true, roles: ["ADMIN"] }, async () => {
  const reviews = await getReviewsForAdmin();
  return ok(reviews);
});

export const POST = route({ auth: true, roles: ["ADMIN"] }, async ({ req, user, meta }) => {
  const { reviewId, hidden } = await readJson(req, toggleSchema);
  await toggleReviewVisibility(user.id, reviewId, hidden, meta);
  return ok({}, hidden ? "Ulasan disembunyikan." : "Ulasan ditampilkan kembali.");
});
