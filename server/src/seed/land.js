// Keeps demo pins off the sea, rivers and lakes.
//
// OpenStreetMap's standard map paints all water in one colour (#aad3df). We read the same map
// tiles the app shows, look at the pixels around each demo spot, and if any of them is water we
// move the spot to the closest dry place. Tiles are cached, so a whole seed needs only a few.
// If the map can't be reached (offline), spots are left as they are.
import { PNG } from 'pngjs';

const ZOOM = 15; // about 4.7 m per pixel at the equator
const tileUrl = (x, y) => `https://tile.openstreetmap.org/${ZOOM}/${x}/${y}.png`;
const WATER = [170, 211, 223];
const TOLERANCE = 18; // RGB distance that still counts as water (anti-aliased edges)
export const SHORE_M = 40; // keep pins at least this far from water
const SEARCH_RADII_M = [150, 300, 500, 750, 1000, 1400, 2000];
const DIRECTIONS = 12;

const M_PER_DEG_LAT = 110574;
export const shift = (p, eastM, northM) => ({
  lat: p.lat + northM / M_PER_DEG_LAT,
  lng: p.lng + eastM / (111320 * Math.cos((p.lat * Math.PI) / 180)),
});
const sqDist = (a, b) => (a.lat - b.lat) ** 2 + ((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) ** 2;

/** Tile and pixel (0-255) that contain a point, in Web Mercator. */
export function pixelOf({ lat, lng }, zoom = ZOOM) {
  const n = 2 ** zoom;
  const x = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  return { tx, ty, px: Math.min(255, Math.floor((x - tx) * 256)), py: Math.min(255, Math.floor((y - ty) * 256)) };
}

export function createLandCheck({
  fetchImpl = globalThis.fetch,
  userAgent = 'PULSE/1.0 (demo data placement)',
  timeoutMs = 5000,
  maxTiles = 120,
  log = () => {},
} = {}) {
  const tiles = new Map();
  let fetched = 0;
  let disabledReason = null;

  function getTile(tx, ty) {
    const key = `${tx}/${ty}`;
    if (!tiles.has(key)) {
      if (fetched >= maxTiles) throw new Error('too many map tiles needed');
      fetched += 1;
      tiles.set(
        key,
        (async () => {
          const res = await fetchImpl(tileUrl(tx, ty), {
            headers: { 'User-Agent': userAgent },
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!res.ok) throw new Error(`map tile request failed (${res.status})`);
          // pngjs always gives RGBA, whatever the tile's own format (OSM tiles are paletted).
          return PNG.sync.read(Buffer.from(await res.arrayBuffer()));
        })()
      );
    }
    return tiles.get(key);
  }

  async function isWaterAt(p) {
    const { tx, ty, px, py } = pixelOf(p);
    const png = await getTile(tx, ty);
    const i = (png.width * py + px) * 4;
    const d = Math.hypot(png.data[i] - WATER[0], png.data[i + 1] - WATER[1], png.data[i + 2] - WATER[2]);
    return d <= TOLERANCE;
  }

  /** True when the point, or anything within SHORE_M of it, is water. */
  async function nearWater(p) {
    if (await isWaterAt(p)) return true;
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4;
      if (await isWaterAt(shift(p, Math.cos(a) * SHORE_M, Math.sin(a) * SHORE_M))) return true;
    }
    return false;
  }

  /**
   * Returns the point when it is on dry land, otherwise the closest dry point within about 2 km,
   * preferring spots towards `towards` (the seed centre, which is inland for coastal cities).
   * Further out at sea, it walks the point back towards `towards` until it reaches land.
   * `moved` says whether the point had to move.
   */
  async function toLand(p, { towards } = {}) {
    if (disabledReason) return { point: p, moved: false };
    try {
      if (!(await nearWater(p))) return { point: p, moved: false };
      for (const r of SEARCH_RADII_M) {
        const ring = [];
        for (let k = 0; k < DIRECTIONS; k += 1) {
          const a = (k * 2 * Math.PI) / DIRECTIONS;
          ring.push(shift(p, Math.cos(a) * r, Math.sin(a) * r));
        }
        if (towards) ring.sort((a, b) => sqDist(a, towards) - sqDist(b, towards));
        for (const c of ring) if (!(await nearWater(c))) return { point: c, moved: true };
      }
      // Far out at sea: walk back towards the centre (where the user is, so on land) until dry.
      if (towards) {
        const along = [];
        for (let k = 1; k <= 20; k += 1) {
          const f = k / 20;
          along.push({ lat: p.lat + (towards.lat - p.lat) * f, lng: p.lng + (towards.lng - p.lng) * f });
        }
        for (const c of along) if (!(await nearWater(c))) return { point: c, moved: true };
        // The centre itself is right by the water: take the first spot that is at least not in it.
        for (const c of along) if (!(await isWaterAt(c))) return { point: c, moved: true };
      }
      return { point: p, moved: false }; // no dry land anywhere nearby: leave it rather than guess
    } catch (e) {
      disabledReason = e.message;
      log(`[pulse] Couldn't check demo spots against the map (${e.message}). Some pins may sit on water.`);
      return { point: p, moved: false };
    }
  }

  return { toLand, nearWater, stats: () => ({ tiles: fetched, skipped: disabledReason }) };
}
