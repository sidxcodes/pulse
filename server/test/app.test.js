import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

process.env.NODE_ENV = 'test';

async function withServer(fn) {
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

test('health responds even without a database', async () => {
  await withServer(async (base) => {
    const r = await fetch(`${base}/api/health`);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).ok, true);
  });
});

test('API returns a clear 503 when MongoDB is down instead of hanging', async () => {
  await withServer(async (base) => {
    const r = await fetch(`${base}/api/games`);
    assert.equal(r.status, 503);
    assert.match((await r.json()).error, /Database/);
  });
});
