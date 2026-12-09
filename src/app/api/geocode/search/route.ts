import { route, ok } from "@/server/api";
import { RATE_LIMITS } from "@/server/rate-limit";
import { searchIndonesianPlaces } from "@/server/geocode";

export const GET = route({ rateLimit: RATE_LIMITS.geocode }, async ({ req }) => {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  if (q.trim().length < 3) return ok([]);
  const results = await searchIndonesianPlaces(q);
  return ok(results);
});
