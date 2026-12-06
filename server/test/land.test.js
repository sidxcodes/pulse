import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { createLandCheck, pixelOf } from '../src/seed/land.js';

const ZOOM = 15;
const WATER = [170, 211, 223]; // OpenStreetMap water colour
const LAND = [242, 239, 233]; // OpenStreetMap land colour

/** A fake map where the left half of every tile is water and the right half is land. */
function halfWaterTile() {
  const png = new PNG({ width: 256, height: 256 });
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const i = (y * 256 + x) * 4;
      const [r, g, b] = x < 128 ? WATER : LAND;
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

function fakeFetch() {
  const body = halfWaterTile();
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    return { ok: true, status: 200, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.length) };
  };
  return { impl, calls };
}

/** The lat/lng of pixel (px, py) inside the tile that contains Mangaluru. */
function pointAt(px, py) {
  const { tx, ty } = pixelOf({ lat: 12.8698, lng: 74.843 }, ZOOM);
  const n = 2 ** ZOOM;
  const lng = ((tx + px / 256) / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + py / 256)) / n))) * 180) / Math.PI;
  return { lat, lng };
}

test('pixelOf finds the right tile and pixel', () => {
  const p = pointAt(200, 40);
  const r = pixelOf(p, ZOOM);
  assert.equal(r.px, 200);
  assert.equal(r.py, 40);
});

test('a spot on dry land stays where it is', async () => {
  const { impl } = fakeFetch();
  const land = createLandCheck({ fetchImpl: impl });
  const p = pointAt(200, 128);
  const r = await land.toLand(p);
  assert.equal(r.moved, false);
  assert.deepEqual(r.point, p);
});

test('a spot on water moves to the nearest dry land, clear of the shore', async () => {
  const { impl, calls } = fakeFetch();
  const land = createLandCheck({ fetchImpl: impl });
  const r = await land.toLand(pointAt(64, 128));
  assert.equal(r.moved, true);
  assert.equal(await land.nearWater(r.point), false);
  assert.ok(pixelOf(r.point, ZOOM).px >= 128, 'should end up on the land half');
  assert.ok(calls.length <= 4, `tiles are cached (fetched ${calls.length})`);
});

test('a spot far out at sea is pulled back towards the centre until it is on land', async () => {
  const home = pixelOf({ lat: 12.8698, lng: 74.843 }, ZOOM);
  const whole = (rgb) => {
    const png = new PNG({ width: 256, height: 256 });
    for (let i = 0; i < png.data.length; i += 4) png.data.set([...rgb, 255], i);
    return PNG.sync.write(png);
  };
  const water = whole(WATER);
  const dry = whole(LAND);
  // Every tile west of the centre's tile is open sea; the centre's tile and everything east is land.
  const fetchImpl = async (url) => {
    const tx = Number(url.split('/').at(-2));
    const body = tx < home.tx ? water : dry;
    return { ok: true, status: 200, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.length) };
  };
  const land = createLandCheck({ fetchImpl });
  const centre = pointAt(128, 128);
  const farOut = { lat: centre.lat, lng: centre.lng - 0.06 }; // about 6.5 km west, far past the 2 km search
  const r = await land.toLand(farOut, { towards: centre });
  assert.equal(r.moved, true);
  assert.equal(await land.nearWater(r.point), false);
});

test('when the map cannot be reached, spots are left alone instead of failing the seed', async () => {
  const logs = [];
  const land = createLandCheck({
    fetchImpl: async () => {
      throw new Error('offline');
    },
    log: (m) => logs.push(m),
  });
  const p = pointAt(64, 128);
  const r = await land.toLand(p);
  assert.equal(r.moved, false);
  assert.deepEqual(r.point, p);
  assert.match(land.stats().skipped, /offline/);
  assert.equal(logs.length, 1);
  // Later spots skip the map straight away.
  assert.equal((await land.toLand(pointAt(10, 10))).moved, false);
  assert.equal(logs.length, 1);
});
