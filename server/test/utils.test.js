import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { distanceKm, toPoint, fromPoint, parseCenter, withinRadius } from '../src/utils/geo.js';
import { gameStatus, serializeGame } from '../src/utils/serialize.js';

test('distanceKm: Mangaluru to Udupi is about 50 km', () => {
  const d = distanceKm({ lat: 12.8698, lng: 74.843 }, { lat: 13.3409, lng: 74.7421 });
  assert.ok(d > 50 && d < 55, `got ${d}`);
});

test('point helpers round-trip and use [lng, lat] order', () => {
  const p = toPoint({ lat: 12.9, lng: 74.8 });
  assert.deepEqual(p.coordinates, [74.8, 12.9]);
  assert.deepEqual(fromPoint(p), { lat: 12.9, lng: 74.8 });
});

test('parseCenter validates input', () => {
  assert.deepEqual(parseCenter({ lat: '12.5', lng: '74.1' }), { lat: 12.5, lng: 74.1 });
  assert.equal(parseCenter({ lat: 'x', lng: '1' }), null);
  assert.equal(parseCenter({ lat: '100', lng: '1' }), null);
  assert.equal(parseCenter({}), null);
});

test('withinRadius builds a $centerSphere query in radians', () => {
  const q = withinRadius('location', { lat: 1, lng: 2 }, 6371);
  assert.deepEqual(q.location.$geoWithin.$centerSphere, [[2, 1], 1]);
});

test('gameStatus covers every state', () => {
  const now = new Date('2026-01-01T10:00:00Z');
  const g = (s, e, cancelled = false) => ({ startsAt: new Date(s), endsAt: new Date(e), cancelled });
  assert.equal(gameStatus(g('2026-01-01T11:00:00Z', '2026-01-01T12:00:00Z'), now), 'upcoming');
  assert.equal(gameStatus(g('2026-01-01T09:00:00Z', '2026-01-01T12:00:00Z'), now), 'live');
  assert.equal(gameStatus(g('2026-01-01T08:00:00Z', '2026-01-01T09:00:00Z'), now), 'ended');
  assert.equal(gameStatus(g('2026-01-01T09:00:00Z', '2026-01-01T12:00:00Z', true), now), 'cancelled');
});

test('serializeGame computes spots, ages and grouped reactions', () => {
  const id = () => new mongoose.Types.ObjectId();
  const u1 = { _id: id(), name: 'A', avatarHue: 10, age: 20 };
  const u2 = { _id: id(), name: 'B', avatarHue: 20, age: 30 };
  const game = {
    _id: id(),
    title: 'Test',
    sport: 'cricket',
    kind: 'match',
    startsAt: new Date(Date.now() - 1000),
    endsAt: new Date(Date.now() + 60000),
    location: { type: 'Point', coordinates: [74.843, 12.8698] },
    host: u1,
    maxPlayers: 6,
    players: [
      { user: u1, team: 'A', checkedIn: true },
      { user: u2, team: 'B', checkedIn: false },
    ],
    ageMin: 18,
    ageMax: 40,
    reactions: [
      { user: u1._id, emoji: '🔥' },
      { user: u2._id, emoji: '🔥' },
      { user: u2._id, emoji: '🙌' },
    ],
    teams: { A: 'Reds' },
  };
  const out = serializeGame(game, { lat: 12.8698, lng: 74.843 });
  assert.equal(out.status, 'live');
  assert.equal(out.spotsLeft, 4);
  assert.deepEqual(out.playersAge, { min: 20, max: 30, avg: 25 });
  assert.equal(out.reactions.find((r) => r.emoji === '🔥').count, 2);
  assert.deepEqual(out.teams, { A: 'Reds', B: 'Team B' });
  assert.equal(out.distanceKm, 0);
  assert.equal(out.players[0].checkedIn, true);
});
