import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Message, Game, Club, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';
import { SPORTS, sportName, KUDOS_TYPES } from '../utils/sports.js';
import { serializeMessage, gameStatus } from '../utils/serialize.js';
import { userBrief } from '../models/User.js';
import { canAccessRoom, emitToRoom } from '../realtime.js';

const router = Router();

async function lastMessages(rooms) {
  if (!rooms.length) return new Map();
  const rows = await Message.aggregate([
    { $match: { room: { $in: rooms } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$room', text: { $first: '$text' }, createdAt: { $first: '$createdAt' }, user: { $first: '$user' } } },
    { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'author' } },
  ]);
  return new Map(
    rows.map((r) => [r._id, { text: r.text, createdAt: r.createdAt, author: r.author?.[0]?.name || 'Player' }])
  );
}

/** Human title for a room, used for headers and the channel list. */
export async function roomInfo(room) {
  const [type, id] = String(room).split(':');
  if (type === 'sport') {
    const sport = SPORTS.find((s) => s.id === id);
    if (!sport) return null;
    return { room, kind: 'sport', sport: id, title: `${sport.name} crew`, subtitle: 'Everyone nearby who plays' };
  }
  if (!mongoose.isValidObjectId(id)) return null;
  if (type === 'club') {
    const club = await Club.findById(id).select('name area sports');
    if (!club) return null;
    return { room, kind: 'club', clubId: id, sport: club.sports?.[0], title: club.name, subtitle: club.area || 'Club chat' };
  }
  if (type === 'game') {
    const game = await Game.findById(id).select('title sport startsAt endsAt cancelled placeName');
    if (!game) return null;
    return {
      room,
      kind: 'game',
      gameId: id,
      sport: game.sport,
      title: game.title,
      subtitle: game.placeName,
      status: gameStatus(game),
      startsAt: game.startsAt,
      endsAt: game.endsAt,
    };
  }
  return null;
}

router.get(
  '/channels',
  requireAuth,
  asyncHandler(async (req, res) => {
    const me = req.user;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const myGames = await Game.find({
      cancelled: false,
      endsAt: { $gt: since },
      $or: [{ host: me._id }, { 'players.user': me._id }],
    })
      .sort({ startsAt: 1 })
      .limit(30)
      .select('title sport startsAt endsAt cancelled placeName club');

    const clubIds = [...new Set(myGames.filter((g) => g.club).map((g) => g.club.toString()))];
    const clubs = clubIds.length ? await Club.find({ _id: { $in: clubIds } }).select('name area sports') : [];

    const mySports = me.sports?.length ? me.sports : ['cricket', 'football', 'badminton'];
    const sportOrder = [...mySports, ...SPORTS.map((s) => s.id).filter((id) => !mySports.includes(id))];

    const memberCounts = await User.aggregate([
      { $unwind: '$sports' },
      { $group: { _id: '$sports', count: { $sum: 1 } } },
    ]);
    const membersBy = new Map(memberCounts.map((m) => [m._id, m.count]));

    const rooms = [
      ...myGames.map((g) => `game:${g._id}`),
      ...clubs.map((c) => `club:${c._id}`),
      ...sportOrder.map((s) => `sport:${s}`),
    ];
    const last = await lastMessages(rooms);

    res.json({
      games: myGames.map((g) => ({
        room: `game:${g._id}`,
        kind: 'game',
        gameId: g._id.toString(),
        sport: g.sport,
        title: g.title,
        subtitle: g.placeName,
        status: gameStatus(g),
        startsAt: g.startsAt,
        endsAt: g.endsAt,
        lastMessage: last.get(`game:${g._id}`) || null,
      })),
      clubs: clubs.map((c) => ({
        room: `club:${c._id}`,
        kind: 'club',
        clubId: c._id.toString(),
        sport: c.sports?.[0],
        title: c.name,
        subtitle: c.area,
        lastMessage: last.get(`club:${c._id}`) || null,
      })),
      sports: sportOrder.map((id) => ({
        room: `sport:${id}`,
        kind: 'sport',
        sport: id,
        title: `${sportName(id)} crew`,
        subtitle: `${membersBy.get(id) || 0} players`,
        mine: mySports.includes(id),
        lastMessage: last.get(`sport:${id}`) || null,
      })),
    });
  })
);

router.get(
  '/room',
  requireAuth,
  asyncHandler(async (req, res) => {
    const room = String(req.query.room || '');
    if (!(await canAccessRoom(req.user, room))) throw new HttpError(403, "You don't have access to this chat");
    const info = await roomInfo(room);
    if (!info) throw new HttpError(404, 'Chat not found');
    res.json({ room: info });
  })
);

router.get(
  '/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    const room = String(req.query.room || '');
    if (!(await canAccessRoom(req.user, room))) throw new HttpError(403, 'Join this game to see its chat');
    const filter = { room };
    if (req.query.before) {
      const before = new Date(String(req.query.before));
      if (!Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
    }
    const msgs = await Message.find(filter).sort({ createdAt: -1 }).limit(50).populate('user', 'name avatarHue plan');
    res.json({ messages: msgs.reverse().map(serializeMessage) });
  })
);

const sendSchema = z.object({ room: z.string().min(3).max(80), text: z.string().trim().min(1, 'is empty').max(500) });

export async function saveMessage(user, room, text) {
  const msg = await Message.create({ room, user: user._id, text });
  await msg.populate('user', 'name avatarHue plan');
  const out = serializeMessage(msg);
  emitToRoom(room, 'chat:new', out);
  return out;
}

router.post(
  '/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { room, text } = parse(sendSchema, req.body);
    if (!(await canAccessRoom(req.user, room))) throw new HttpError(403, 'Join this game to chat');
    res.status(201).json({ message: await saveMessage(req.user, room, text) });
  })
);

router.get(
  '/leaderboard',
  requireAuth,
  asyncHandler(async (req, res) => {
    const users = await User.find({ 'stats.checkIns': { $gt: 0 } })
      .sort({ 'stats.checkIns': -1, createdAt: 1 })
      .limit(10)
      .select('name avatarHue plan stats kudos');
    res.json({
      leaders: users.map((u) => ({
        ...userBrief(u),
        checkIns: u.stats?.checkIns || 0,
        kudos: KUDOS_TYPES.reduce((s, k) => s + (Number(u.kudos?.[k]) || 0), 0),
      })),
    });
  })
);

export default router;
