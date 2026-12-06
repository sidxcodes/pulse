import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Game, Club, User, Kudos } from '../models/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';
import { parseCenter, withinRadius, toPoint, fromPoint, distanceKm } from '../utils/geo.js';
import { GAME_POPULATE, serializeGame, gameStatus } from '../utils/serialize.js';
import { SPORT_IDS, REACTIONS, KUDOS_TYPES, GAME_TAGS, sportName } from '../utils/sports.js';
import { broadcastGame, notify } from '../realtime.js';
import { config } from '../config.js';

const router = Router();
const MIN = 60 * 1000;

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'is not a valid id');

async function loadGame(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Game not found');
  const game = await Game.findById(id);
  if (!game) throw new HttpError(404, 'Game not found');
  return game;
}

async function respondWithGame(res, gameId, center, status = 200, extra = {}) {
  const game = await Game.findById(gameId).populate(GAME_POPULATE);
  res.status(status).json({ game: serializeGame(game, center), ...extra });
}

const isPlayer = (game, userId) => game.players.some((p) => p.user.toString() === userId.toString());

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

router.get(
  '/pulse',
  asyncHandler(async (req, res) => {
    const center = parseCenter(req.query);
    const now = new Date();
    const area = center ? withinRadius('location', center, 30) : {};
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const [live, today, clubs] = await Promise.all([
      Game.countDocuments({ ...area, cancelled: false, startsAt: { $lte: now }, endsAt: { $gt: now } }),
      Game.countDocuments({ ...area, cancelled: false, startsAt: { $gt: now, $lte: endOfDay } }),
      Club.countDocuments(center ? withinRadius('location', center, 30) : {}),
    ]);
    res.json({ live, today, clubs });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const center = parseCenter(req.query);
    const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || 30, 1), 200);
    const filter = { cancelled: false, endsAt: { $gt: now } };
    if (center) Object.assign(filter, withinRadius('location', center, radiusKm));
    if (req.query.sport && SPORT_IDS.includes(req.query.sport)) filter.sport = req.query.sport;
    if (['open', 'match', 'session'].includes(req.query.kind)) filter.kind = req.query.kind;

    const when = req.query.when || 'all';
    if (when === 'live') filter.startsAt = { $lte: now };
    if (when === 'upcoming') filter.startsAt = { $gt: now };
    if (when === 'today') {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      filter.startsAt = { $lte: end };
    }
    if (when === 'week') filter.startsAt = { $lte: new Date(now.getTime() + 7 * 24 * 60 * MIN) };

    const age = Number(req.query.age);
    if (Number.isFinite(age) && age > 0) {
      filter.ageMin = { $lte: age };
      filter.ageMax = { $gte: age };
    }
    if (['beginner', 'intermediate', 'advanced'].includes(req.query.skill)) {
      filter.skill = { $in: [req.query.skill, 'any'] };
    }

    const games = await Game.find(filter).sort({ startsAt: 1 }).limit(200).populate(GAME_POPULATE);
    const out = games.map((g) => serializeGame(g, center));
    out.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
      if (a.status === 'live') return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
      return new Date(a.startsAt) - new Date(b.startsAt);
    });
    res.json({ games: out });
  })
);

router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const since = new Date(Date.now() - 3 * 24 * 60 * MIN);
    const games = await Game.find({
      cancelled: false,
      endsAt: { $gt: since },
      $or: [{ host: req.user._id }, { 'players.user': req.user._id }],
    })
      .sort({ startsAt: 1 })
      .limit(100)
      .populate(GAME_POPULATE);
    res.json({ games: games.map((g) => serializeGame(g, parseCenter(req.query))) });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const game = await loadGame(req.params.id);
    let myKudos = [];
    if (req.user) {
      const given = await Kudos.find({ from: req.user._id, game: game._id }).select('to type').lean();
      myKudos = given.map((k) => ({ to: k.to.toString(), type: k.type }));
    }
    await respondWithGame(res, game._id, parseCenter(req.query), 200, { myKudos });
  })
);

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

