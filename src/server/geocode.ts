import "server-only";
import { logger } from "./logger";

export interface GeocodeResult {
  label: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
}

const CACHE_TTL_MS = 1000 * 60 * 30;
const globalCache = globalThis as unknown as {
  __pinjesGeoCache?: Map<string, { value: GeocodeResult[]; expiresAt: number }>;
};
const cache = (globalCache.__pinjesGeoCache ??= new Map());

function readCache(key: string): GeocodeResult[] | null {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) cache.delete(key);
    return null;
  }
  return entry.value;
}

function writeCache(key: string, value: GeocodeResult[]) {
  if (cache.size > 500) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function normalizeCity(raw: string | undefined): string {
  if (!raw) return "";
  return raw.replace(/^Kota Administrasi\s+/i, "").trim();
}

export async function searchIndonesianPlaces(query: string): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const cacheKey = `search:${q.toLowerCase()}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const locationIqKey = process.env.LOCATIONIQ_API_KEY?.trim();
  const geoapifyKey = process.env.GEOAPIFY_API_KEY?.trim();

  let results: GeocodeResult[] = [];
  try {
    if (locationIqKey) {
      const url = `https://us1.locationiq.com/v1/autocomplete?key=${encodeURIComponent(locationIqKey)}&q=${encodeURIComponent(q)}&countrycodes=id&limit=5&normalizecity=1`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          display_name?: string;
          display_place?: string;
          display_address?: string;
          lat?: string;
          lon?: string;
          address?: { city?: string; town?: string; county?: string; suburb?: string; road?: string };
        }>;
        results = rows
          .map((r) => ({
            label: r.display_name || r.display_place || "",
            address: r.display_address || r.display_name || "",
            city: normalizeCity(r.address?.city || r.address?.town || r.address?.county),
            lat: Number(r.lat),
            lng: Number(r.lon),
          }))
          .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
      }
    } else if (geoapifyKey) {
      const url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}&filter=countrycode:id&lang=id&limit=5&apiKey=${encodeURIComponent(geoapifyKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) {
        const json = (await res.json()) as {
          features?: Array<{
            properties?: {
              formatted?: string;
              address_line1?: string;
              city?: string;
              county?: string;
              lat?: number;
              lon?: number;
            };
          }>;
        };
        results = (json.features ?? [])
          .map((f) => ({
            label: f.properties?.formatted || f.properties?.address_line1 || "",
            address: f.properties?.address_line1 || f.properties?.formatted || "",
            city: normalizeCity(f.properties?.city || f.properties?.county),
            lat: Number(f.properties?.lat),
            lng: Number(f.properties?.lon),
          }))
          .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
      }
    } else {
      // Fallback tanpa kunci API: Photon (di-cache & rate-limited di sisi server).
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lat=-2.5&lon=118.0`;
      const res = await fetch(url, {
        headers: { "User-Agent": "PinjeS-RentalMarketplace/1.0" },
        signal: AbortSignal.timeout(5_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: {
              name?: string;
              street?: string;
              housenumber?: string;
              district?: string;
              city?: string;
              county?: string;
              state?: string;
              countrycode?: string;
            };
          }>;
        };
        results = (json.features ?? [])
          .filter((f) => !f.properties?.countrycode || f.properties.countrycode.toUpperCase() === "ID")
          .map((f) => {
            const p = f.properties ?? {};
            const coords = f.geometry?.coordinates ?? [0, 0];
            const streetPart = [p.street, p.housenumber].filter(Boolean).join(" ");
            const addressPart = [p.name, streetPart, p.district].filter(Boolean).join(", ");
            const city = normalizeCity(p.city || p.county || p.state);
            const label = [addressPart, city].filter(Boolean).join(", ");
            return {
              label: label || city || "Lokasi",
              address: addressPart || label || "",
              city,
              lat: Number(coords[1]),
              lng: Number(coords[0]),
            };
          })
          .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
      }
    }
  } catch (error) {
    logger.warn("geocode search failed", { error: String(error) });
  }

  writeCache(cacheKey, results);
  return results;
}

export async function reverseGeocodePlace(lat: number, lng: number): Promise<GeocodeResult | null> {
  const keyLat = lat.toFixed(4);
  const keyLng = lng.toFixed(4);
  const cacheKey = `rev:${keyLat},${keyLng}`;
  const cached = readCache(cacheKey);
  if (cached) return cached[0] ?? null;

  const locationIqKey = process.env.LOCATIONIQ_API_KEY?.trim();
  const geoapifyKey = process.env.GEOAPIFY_API_KEY?.trim();

  let result: GeocodeResult | null = null;
  try {
    if (locationIqKey) {
      const url = `https://us1.locationiq.com/v1/reverse?key=${encodeURIComponent(locationIqKey)}&lat=${lat}&lon=${lng}&format=json`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) {
        const r = (await res.json()) as {
          display_name?: string;
          address?: { road?: string; suburb?: string; city?: string; town?: string; county?: string };
        };
        const addr = [r.address?.road, r.address?.suburb].filter(Boolean).join(", ") || r.display_name || "";
        const city = normalizeCity(r.address?.city || r.address?.town || r.address?.county);
        result = { label: r.display_name || addr, address: addr, city, lat, lng };
      }
    } else if (geoapifyKey) {
      const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&lang=id&apiKey=${encodeURIComponent(geoapifyKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) {
        const json = (await res.json()) as {
          features?: Array<{ properties?: { formatted?: string; address_line1?: string; city?: string; county?: string } }>;
        };
        const p = json.features?.[0]?.properties;
        if (p) {
          const city = normalizeCity(p.city || p.county);
          result = {
            label: p.formatted || p.address_line1 || "",
            address: p.address_line1 || p.formatted || "",
            city,
            lat,
            lng,
          };
        }
      }
    } else {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`;
      const res = await fetch(url, {
        headers: { "User-Agent": "PinjeS-RentalMarketplace/1.0" },
        signal: AbortSignal.timeout(5_000),
      });
      if (res.ok) {
        const r = (await res.json()) as {
          display_name?: string;
          address?: { road?: string; neighbourhood?: string; suburb?: string; city?: string; town?: string; county?: string; municipality?: string };
        };
        const addr =
          [r.address?.road, r.address?.suburb || r.address?.neighbourhood].filter(Boolean).join(", ") ||
          r.display_name ||
          "";
        const city = normalizeCity(r.address?.city || r.address?.town || r.address?.municipality || r.address?.county);
        result = { label: r.display_name || addr, address: addr, city, lat, lng };
      }
    }
  } catch (error) {
    logger.warn("reverse geocode failed", { error: String(error) });
  }

  writeCache(cacheKey, result ? [result] : []);
  return result;
}
