const EARTH_RADIUS_KM = 6371;
const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in km between two {lat,lng} points. */
export function distanceKm(a, b) {
  if (!a || !b) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const toPoint = ({ lat, lng }) => ({ type: 'Point', coordinates: [lng, lat] });
export const fromPoint = (p) => (p?.coordinates ? { lat: p.coordinates[1], lng: p.coordinates[0] } : null);

/** Mongo filter for documents whose `field` lies within radiusKm of center. */
export function withinRadius(field, center, radiusKm) {
  return {
    [field]: {
      $geoWithin: { $centerSphere: [[center.lng, center.lat], radiusKm / EARTH_RADIUS_KM] },
    },
  };
}

/** Parse ?lat=&lng= from a query. Returns null when missing or invalid. */
export function parseCenter(query) {
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
