import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User, Club, Game, Message, Review, Kudos, Notification } from '../models/index.js';
import { toPoint, distanceKm } from '../utils/geo.js';
import { config } from '../config.js';
import { REACTIONS } from '../utils/sports.js';
import { createLandCheck } from './land.js';

export const DEMO_ACCOUNT = { email: 'demo@pulse.app', password: 'pulse123', name: 'Demo Player' };

const MIN = 60 * 1000;

/** Deterministic random numbers so every seed looks the same. */
function rng(seed = 42) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const offset = (center, eastKm, northKm) => ({
  lat: center.lat + northKm / 110.574,
  lng: center.lng + eastKm / (111.32 * Math.cos((center.lat * Math.PI) / 180)),
});

// Real places in Mangaluru (from OpenStreetMap), used when the demo is seeded around the city.
const MANGALURU = { lat: 12.8698, lng: 74.843 };
const GENERIC_AREAS = [
  'North side', 'Old town', 'Riverside', 'Market area', 'East end', 'Lakeside', 'Station road', 'Uptown',
  'West end', 'Hill view', 'Harbour side', 'Central',
];

const CLUBS = [
  { name: 'Westline Turf Club', mangaluru: [12.9110, 74.8365, 'Kottara'], type: 'turf', sports: ['football', 'cricket'], at: [1.1, 0.9], price: 1200, hours: '5 AM – 12 AM', amenities: ['Floodlights', 'Changing rooms', 'Parking', 'Drinking water'], about: 'Five-a-side and seven-a-side turf with floodlights for late games. Box cricket on weekends.', verified: true },
  { name: 'Shoreline Cricket Nets', mangaluru: [12.8892, 74.8325, 'Urwa'], type: 'ground', sports: ['cricket'], at: [-2.2, 1.6], price: 600, hours: '6 AM – 9 PM', amenities: ['Bowling machine', 'Turf wickets', 'Parking'], about: 'Four practice nets and a full ground for weekend leather-ball matches.', verified: true },
  { name: 'Smashpoint Badminton Centre', mangaluru: [12.8958, 74.8418, 'Bejai'], type: 'court', sports: ['badminton', 'table-tennis'], at: [0.4, -1.3], price: 400, hours: '6 AM – 11 PM', amenities: ['Wooden courts', 'AC hall', 'Racket rental'], about: 'Six wooden badminton courts and two table tennis tables in an air-conditioned hall.', verified: true },
  { name: 'Hoopyard Courts', mangaluru: [12.8647, 74.8600, 'Kankanady'], type: 'court', sports: ['basketball', 'volleyball'], at: [2.6, -0.4], price: 300, hours: '6 AM – 10 PM', amenities: ['Outdoor court', 'Floodlights', 'Water cooler'], about: 'Full-size outdoor basketball court with a volleyball court next door.' },
  { name: 'Clayline Tennis Academy', mangaluru: [12.8606, 74.8481, 'Attavar'], type: 'academy', sports: ['tennis', 'pickleball'], at: [-1.0, -2.4], price: 700, hours: '6 AM – 9 PM', amenities: ['Coaching', 'Ball machine', 'Pro shop'], about: 'Three hard courts and two pickleball courts. Match play sessions every weekend.', verified: true },
  { name: 'Nexus Gaming Lounge', mangaluru: [12.8691, 74.8434, 'Hampankatta'], type: 'gaming_lounge', sports: ['valorant', 'cs2', 'ea-fc', 'bgmi'], at: [0.2, 0.3], price: 120, hours: '10 AM – 2 AM', amenities: ['240 Hz monitors', 'PS5 bays', 'Snacks', 'Fibre internet'], about: '30 high-end PCs and six PS5 bays. Weekly scrims and LAN nights.', verified: true },
  { name: 'Respawn PC Arena', mangaluru: [12.8897, 74.8501, 'Kadri'], type: 'gaming_lounge', sports: ['valorant', 'bgmi', 'cs2'], at: [3.4, 2.2], price: 100, hours: '11 AM – 1 AM', amenities: ['RTX rigs', 'Tournament stage', 'AC'], about: 'Competitive gaming arena with a stage for local tournaments.' },
  { name: 'Pawn & Striker Board Café', mangaluru: [12.8711, 74.8491, 'Falnir'], type: 'board_cafe', sports: ['chess', 'carrom'], at: [-0.7, 0.6], price: 100, hours: '11 AM – 11 PM', amenities: ['Chess clocks', 'Carrom boards', 'Café'], about: 'Board games, strong coffee and a blitz night every Friday.' },
  { name: 'Ironworks Fitness Studio', mangaluru: [12.8722, 74.8555, 'Bendoor'], type: 'gym', sports: ['fitness', 'running'], at: [1.8, -2.0], price: 250, hours: '5 AM – 10 PM', amenities: ['Free weights', 'Group classes', 'Showers'], about: 'Strength floor, HIIT classes and a Sunday run club that starts at the door.' },
  { name: 'Riverside Sports Club', mangaluru: [12.8884, 74.8374, 'Ladyhill'], type: 'court', sports: ['badminton', 'basketball', 'fitness'], at: [-2.8, -0.8], price: 350, hours: '6 AM – 10 PM', amenities: ['Indoor courts', 'Lockers', 'Parking'], about: 'Multi-sport club with indoor courts and a members lounge.' },
  { name: 'Bluewave Aquatics', mangaluru: [12.9083, 74.8424, 'Derebail'], type: 'pool', sports: ['swimming'], at: [-1.6, 3.1], price: 200, hours: '6 AM – 8 PM', amenities: ['25 m pool', 'Lifeguard', 'Lockers'], about: 'Eight-lane 25 m pool with lap swim and squad sessions.' },
  { name: 'Coastline Kabaddi Mats', mangaluru: [12.8468, 74.8430, 'Bolar'], type: 'ground', sports: ['kabaddi', 'volleyball'], at: [4.2, -1.5], price: 0, hours: '5 AM – 9 PM', amenities: ['Synthetic mats', 'Free entry'], about: 'Community mats for kabaddi practice every evening.' },
];