export const createSchema = z
  .object({
    title: z.string().trim().min(2).max(60).optional(),
    sport: z.enum(SPORT_IDS),
    kind: z.enum(['open', 'match']).default('open'),
    startNow: z.boolean().default(false),
    startsAt: z.coerce.date().optional(),
    durationMins: z.coerce.number().int().min(15).max(480).default(90),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    placeName: z.string().trim().max(80).optional(),
    clubId: objectId.optional(),
    maxPlayers: z.coerce.number().int().min(2).max(50).default(10),
    ageMin: z.coerce.number().int().min(16).max(99).default(16),
    ageMax: z.coerce.number().int().min(16).max(99).default(60),
    skill: z.enum(['any', 'beginner', 'intermediate', 'advanced']).default('any'),
    tags: z.array(z.enum(GAME_TAGS)).max(6).default([]),
    costPerHead: z.coerce.number().min(0).max(10000).default(0),
    notes: z.string().trim().max(280).optional(),
    teamA: z.string().trim().max(30).optional(),
    teamB: z.string().trim().max(30).optional(),
  })
  .refine((d) => d.ageMin <= d.ageMax, { message: 'Minimum age must be lower than maximum age', path: ['ageMin'] })
  .refine((d) => d.startNow || d.startsAt, { message: 'Pick a start time or choose "Playing now"', path: ['startsAt'] });

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const d = parse(createSchema, req.body);
    const now = new Date();

    if (req.user.plan !== 'pro') {
      const active = await Game.countDocuments({ host: req.user._id, cancelled: false, endsAt: { $gt: now } });
      if (active >= config.freeHostLimit) {
        throw new HttpError(
          403,
          `The free plan lets you host ${config.freeHostLimit} games at a time. Upgrade to Pro to host more.`
        );
      }
    }

    const startsAt = d.startNow ? now : d.startsAt;
    if (startsAt < new Date(now.getTime() - 5 * MIN)) throw new HttpError(400, 'Start time is in the past');
    if (startsAt > new Date(now.getTime() + 30 * 24 * 60 * MIN)) {
      throw new HttpError(400, 'You can schedule games up to 30 days ahead');
    }

    let club = null;
    if (d.clubId) {
      club = await Club.findById(d.clubId);
      if (!club) throw new HttpError(404, 'Club not found');
    }
    const point =
      d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : club ? fromPoint(club.location) : null;
    if (!point) throw new HttpError(400, 'Choose where you are playing on the map');

    const kindLabel = d.kind === 'match' ? 'match' : 'game';
    const game = await Game.create({
      host: req.user._id,
      title: d.title || `${sportName(d.sport)} ${kindLabel}`,
      sport: d.sport,
      kind: d.kind,
      startsAt,
      endsAt: new Date(startsAt.getTime() + d.durationMins * MIN),
      location: toPoint(point),
      placeName: d.placeName || club?.name || 'Pinned spot',
      club: club?._id,
      maxPlayers: d.kind === 'match' && d.maxPlayers % 2 ? d.maxPlayers + 1 : d.maxPlayers,
      players: [{ user: req.user._id, team: d.kind === 'match' ? 'A' : null }],
      ageMin: d.ageMin,
      ageMax: d.ageMax,
      skill: d.skill,
      tags: d.tags,
      costPerHead: d.costPerHead,
      notes: d.notes,
      teams: d.kind === 'match' ? { A: d.teamA || 'Team A', B: d.teamB || 'Team B' } : undefined,
    });

    await User.updateOne({ _id: req.user._id }, { $inc: { 'stats.hosted': 1 } });
    broadcastGame(game._id);
    await respondWithGame(res, game._id, point, 201);
  })
);

/* ------------------------------------------------------------------ */
/* Join / leave / check in                                             */
/* ------------------------------------------------------------------ */

