// End-to-end check of the whole API + realtime chat.
// 1) Start MongoDB and the server (npm run dev)  2) In another terminal: npm run smoke
import { io } from 'socket.io-client';

const BASE = process.env.SMOKE_URL || 'http://localhost:5050';
const CENTER = { lat: Number(process.env.DEMO_LAT) || 12.8698, lng: Number(process.env.DEMO_LNG) || 74.843 };

let passed = 0;
let failed = 0;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const red = (s) => `\x1b[31m${s}\x1b[0m`;

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`${green('✔')} ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`${red('✘')} ${name}\n    ${e.message}`);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const expectStatus = (r, status, label) =>
  assert(r.status === status, `${label}: expected ${status}, got ${r.status} ${JSON.stringify(r.data)}`);

const stamp = Date.now();
const users = {};

async function register(key, age) {
  const r = await call('POST', '/auth/register', {
    body: { name: `Smoke ${key}`, email: `smoke.${key}.${stamp}@pulse.test`, password: 'secret123' },
  });
  expectStatus(r, 201, `register ${key}`);
  users[key] = { token: r.data.token, id: r.data.user.id };
  const p = await call('PATCH', '/users/me', {
    token: r.data.token,
    body: { age, sports: ['cricket', 'football'], skill: 'intermediate', onboarded: true },
  });
  expectStatus(p, 200, `profile ${key}`);
}

const connect = (token) =>
  new Promise((resolve, reject) => {
    const s = io(BASE, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
    setTimeout(() => reject(new Error('socket connect timeout')), 5000);
  });
const emitAck = (s, ev, payload) => new Promise((resolve) => s.emit(ev, payload, resolve));

let gameId;
let matchId;

console.log(`Smoke testing ${BASE}\n`);

await check('server is up and database connected', async () => {
  const r = await call('GET', '/health');
  expectStatus(r, 200, 'health');
  assert(r.data.db === 'connected', `database is ${r.data.db}`);
});
if (failed) {
  console.log(red('\nStart MongoDB and the server first (npm run dev), then run this again.'));
  process.exit(1);
}

await check('validation rejects a bad email', async () => {
  const r = await call('POST', '/auth/register', { body: { name: 'X', email: 'nope', password: '1' } });
  expectStatus(r, 400, 'bad register');
});
await check('register three players and fill profiles', async () => {
  await register('alex', 24);
  await register('bea', 25);
  await register('cy', 30);
});
await check('rejects users under 16', async () => {
  const r = await call('PATCH', '/users/me', { token: users.cy.token, body: { age: 15 } });
  expectStatus(r, 400, 'age 15');
});
await check('login + /me', async () => {
  const r = await call('POST', '/auth/login', { body: { email: `smoke.alex.${stamp}@pulse.test`, password: 'secret123' } });
  expectStatus(r, 200, 'login');
  const me = await call('GET', '/auth/me', { token: r.data.token });
  assert(me.data.user.age === 24, 'age not saved');
});
await check('wrong password is refused', async () => {
  const r = await call('POST', '/auth/login', { body: { email: `smoke.alex.${stamp}@pulse.test`, password: 'nope' } });
  expectStatus(r, 401, 'bad login');
});
await check('nearby clubs come back sorted by distance', async () => {
  const r = await call('GET', `/clubs?lat=${CENTER.lat}&lng=${CENTER.lng}`);
  expectStatus(r, 200, 'clubs');
  assert(r.data.clubs.length > 0, 'no clubs found (demo seed missing?)');
  const d = r.data.clubs.map((c) => c.distanceKm);
  assert(d.every((v, i) => i === 0 || v >= d[i - 1]), 'not sorted by distance');
});
await check('club detail with sessions and reviews', async () => {
  const list = await call('GET', `/clubs?lat=${CENTER.lat}&lng=${CENTER.lng}`);
  const r = await call('GET', `/clubs/${list.data.clubs[0].id}`);
  expectStatus(r, 200, 'club detail');
  assert(Array.isArray(r.data.games) && Array.isArray(r.data.reviews), 'missing games/reviews');
});
await check('live pulse + live games near you', async () => {
  const p = await call('GET', `/games/pulse?lat=${CENTER.lat}&lng=${CENTER.lng}`);
  expectStatus(p, 200, 'pulse');
  const r = await call('GET', `/games?lat=${CENTER.lat}&lng=${CENTER.lng}&when=live`);
  assert(r.data.games.every((g) => g.status === 'live'), 'non-live game in live filter');
});
await check('host a game that starts now', async () => {
  const r = await call('POST', '/games', {
    token: users.alex.token,
    body: { sport: 'cricket', startNow: true, durationMins: 60, lat: CENTER.lat, lng: CENTER.lng, placeName: 'Smoke ground', maxPlayers: 3, ageMin: 18, ageMax: 40 },
  });
  expectStatus(r, 201, 'create');
  assert(r.data.game.status === 'live', 'game should be live');
  assert(r.data.game.playerCount === 1, 'host should be first player');
  gameId = r.data.game.id;
});
await check('realtime: map gets the update and chat works both ways', async () => {
  const a = await connect(users.alex.token);
  const b = await connect(users.bea.token);
  const sawUpdate = new Promise((resolve) => a.on('game:upsert', (g) => g.id === gameId && resolve(g)));

  const join = await call('POST', `/games/${gameId}/join`, { token: users.bea.token });
  expectStatus(join, 200, 'join');
  assert(join.data.game.playerCount === 2, 'player count did not go up');
  const update = await Promise.race([sawUpdate, new Promise((_, r) => setTimeout(() => r(new Error('no game:upsert')), 4000))]);
  assert(update.playerCount === 2, 'socket update has wrong count');

  assert((await emitAck(a, 'room:join', `game:${gameId}`)).ok, 'host could not join chat');
  assert((await emitAck(b, 'room:join', `game:${gameId}`)).ok, 'player could not join chat');
  const got = new Promise((resolve) => a.on('chat:new', resolve));
  const sent = await emitAck(b, 'chat:send', { room: `game:${gameId}`, text: 'On my way!' });
  assert(sent.ok, `send failed: ${sent.error}`);
  const msg = await Promise.race([got, new Promise((_, r) => setTimeout(() => r(new Error('no chat:new')), 4000))]);
  assert(msg.text === 'On my way!', 'wrong message text');

  const c = await connect(users.cy.token);
  assert(!(await emitAck(c, 'room:join', `game:${gameId}`)).ok, 'outsider joined a private game chat');
  a.close();
  b.close();
  c.close();
});
await check('chat history over REST', async () => {
  const r = await call('GET', `/community/messages?room=game:${gameId}`, { token: users.alex.token });
  expectStatus(r, 200, 'messages');
  assert(r.data.messages.some((m) => m.text === 'On my way!'), 'message not stored');
});
await check('joining twice is refused', async () => {
  expectStatus(await call('POST', `/games/${gameId}/join`, { token: users.bea.token }), 409, 'double join');
});
await check('reactions toggle on and off', async () => {
  let r = await call('POST', `/games/${gameId}/react`, { token: users.bea.token, body: { emoji: '🔥' } });
  assert(r.data.game.reactions.find((x) => x.emoji === '🔥')?.count === 1, 'reaction not added');
  r = await call('POST', `/games/${gameId}/react`, { token: users.bea.token, body: { emoji: '🔥' } });
  assert(!r.data.game.reactions.find((x) => x.emoji === '🔥'), 'reaction not removed');
  await call('POST', `/games/${gameId}/react`, { token: users.cy.token, body: { emoji: '🙌' } });
});
await check('check-in only works at the spot', async () => {
  const far = await call('POST', `/games/${gameId}/checkin`, { token: users.bea.token, body: { lat: CENTER.lat + 0.05, lng: CENTER.lng } });
  expectStatus(far, 400, 'far check-in');
  const near = await call('POST', `/games/${gameId}/checkin`, { token: users.bea.token, body: CENTER });
  expectStatus(near, 200, 'near check-in');
  assert(near.data.game.players.find((p) => p.id === users.bea.id).checkedIn, 'not checked in');
});
await check('host extends a live game', async () => {
  const before = await call('GET', `/games/${gameId}`);
  const r = await call('POST', `/games/${gameId}/extend`, { token: users.alex.token, body: { minutes: 30 } });
  expectStatus(r, 200, 'extend');
  assert(new Date(r.data.game.endsAt) - new Date(before.data.game.endsAt) === 30 * 60000, 'end time wrong');
  expectStatus(await call('POST', `/games/${gameId}/extend`, { token: users.bea.token, body: { minutes: 30 } }), 403, 'non-host extend');
});
await check('kudos between teammates (once per game)', async () => {
  expectStatus(await call('POST', `/games/${gameId}/kudos`, { token: users.alex.token, body: { to: users.bea.id, type: 'good_sport' } }), 201, 'kudos');
  expectStatus(await call('POST', `/games/${gameId}/kudos`, { token: users.alex.token, body: { to: users.bea.id, type: 'skilled' } }), 409, 'kudos twice');
  expectStatus(await call('POST', `/games/${gameId}/kudos`, { token: users.cy.token, body: { to: users.bea.id, type: 'skilled' } }), 403, 'outsider kudos');
});
await check('game full is refused', async () => {
  await call('POST', `/games/${gameId}/join`, { token: users.cy.token });
  const r = await call('GET', `/games/${gameId}`);
  assert(r.data.game.spotsLeft === 0, 'should be full now');
});
await check('age range is enforced', async () => {
  const r = await call('POST', '/games', {
    token: users.cy.token,
    body: { sport: 'football', startNow: true, lat: CENTER.lat, lng: CENTER.lng, ageMin: 18, ageMax: 22 },
  });
  expectStatus(r, 201, 'create young game');
  expectStatus(await call('POST', `/games/${r.data.game.id}/join`, { token: users.bea.token }), 403, 'age gate');
});
await check('team match: pick a side', async () => {
  const startsAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const r = await call('POST', '/games', {
    token: users.alex.token,
    body: { sport: 'football', kind: 'match', startsAt, lat: CENTER.lat, lng: CENTER.lng, maxPlayers: 10, teamA: 'Reds', teamB: 'Blues' },
  });
  expectStatus(r, 201, 'create match');
  matchId = r.data.game.id;
  expectStatus(await call('POST', `/games/${matchId}/join`, { token: users.bea.token }), 400, 'join without team');
  const j = await call('POST', `/games/${matchId}/join`, { token: users.bea.token, body: { team: 'B' } });
  expectStatus(j, 200, 'join team B');
  assert(j.data.game.players.find((p) => p.id === users.bea.id).team === 'B', 'wrong team');
});
await check('free plan host limit, then Pro removes it', async () => {
  const body = { sport: 'chess', startsAt: new Date(Date.now() + 3600 * 1000).toISOString(), lat: CENTER.lat, lng: CENTER.lng };
  await call('POST', '/games', { token: users.alex.token, body }); // 3rd active game
  expectStatus(await call('POST', '/games', { token: users.alex.token, body }), 403, '4th game on free');
  expectStatus(await call('POST', '/users/me/plan', { token: users.alex.token, body: { plan: 'pro' } }), 200, 'upgrade');
  expectStatus(await call('POST', '/games', { token: users.alex.token, body }), 201, '4th game on pro');
});
await check('club review updates rating', async () => {
  const list = await call('GET', `/clubs?lat=${CENTER.lat}&lng=${CENTER.lng}`);
  const r = await call('POST', `/clubs/${list.data.clubs[0].id}/reviews`, { token: users.bea.token, body: { rating: 5, text: 'Smoke test' } });
  expectStatus(r, 201, 'review');
  assert(r.data.club.ratingCount >= 1, 'rating count missing');
});
await check('community channels include my game chat', async () => {
  const r = await call('GET', '/community/channels', { token: users.bea.token });
  expectStatus(r, 200, 'channels');
  assert(r.data.games.some((g) => g.gameId === gameId), 'game chat missing');
  // The client shows "Live, ends 7:30 pm" from these, and crashed when endsAt was missing.
  assert(r.data.games.every((g) => g.startsAt && g.endsAt), 'game channels need startsAt and endsAt');
  assert(r.data.sports.length > 0, 'no sport channels');
  const room = await call('GET', `/community/room?room=game:${gameId}`, { token: users.bea.token });
  expectStatus(room, 200, 'room info');
  assert(room.data.room.endsAt, 'room info needs endsAt');
});
await check('notifications reached the host', async () => {
  const r = await call('GET', '/notifications', { token: users.alex.token });
  assert(r.data.notifications.some((n) => n.type === 'join'), 'no join notification');
  expectStatus(await call('POST', '/notifications/read-all', { token: users.alex.token }), 200, 'read all');
});
await check('stats, profile and leaderboard', async () => {
  const s = await call('GET', '/users/me/stats', { token: users.bea.token });
  assert(s.data.stats.checkIns === 1, 'check-in not counted');
  const p = await call('GET', `/users/${users.bea.id}`);
  assert(p.data.user.kudos.good_sport === 1, 'kudos not counted');
  assert(!('email' in p.data.user), 'public profile leaks email');
  expectStatus(await call('GET', '/community/leaderboard', { token: users.bea.token }), 200, 'leaderboard');
});
await check('leave, host cannot leave, cancel', async () => {
  expectStatus(await call('POST', `/games/${matchId}/leave`, { token: users.bea.token }), 200, 'leave');
  expectStatus(await call('POST', `/games/${matchId}/leave`, { token: users.alex.token }), 400, 'host leave');
  expectStatus(await call('DELETE', `/games/${matchId}`, { token: users.bea.token }), 403, 'non-host cancel');
  expectStatus(await call('DELETE', `/games/${matchId}`, { token: users.alex.token }), 200, 'cancel');
  expectStatus(await call('POST', `/games/${matchId}/join`, { token: users.cy.token, body: { team: 'A' } }), 410, 'join cancelled');
});
await check('unknown ids return 404, not a crash', async () => {
  expectStatus(await call('GET', '/games/not-an-id'), 404, 'bad id');
  expectStatus(await call('GET', '/games/64b7f0000000000000000000'), 404, 'missing id');
});

// Clean up: cancel every game the test players still host, so they don't stay on the map.
let tidied = 0;
for (const { token, id } of Object.values(users)) {
  const mine = await call('GET', '/games/mine', { token });
  for (const g of mine.data.games || []) {
    if (g.host.id === id && (await call('DELETE', `/games/${g.id}`, { token })).status === 200) tidied += 1;
  }
}

console.log(`\n${passed} passed, ${failed ? red(`${failed} failed`) : '0 failed'}`);
console.log(`Cancelled ${tidied} test game(s) so they don't stay on the map.`);
console.log('Test accounts use @pulse.test emails, so you can spot and delete them later.');
process.exit(failed ? 1 : 0);
