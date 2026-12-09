import { z } from "zod";
import { route, ok, parseWith } from "@/server/api";
import { RATE_LIMITS } from "@/server/rate-limit";
import { reverseGeocodePlace } from "@/server/geocode";

const coordsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const GET = route({ rateLimit: RATE_LIMITS.geocode }, async ({ req }) => {
  const { lat, lng } = parseWith(coordsSchema, {
    lat: req.nextUrl.searchParams.get("lat"),
    lng: req.nextUrl.searchParams.get("lng"),
  });
  const result = await reverseGeocodePlace(lat, lng);
  return ok(result);
});