router.post(
  '/:id/join',
  requireAuth,
  asyncHandler(async (req, res) => {
    const game = await loadGame(req.params.id);
    const status = gameStatus(game);
    if (status === 'cancelled') throw new HttpError(410, 'This game was cancelled');
    if (status === 'ended') throw new HttpError(410, 'This game has already ended');
    if (isPlayer(game, req.user._id)) throw new HttpError(409, "You're already in this game");

    const age = req.user.age;
    if (typeof age !== 'number') throw new HttpError(400, 'Add your age to your profile before joining games');
    if (age < game.ageMin || age > game.ageMax) {
      throw new HttpError(403, `This game is for players aged ${game.ageMin}–${game.ageMax}`);
    }

    let team = null;
    if (game.kind === 'match') {
      team = parse(z.object({ team: z.enum(['A', 'B']) }), req.body).team;
      const cap = Math.ceil(game.maxPlayers / 2);
      if (game.players.filter((p) => p.team === team).length >= cap) {
        throw new HttpError(409, `${game.teams?.[team] || `Team ${team}`} is full. Try the other side.`);
      }
    }

    // Atomic guard so two people can't take the last spot at once.
    const updated = await Game.findOneAndUpdate(
      {
        _id: game._id,
        'players.user': { $ne: req.user._id },
        $expr: { $lt: [{ $size: '$players' }, '$maxPlayers'] },
      },
      { $push: { players: { user: req.user._id, team } } },
      { new: true }
    );
    if (!updated) throw new HttpError(409, 'This game is full');

    notify(game.host, {
      type: 'join',
      text: `${req.user.name} joined ${game.title}`,
      link: `/games/${game._id}`,
      actor: req.user._id,
    });
    broadcastGame(game._id);
    await respondWithGame(res, game._id, parseCenter(req.query));
  })
);

router.post(
  '/:id/leave',
  requireAuth,
  asyncHandler(async (req, res) => {
    const game = await loadGame(req.params.id);
    if (game.host.equals(req.user._id)) throw new HttpError(400, "Hosts can't leave. Cancel the game instead.");
    if (!isPlayer(game, req.user._id)) throw new HttpError(400, "You're not in this game");
    await Game.updateOne({ _id: game._id }, { $pull: { players: { user: req.user._id } } });
    notify(game.host, {
      type: 'leave',
      text: `${req.user.name} left ${game.title}`,
      link: `/games/${game._id}`,
      actor: req.user._id,
    });
    broadcastGame(game._id);
    await respondWithGame(res, game._id, parseCenter(req.query));
  })
);

router.post(
  '/:id/checkin',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { lat, lng } = parse(
      z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }),
      req.body
    );
    const game = await loadGame(req.params.id);
    const me = game.players.find((p) => p.user.toString() === req.user._id.toString());
    if (!me) throw new HttpError(400, 'Join the game before checking in');
    if (me.checkedIn) throw new HttpError(409, "You're already checked in");

    const now = Date.now();
    if (game.cancelled) throw new HttpError(410, 'This game was cancelled');
    if (now < game.startsAt.getTime() - 30 * MIN) throw new HttpError(400, 'Check-in opens 30 minutes before start');
    if (now > game.endsAt.getTime()) throw new HttpError(400, 'This game has ended');

    const away = distanceKm({ lat, lng }, fromPoint(game.location)) * 1000;
    if (away > config.checkinRadiusM) {
      throw new HttpError(
        400,
        `You're about ${Math.round(away)} m away. Get within ${config.checkinRadiusM} m of the spot to check in.`
      );
    }

    await Game.updateOne(
      { _id: game._id, 'players.user': req.user._id },
      { $set: { 'players.$.checkedIn': true, 'players.$.checkedInAt': new Date() } }
    );
    await User.updateOne({ _id: req.user._id }, { $inc: { 'stats.checkIns': 1 } });
    broadcastGame(game._id);
    await respondWithGame(res, game._id, { lat, lng });
  })
);