const PEOPLE = [
  ['Arjun Shetty', 23, ['cricket', 'football'], 'advanced'], ['Priya Nayak', 21, ['badminton', 'tennis'], 'intermediate'],
  ['Rahul Kamath', 26, ['football', 'fitness'], 'intermediate'], ['Sneha Rao', 24, ['badminton', 'running'], 'advanced'],
  ['Karthik Bhat', 19, ['valorant', 'cs2'], 'advanced'], ['Ananya Pai', 22, ['chess', 'carrom'], 'intermediate'],
  ['Rohan D’Souza', 28, ['basketball', 'volleyball'], 'advanced'], ['Meera Shenoy', 30, ['tennis', 'pickleball'], 'intermediate'],
  ['Vikram Hegde', 34, ['cricket'], 'advanced'], ['Divya Kini', 20, ['bgmi', 'valorant'], 'intermediate'],
  ['Nikhil Prabhu', 25, ['football', 'kabaddi'], 'intermediate'], ['Aisha Fernandes', 27, ['running', 'swimming'], 'advanced'],
  ['Pranav Acharya', 18, ['ea-fc', 'football'], 'beginner'], ['Kavya Rai', 23, ['volleyball', 'badminton'], 'beginner'],
  ['Sameer Khan', 31, ['cricket', 'fitness'], 'intermediate'], ['Tanvi Poojary', 22, ['basketball', 'running'], 'beginner'],
  ['Aditya Mallya', 29, ['table-tennis', 'chess'], 'advanced'], ['Neha Salian', 26, ['fitness', 'swimming'], 'intermediate'],
  ['Imran Sheikh', 24, ['cs2', 'valorant'], 'intermediate'], ['Shreya Bangera', 20, ['badminton', 'pickleball'], 'beginner'],
  ['Varun Alva', 33, ['tennis', 'running'], 'advanced'], ['Pooja Suvarna', 25, ['carrom', 'chess'], 'beginner'],
  ['Farhan Ali', 21, ['football', 'cricket'], 'intermediate'], ['Ishaan Kotian', 41, ['swimming', 'fitness'], 'intermediate'],
];

const CHAT_LINES = {
  cricket: ['Anyone up for box cricket tonight at Westline?', 'We need 2 more for Sunday’s leather-ball game', 'Bringing a new tennis ball, the old one is done 😂', 'Nets are free after 6 today'],
  football: ['5-a-side at 8, still 3 spots open', 'Who left their shin pads at the turf yesterday?', 'Let’s keep teams mixed today, no stacking', 'Rain check? Looks clear on my side'],
  badminton: ['Court 3 is booked from 7–8, doubles anyone?', 'Got a spare racket if someone needs one', 'Beginner-friendly game on Saturday morning'],
  valorant: ['Need a 5th for ranked, Gold+', 'Scrims at Nexus Friday 9 PM, sign up in the game card', 'GGs last night, that clutch was clean'],
  basketball: ['3v3 runs at Hoopyard every evening from 6', 'New hoop nets are up 🔥'],
  running: ['Sunday 5K from Ironworks, easy pace, everyone welcome', 'Did 10K this morning, legs are gone'],
  chess: ['Blitz night Friday at Pawn & Striker, 3+2', 'Who wants to study endgames together?'],
};

