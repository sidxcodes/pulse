# PULSE

[![CI](https://github.com/sidxcodes/pulse/actions/workflows/ci.yml/badge.svg)](https://github.com/sidxcodes/pulse/actions/workflows/ci.yml)

**Players United for Leagues, Sports & Events**

*Find people playing near you, right now.*

PULSE is a web app that shows live and planned games on a map: cricket, football, badminton, PC gaming, chess and more. You can walk over and join a game that's happening now, put your own game on the map so others can join, book sessions at nearby clubs, and chat with your crew.

Built with the **MERN stack** (MongoDB, Express, React, Node.js), plus **Socket.io** for live updates and **Leaflet + OpenStreetMap** for the map. No paid API keys needed.

![The PULSE Explore page: a list of games beside a dark map of Mangaluru with live and scheduled game pins](docs/screenshots/02-explore-map.jpg)

---

## Screenshots

| | |
|---|---|
| ![Landing page with live games on a map](docs/screenshots/01-landing.jpg) | ![A live cricket game: host, time left, spots, age range and Join button](docs/screenshots/03-game-detail.jpg) |
| **Landing:** what's live near you, before you sign up | **Game:** spots left, allowed ages and the real ages playing |
| ![Team match lineup: Coastline FC vs Harbour United, pick a side](docs/screenshots/04-team-match.jpg) | ![Club page with bookable tennis sessions](docs/screenshots/05-club-booking.jpg) |
| **Team match:** pick a side, see both lineups | **Club:** book a session, reviews and club chat |
| ![Community chat for the cricket crew, with the leaderboard](docs/screenshots/06-group-chat.jpg) | ![Host a game form: playing now or schedule for later](docs/screenshots/07-host-a-game.jpg) |
| **Community:** live chat for every game, club and sport | **Host:** go live where you are, or schedule for later |
| ![Player profile with weekly goal ring, reliability and kudos](docs/screenshots/08-profile.jpg) | |
| **Profile:** weekly goal, reliability score and kudos | |

On a phone:

<p>
  <img src="docs/screenshots/09-phone-explore.jpg" alt="PULSE Explore map on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/10-phone-game.jpg" alt="Beach volleyball game on a phone" width="260">
</p>

---

## Features

**Find games**
- Live map with pulsing pins for games happening **right now**, outlined pins for scheduled games, and diamond pins for clubs
- Filter by sport, distance (2–50 km), level, game type, and **"fits my age"**
- Every game shows the allowed age range **and** the real age range of people playing (for example "Players aged 19–26")
- Tap a pin to see spots left, who's playing, and react, all without leaving the map

**Host games**
- **"I'm playing here"**: drop a live pin at your location so people nearby can come and join
- **Schedule for later**: pick a date and time; people see it on the map, react with emojis, and sign up
- **Team matches**: Team A vs Team B, players pick a side (lineup view with crests)
- Set max players, age range, level, tags (floodlights, gear provided…), cost per player and a note
- Host tools: add 30 minutes to a live game, cancel (all players are notified)

**Clubs**
- Nearby turfs, courts, gaming lounges, board cafés, pools and gyms, with ratings, price, hours and amenities
- Book club sessions by picking a date and time slot
- Reviews with star ratings, and a chat room for every club

**Community**
- Group chat for every game (only players can read it), every club, and every sport
- Real-time messages and "is typing…"
- Leaderboard of players with the most check-ins

**Trust and progress**
- **Check-in**: you can only check in when you're within 300 m of the game, so the app knows who actually showed up
- **Reliability score**: how often you show up to games you join
- **Kudos** after a game: Good sport, Skilled, On time, Great host
- Weekly goal ring (for example "2 of 3 games this week")
- Live notifications when people join your game, react, or send kudos

**Plans**
- Free plan: host up to 3 games at a time
- Pro plan (demo, no payment taken): unlimited hosting and a Pro badge

---

## Run it on your laptop (Windows)

### 1. Install once
- **Node.js 20.19 or newer** (LTS): https://nodejs.org

That's all. **MongoDB is optional**: if none is running on your laptop, PULSE starts its own built-in MongoDB in development (see [Database](#database)).

### 2. Install the project
Open a terminal in this folder (the one with this README) and run:

```bash
npm install
```

This installs everything for the root, `server` and `client` folders.

### 3. Start it

```bash
npm run dev
```

- App: **http://localhost:5173**
- API: http://localhost:5050

The **first** start downloads MongoDB (a few hundred MB, one time) for the built-in database, so give it a minute or two. After that it starts in seconds.

The first time the server connects to a database it creates demo data around Mangaluru: 12 clubs, 24 players and about 30 games (8 of them live right now).

**Demo login:** `demo@pulse.app` / `pulse123` (there's a button on the login page that fills it in).

### 4. Check that everything works

Keep `npm run dev` running, open a **second** terminal in the same folder and run:

```bash
npm run smoke
```

This runs 27 end-to-end checks against your running server: sign up, profiles, age limits, hosting, joining, live map updates over Socket.io, chat, reactions, check-in distance, kudos, team matches, free-plan limits, reviews, notifications and cancelling. Every line should show a green ✔.

Unit tests (no database needed):

```bash
npm test
```

---

## Database

The server picks a database in this order:

1. `MONGO_URI` from `server/.env` (default `mongodb://127.0.0.1:27017/pulse`, a normal local MongoDB install).
2. A built-in database another PULSE process already started (port 27018).
3. **Development only:** it starts its own built-in MongoDB on port 27018. Data is saved in `server/.data/` so it survives restarts.

Step 3 is skipped when `NODE_ENV=production`, when `LOCAL_DB=false`, or when `MONGO_URI` points to another machine (for example MongoDB Atlas), so a typo in your Atlas URI shows an error instead of quietly using a different database.

To use your own MongoDB (Community Server or a free [Atlas](https://www.mongodb.com/atlas) cluster):

```bash
copy server\.env.example server\.env
```

Then set `MONGO_URI` in `server\.env`. To wipe the built-in database, stop the server and delete the `server\.data` folder.

---

## Demo data in your own city

Live games only look "live" for an hour or two after they're created. To refresh them, or to move the demo to your city:

- In the app: when no games are nearby, the Explore page shows **"Add demo games around me"**.
- From the terminal:

```bash
npm run seed                    # around Mangaluru (DEMO_LAT / DEMO_LNG in server/.env)
npm run seed -- 19.0760 72.8777 # around any latitude / longitude (this one is Mumbai)
```

Re-seeding only replaces demo data. Real accounts and their games are never touched.

**Pins always land on dry ground.** Around Mangaluru, clubs and games sit in real neighbourhoods (Kadri, Bejai, Kankanady, Urwa…), with gully cricket at Nehru Maidan and beach volleyball on Panambur Beach. In any other city, demo spots are spread around the centre and then checked against the OpenStreetMap map: a spot on or within 40 m of the sea, a river or a lake moves to the closest dry place. This needs internet. Offline, the check is skipped and the seed still works. Set `DEMO_LAND_CHECK=false` in `server/.env` to turn it off.

---

## Production build

```bash
npm run build   # builds the React app into client/dist
npm start       # the Express server now serves the app and the API on one port (5050)
```

Before deploying, set `NODE_ENV=production`, a long random `JWT_SECRET`, your `MONGO_URI`, `CLIENT_ORIGIN` (your site's URL) and `ALLOW_DEMO_SEED=false` in `server/.env`. In production the built-in database is never used, so `MONGO_URI` must point to a real MongoDB.

---

## Project structure

```
pulse/
├── package.json            root scripts (dev, seed, smoke, build, start)
├── server/                 Express + MongoDB + Socket.io API
│   ├── src/
│   │   ├── index.js        starts HTTP server, sockets, connects DB, first-run demo data
│   │   ├── db.js           MongoDB connection with the built-in local database fallback
│   │   ├── app.js          Express app, routes, serves client/dist in production
│   │   ├── socket.js       real-time chat, typing, game updates
│   │   ├── realtime.js     broadcast helpers, notifications, chat room access rules
│   │   ├── models/         User, Club, Game, Message, Notification, Review, Kudos
│   │   ├── routes/         auth, users, clubs, games, community, notifications, demo
│   │   ├── seed/           demo data generator, plus the map check that keeps pins off water
│   │   └── utils/          geo maths, response shapes, validation helpers, sport list
│   ├── scripts/smoke.js    end-to-end test of the whole API
│   └── test/               unit tests (node --test)
└── client/                 React (Vite) app
    └── src/
        ├── pages/          Landing, Auth, Onboarding, Explore, GameDetail, HostGame,
        │                   Clubs, ClubDetail, Community, Profile, Plans
        ├── components/     MapView, GameCard, ClubCard, ChatPanel, SportArt, ErrorBoundary…
        ├── context/        Auth, Location, Realtime (Socket.io), Toasts
        ├── lib/            API client, sports list, formatting, geo and safe-redirect helpers
        └── styles/         design tokens and all CSS
```

## API overview

| Method | Endpoint | What it does |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Create account / log in (JWT) |
| GET | `/api/auth/me` | Current user |
| PATCH | `/api/users/me` | Update profile (age, sports, level, goals) |
| GET | `/api/users/:id` | Public profile, stats and upcoming games |
| GET | `/api/games?lat&lng&radiusKm&when&sport&age&skill&kind` | Games near a point (`when` = live, today, week, upcoming) |
| GET | `/api/games/pulse?lat&lng` | Counts of live games, games later today, clubs |
| POST | `/api/games` | Host a game (now or scheduled, open or team match) |
| POST | `/api/games/:id/join` · `/leave` · `/checkin` · `/react` · `/extend` · `/kudos` | Game actions |
| DELETE | `/api/games/:id` | Host cancels a game |
| GET | `/api/clubs?lat&lng&sport&q` · `/api/clubs/:id` | Nearby clubs, club detail with sessions and reviews |
| POST | `/api/clubs/:id/reviews` | Rate a club |
| GET | `/api/community/channels` · `/messages?room=` · `/leaderboard` | Chats and leaderboard |
| GET | `/api/notifications` | Your notifications |

Socket.io events: `game:upsert`, `game:removed`, `chat:new`, `chat:typing`, `notify`, `room:join`, `chat:send`.

---

## Notes

- **Location**: the browser asks for permission. If you say no, the map uses Mangaluru (or your last location). Check-in needs location so it can confirm you're at the spot.
- **Age**: users must be 16 or older. Other players see a game's age range, not your exact age on the game card.
- **Map tiles** come from OpenStreetMap's free tile servers, darkened with CSS to match the app. No key is needed, but OpenStreetMap's [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) is meant for light use. For a busy public site, use a tile provider (Stadia Maps, MapTiler, Thunderforest…) by setting `VITE_MAP_TILE_URL` and `VITE_MAP_TILE_ATTRIBUTION` in `client/.env` (see `client/.env.example`).
- **Fonts** are Clash Display and General Sans from Fontshare. Tiles and fonts both need internet.
