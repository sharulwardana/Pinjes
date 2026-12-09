/**
 * Helper geospasial bersama untuk jarak Haversine & tautan navigasi.
 */
const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);
  const cosVal =
    Math.sin(rLat1) * Math.sin(rLat2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.cos(toRad(lng2) - toRad(lng1));
  const clamped = Math.min(1, Math.max(-1, cosVal));
  return EARTH_RADIUS_KM * Math.acos(clamped);
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round(km * 1000))} m`;
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

export function googleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