const GAME_CHAT = ['On my way, 10 mins', 'Who’s bringing the ball?', 'Parking is full, use the side lane', 'Great game everyone 🙌', 'Teams sorted, see you there'];

function atLocalTime(dayOffset, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export async function clearDemo() {
  const demoGames = await Game.find({ demo: true }).select('_id');
  const demoUsers = await User.find({ demo: true }).select('_id');
  await Promise.all([
    Kudos.deleteMany({ game: { $in: demoGames.map((g) => g._id) } }),
    Notification.deleteMany({ actor: { $in: demoUsers.map((u) => u._id) } }),
    Message.deleteMany({ demo: true }),
    Review.deleteMany({ demo: true }),
  ]);
  await Promise.all([Game.deleteMany({ demo: true }), Club.deleteMany({ demo: true }), User.deleteMany({ demo: true })]);
}

export async function ensureDemoAccount() {
  let user = await User.findOne({ email: DEMO_ACCOUNT.email });
  if (!user) {
    user = await User.create({
      name: DEMO_ACCOUNT.name,
      email: DEMO_ACCOUNT.email,
      passwordHash: await bcrypt.hash(DEMO_ACCOUNT.password, 10),
      age: 22,
      city: 'Mangaluru',
      bio: 'Weekend cricketer, weekday badminton.',
      sports: ['cricket', 'football', 'badminton', 'valorant'],
      skill: 'intermediate',
      goals: ['Play weekly', 'Build stamina'],
      weeklyGoal: 3,
      avatarHue: 75,
      onboarded: true,
    });
  }
  return user;
}

/**
 * Creates demo clubs, players, live games, scheduled games, team matches and club sessions
 * around `center`. Safe to run again: old demo data is removed first.
 */
export async function seedDemo(center = config.demoCenter, { activeUserId, landCheck, log = console.log } = {}) {
  const rand = rng(7);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const shuffle = (arr) => [...arr].sort(() => rand() - 0.5);

  // Mangaluru gets real neighbourhoods and spots. Anywhere else gets generic names and spots
  // spread around the centre. Either way, every spot is checked against the map so no pin
  // ends up in the sea, a river or a lake.
  const nearDefault = distanceKm(center, MANGALURU) < 40;
  const realSpots = distanceKm(center, MANGALURU) < 5;
  const land = landCheck === undefined ? (config.demoLandCheck ? createLandCheck({ log }) : null) : landCheck;
  let movedOffWater = 0;
  const place = async (point) => {
    if (!land) return point;
    const r = await land.toLand(point, { towards: center });
    if (r.moved) movedOffWater += 1;
    return r.point;
  };

  // Work out every spot first (this reads the map), then swap the old demo data for the new.
  const clubSpots = [];
  for (const c of CLUBS) {
    clubSpots.push(await place(realSpots ? { lat: c.mangaluru[0], lng: c.mangaluru[1] } : offset(center, c.at[0], c.at[1])));
  }
  const cricketSpot = await place(realSpots ? { lat: 12.8621, lng: 74.8385 } : offset(center, -1.4, 0.2));
  const volleySpot = await place(realSpots ? { lat: 12.9361, lng: 74.805 } : offset(center, -3.6, 0.9));

  await clearDemo();

  // Players
  const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 6);
  const users = await User.insertMany(
    PEOPLE.map(([name, age, sports, skill], i) => ({
      name,
      email: `demo.player${i + 1}@pulse.app`,
      passwordHash,
      age,
      sports,
      skill,
      city: nearDefault ? 'Mangaluru' : '',
      avatarHue: Math.floor(rand() * 360),
      onboarded: true,
      plan: i % 5 === 0 ? 'pro' : 'free',
      stats: { checkIns: 3 + Math.floor(rand() * 40), hosted: Math.floor(rand() * 8) },
      kudos: {
        good_sport: Math.floor(rand() * 20),
        skilled: Math.floor(rand() * 15),
        on_time: Math.floor(rand() * 18),
        great_host: Math.floor(rand() * 6),
      },
      demo: true,
    }))
  );
  const playersFor = (sport) => users.filter((u) => u.sports.includes(sport));

  // Clubs
  const clubs = await Club.insertMany(
    CLUBS.map((c, i) => {
      const area = realSpots ? c.mangaluru[2] : GENERIC_AREAS[i % GENERIC_AREAS.length];
      return {
        name: c.name,
        type: c.type,
        sports: c.sports,
        area,
        address: `${area}${nearDefault ? ', Mangaluru' : ''}`,
        location: toPoint(clubSpots[i]),
        pricePerHour: c.price,
        openHours: c.hours,
        amenities: c.amenities,
        about: c.about,
        verified: !!c.verified,
        demo: true,
      };
    })
  );
  const club = (name) => clubs.find((c) => c.name === name);

  // Reviews -> ratings
  const reviewTexts = ['Great surface and lights.', 'Friendly crowd, easy to find a game.', 'Clean and well run.', 'Good value for money.', 'Gets busy after 7, book early.'];
  const reviews = [];
  for (const c of clubs) {
    for (const u of shuffle(users).slice(0, 3)) {
      reviews.push({ club: c._id, user: u._id, rating: 4 + (rand() > 0.6 ? 1 : 0) - (rand() > 0.9 ? 1 : 0), text: pick(reviewTexts), demo: true });
    }
  }
  await Review.insertMany(reviews);
  for (const c of clubs) {
    const rs = reviews.filter((r) => r.club.equals(c._id));
    c.rating = rs.reduce((s, r) => s + r.rating, 0) / rs.length;
    c.ratingCount = rs.length + Math.floor(rand() * 180);
    await c.save();
  }

  const now = Date.now();
  const games = [];

  const makeGame = ({ host, title, sport, kind = 'open', startsAt, mins, spot, clubDoc, placeName, maxPlayers, fill, ageMin = 16, ageMax = 60, skill = 'any', tags = [], cost = 0, notes, teams, featured = false }) => {
    const pool = shuffle(playersFor(sport).length >= 3 ? playersFor(sport) : users).filter((u) => !u._id.equals(host._id));
    const count = Math.min(fill, maxPlayers - 1, pool.length);
    const others = pool.filter((u) => u.age >= ageMin && u.age <= ageMax).slice(0, count);
    const players = [{ user: host._id, team: kind === 'match' ? 'A' : null, checkedIn: startsAt.getTime() <= now }];
    others.forEach((u, i) =>
      players.push({ user: u._id, team: kind === 'match' ? (i % 2 ? 'A' : 'B') : null, checkedIn: startsAt.getTime() <= now && rand() > 0.3 })
    );
    const reactors = shuffle(users).slice(0, Math.floor(rand() * 6));
    const location = clubDoc ? clubDoc.location : toPoint(spot);
    games.push({
      host: host._id,
      title,
      sport,
      kind,
      startsAt,
      endsAt: new Date(startsAt.getTime() + mins * MIN),
      location,
      placeName: placeName || clubDoc?.name,
      club: clubDoc?._id,
      maxPlayers,
      players,
      ageMin,
      ageMax,
      skill,
      tags,
      costPerHead: cost,
      notes,
      teams,
      featured,
      reactions: reactors.map((u) => ({ user: u._id, emoji: pick(REACTIONS) })),
      demo: true,
    });
  };

  const u = (name) => users.find((x) => x.name.startsWith(name));
  const ago = (m) => new Date(now - m * MIN);

  // Happening right now
  makeGame({ host: u('Arjun'), title: 'Gully cricket, tennis ball', sport: 'cricket', startsAt: ago(25), mins: 120, spot: cricketSpot, placeName: realSpots ? 'Nehru Maidan' : 'Open ground behind the stadium', maxPlayers: 14, fill: 9, ageMin: 18, ageMax: 35, tags: ['Free entry', 'Bring your own gear'], notes: 'Tennis ball, 6 overs a side. Just turn up.' });
  makeGame({ host: u('Rahul'), title: '5-a-side under lights', sport: 'football', startsAt: ago(15), mins: 90, clubDoc: club('Westline Turf Club'), maxPlayers: 10, fill: 7, ageMin: 18, ageMax: 40, skill: 'intermediate', tags: ['Floodlights', 'Split the cost'], cost: 120 });
  makeGame({ host: u('Priya'), title: 'Doubles, any level', sport: 'badminton', startsAt: ago(10), mins: 60, clubDoc: club('Smashpoint Badminton Centre'), maxPlayers: 4, fill: 2, ageMin: 16, ageMax: 30, tags: ['Beginner friendly', 'Gear provided'], cost: 100 });
  makeGame({ host: u('Rohan'), title: '3v3 runs', sport: 'basketball', startsAt: ago(30), mins: 90, clubDoc: club('Hoopyard Courts'), maxPlayers: 6, fill: 4, ageMin: 18, ageMax: 32, skill: 'advanced', tags: ['Competitive'] });
  makeGame({ host: u('Karthik'), title: 'Ranked 5-stack, Gold+', sport: 'valorant', startsAt: ago(5), mins: 150, clubDoc: club('Nexus Gaming Lounge'), maxPlayers: 5, fill: 3, ageMin: 18, ageMax: 28, skill: 'advanced', tags: ['Competitive'], cost: 120 });
  makeGame({ host: u('Ananya'), title: 'Blitz 3+2 table', sport: 'chess', startsAt: ago(40), mins: 120, clubDoc: club('Pawn & Striker Board Café'), maxPlayers: 8, fill: 4, tags: ['Beginner friendly'] });
  makeGame({ host: u('Kavya'), title: realSpots ? 'Beach volleyball' : 'Volleyball in the park', sport: 'volleyball', startsAt: ago(20), mins: 90, spot: volleySpot, placeName: realSpots ? 'Panambur Beach' : 'Park court', maxPlayers: 12, fill: 6, tags: ['Free entry', 'Beginner friendly'] });
  makeGame({ host: u('Imran'), title: 'CS2 wingman, chill', sport: 'cs2', startsAt: ago(12), mins: 120, clubDoc: club('Respawn PC Arena'), maxPlayers: 4, fill: 2, ageMin: 18, ageMax: 30, cost: 100 });

  // Scheduled, open to join
  makeGame({ host: u('Sneha'), title: 'Sunday easy 5K', sport: 'running', startsAt: atLocalTime(1, 6, 30), mins: 60, clubDoc: club('Ironworks Fitness Studio'), maxPlayers: 25, fill: 11, tags: ['Free entry', 'Beginner friendly'], notes: 'Conversational pace. We wait for everyone at the turnaround.' });
  makeGame({ host: u('Vikram'), title: 'Leather-ball practice', sport: 'cricket', startsAt: atLocalTime(1, 7), mins: 150, clubDoc: club('Shoreline Cricket Nets'), maxPlayers: 16, fill: 8, ageMin: 18, ageMax: 45, skill: 'intermediate', tags: ['Gear provided', 'Split the cost'], cost: 150 });
  makeGame({ host: u('Nikhil'), title: 'Evening kabaddi practice', sport: 'kabaddi', startsAt: atLocalTime(1, 17, 30), mins: 90, clubDoc: club('Coastline Kabaddi Mats'), maxPlayers: 14, fill: 6, tags: ['Free entry'] });
  makeGame({ host: u('Divya'), title: 'BGMI custom rooms', sport: 'bgmi', startsAt: atLocalTime(1, 21), mins: 120, clubDoc: club('Respawn PC Arena'), maxPlayers: 16, fill: 7, ageMin: 18, ageMax: 26, tags: ['Competitive'] });
  makeGame({ host: u('Aditya'), title: 'Table tennis ladder', sport: 'table-tennis', startsAt: atLocalTime(2, 18), mins: 120, clubDoc: club('Smashpoint Badminton Centre'), maxPlayers: 8, fill: 3, skill: 'intermediate', cost: 80 });
  makeGame({ host: u('Pooja'), title: 'Carrom doubles night', sport: 'carrom', startsAt: atLocalTime(2, 19, 30), mins: 120, clubDoc: club('Pawn & Striker Board Café'), maxPlayers: 8, fill: 3, tags: ['Beginner friendly'] });
  makeGame({ host: u('Aisha'), title: 'Lap swim squad', sport: 'swimming', startsAt: atLocalTime(3, 6), mins: 60, clubDoc: club('Bluewave Aquatics'), maxPlayers: 10, fill: 4, skill: 'intermediate', cost: 200 });
  makeGame({ host: u('Tanvi'), title: 'Evening hoops, all levels', sport: 'basketball', startsAt: atLocalTime(3, 17), mins: 90, clubDoc: club('Riverside Sports Club'), maxPlayers: 10, fill: 4, tags: ['Beginner friendly'] });

  // Team matches
  makeGame({ host: u('Farhan'), title: 'Coastline FC vs Harbour United', sport: 'football', kind: 'match', startsAt: atLocalTime(2, 19), mins: 90, clubDoc: club('Westline Turf Club'), maxPlayers: 14, fill: 9, ageMin: 18, ageMax: 35, skill: 'intermediate', tags: ['Floodlights', 'Competitive'], cost: 150, teams: { A: 'Coastline FC', B: 'Harbour United' }, featured: true });
  makeGame({ host: u('Sameer'), title: 'Strikers XI vs Night Owls', sport: 'cricket', kind: 'match', startsAt: atLocalTime(4, 16), mins: 180, clubDoc: club('Shoreline Cricket Nets'), maxPlayers: 22, fill: 14, ageMin: 18, ageMax: 45, tags: ['Gear provided'], cost: 200, teams: { A: 'Strikers XI', B: 'Night Owls' } });
  makeGame({ host: u('Pranav'), title: 'EA FC 1v1 knockout', sport: 'ea-fc', kind: 'match', startsAt: atLocalTime(3, 20), mins: 120, clubDoc: club('Nexus Gaming Lounge'), maxPlayers: 8, fill: 4, ageMin: 16, ageMax: 30, tags: ['Competitive'], cost: 120, teams: { A: 'Blue bracket', B: 'Red bracket' } });

  // Bookable club sessions
  const sessions = [
    ['Clayline Tennis Academy', 'tennis', 'Tennis match play', [[1, 10], [1, 12], [2, 10]], 8, 'any', 350, true],
    ['Clayline Tennis Academy', 'pickleball', 'Pickleball social', [[2, 17], [4, 17]], 8, 'beginner', 250, false],
    ['Smashpoint Badminton Centre', 'badminton', 'Intermediate doubles', [[1, 19], [3, 19]], 8, 'intermediate', 150, false],
    ['Nexus Gaming Lounge', 'valorant', 'Friday scrims', [[4, 21]], 10, 'advanced', 200, false],
    ['Ironworks Fitness Studio', 'fitness', 'HIIT 45', [[1, 7], [2, 7], [3, 7]], 15, 'any', 250, false],
    ['Riverside Sports Club', 'badminton', 'Beginner clinic', [[2, 8]], 12, 'beginner', 200, false],
    ['Bluewave Aquatics', 'swimming', 'Learn to swim, adults', [[5, 7]], 8, 'beginner', 300, false],
  ];
  for (const [clubName, sport, title, slots, max, skill, cost, featured] of sessions) {
    const host = pick(playersFor(sport).length ? playersFor(sport) : users);
    for (const [day, hour] of slots) {
      makeGame({ host, title, sport, kind: 'session', startsAt: atLocalTime(day, hour), mins: 90, clubDoc: club(clubName), maxPlayers: max, fill: Math.floor(rand() * (max - 2)) + 1, skill, cost, featured, tags: ['Gear provided'] });
    }
  }

  const insertedGames = await Game.insertMany(games);

  // The person who asked for demo data gets a seat in one upcoming game so their chat list is not empty.
  if (activeUserId) {
    const target = insertedGames.find((g) => g.title === 'Sunday easy 5K');
    if (target && !target.players.some((p) => p.user.equals(activeUserId))) {
      target.players.push({ user: activeUserId });
      await target.save();
    }
  }

  // Chat history
  const msgs = [];
  let t = now - 6 * 60 * MIN;
  for (const [sport, lines] of Object.entries(CHAT_LINES)) {
    const crew = playersFor(sport).length ? playersFor(sport) : users;
    for (const text of lines) {
      t += 7 * MIN;
      msgs.push({ room: `sport:${sport}`, user: pick(crew)._id, text, demo: true, createdAt: new Date(t), updatedAt: new Date(t) });
    }
  }
  for (const g of insertedGames.slice(0, 10)) {
    for (const text of shuffle(GAME_CHAT).slice(0, 3)) {
      t += 3 * MIN;
      const author = pick(g.players);
      msgs.push({ room: `game:${g._id}`, user: author.user, text, demo: true, createdAt: new Date(t), updatedAt: new Date(t) });
    }
  }
  await Message.insertMany(msgs, { timestamps: false });

  if (movedOffWater) log(`[pulse] Moved ${movedOffWater} demo spot(s) off water onto dry land.`);
  return { clubs: clubs.length, players: users.length, games: insertedGames.length, messages: msgs.length, movedOffWater };
}