/* ------------------------------------------------------------------ */
/* Reactions, host tools, kudos                                        */
/* ------------------------------------------------------------------ */

router.post(
  '/:id/react',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { emoji } = parse(z.object({ emoji: z.enum(REACTIONS) }), req.body);
    const game = await loadGame(req.params.id);
    if (game.cancelled) throw new HttpError(410, 'This game was cancelled');

    const has = game.reactions.some((r) => r.user.toString() === req.user._id.toString() && r.emoji === emoji);
    if (has) {
      await Game.updateOne({ _id: game._id }, { $pull: { reactions: { user: req.user._id, emoji } } });
    } else {
      await Game.updateOne({ _id: game._id }, { $push: { reactions: { user: req.user._id, emoji } } });
      notify(game.host, {
        type: 'reaction',
        text: `${req.user.name} reacted ${emoji} to ${game.title}`,
        link: `/games/${game._id}`,
        actor: req.user._id,
      });
    }
    broadcastGame(game._id);
    await respondWithGame(res, game._id, parseCenter(req.query));
  })
);

router.post(
  '/:id/extend',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { minutes } = parse(z.object({ minutes: z.coerce.number().int().min(15).max(120) }), req.body);
    const game = await loadGame(req.params.id);
    if (!game.host.equals(req.user._id)) throw new HttpError(403, 'Only the host can change the time');
    if (['ended', 'cancelled'].includes(gameStatus(game))) throw new HttpError(400, 'This game is over');
    const newEnd = new Date(game.endsAt.getTime() + minutes * MIN);
    if (newEnd - game.startsAt > 12 * 60 * MIN) throw new HttpError(400, 'Games can run for 12 hours at most');
    game.endsAt = newEnd;
    await game.save();
    broadcastGame(game._id);
    await respondWithGame(res, game._id, parseCenter(req.query));
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const game = await loadGame(req.params.id);
    if (!game.host.equals(req.user._id)) throw new HttpError(403, 'Only the host can cancel this game');
    if (game.cancelled) return res.json({ ok: true });
    game.cancelled = true;
    await game.save();
    for (const p of game.players) {
      notify(p.user, {
        type: 'cancelled',
        text: `${game.title} was cancelled by the host`,
        link: `/games/${game._id}`,
        actor: req.user._id,
      });
    }
    broadcastGame(game._id);
    res.json({ ok: true });
  })
);

router.post(
  '/:id/kudos',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { to, type } = parse(z.object({ to: objectId, type: z.enum(KUDOS_TYPES) }), req.body);
    const game = await loadGame(req.params.id);
    if (Date.now() < game.startsAt.getTime()) throw new HttpError(400, 'You can give kudos once the game starts');
    if (to === req.user._id.toString()) throw new HttpError(400, "You can't give kudos to yourself");
    if (!isPlayer(game, req.user._id)) throw new HttpError(403, 'Only players in this game can give kudos');
    if (!isPlayer(game, to)) throw new HttpError(400, 'That player was not in this game');
    if (type === 'great_host' && game.host.toString() !== to) throw new HttpError(400, '"Great host" is only for the host');

    try {
      await Kudos.create({ from: req.user._id, to, game: game._id, type });
    } catch (e) {
      if (e?.code === 11000) throw new HttpError(409, 'You already gave this player kudos for this game');
      throw e;
    }
    await User.updateOne({ _id: to }, { $inc: { [`kudos.${type}`]: 1 } });
    const labels = { good_sport: 'Good sport', skilled: 'Skilled', on_time: 'On time', great_host: 'Great host' };
    notify(to, {
      type: 'kudos',
      text: `${req.user.name} gave you "${labels[type]}" kudos for ${game.title}`,
      link: `/u/${to}`,
      actor: req.user._id,
    });
    res.status(201).json({ ok: true, kudos: { to, type } });
  })
);

export default router;
