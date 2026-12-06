import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { User, Game } from '../models/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';
import { SPORT_IDS } from '../utils/sports.js';
import { GAME_POPULATE, serializeGame } from '../utils/serialize.js';

const router = Router();

export const updateSchema = z.object({
  name: z.string().trim().min(2).max(40).optional(),
  age: z.coerce.number().int().min(16, 'You must be 16 or older to use PULSE').max(99).optional(),
  city: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(160).optional(),
  sports: z.array(z.enum(SPORT_IDS)).max(18).optional(),
  skill: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  goals: z.array(z.string().max(40)).max(6).optional(),
  weeklyGoal: z.coerce.number().int().min(1).max(14).optional(),
  onboarded: z.boolean().optional(),
});

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = parse(updateSchema, req.body);
    Object.assign(req.user, data);
    await req.user.save();
    res.json({ user: req.user.toSelf() });
  })
);

router.post(
  '/me/plan',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { plan } = parse(z.object({ plan: z.enum(['free', 'pro']) }), req.body);
    req.user.plan = plan;
    req.user.planSince = plan === 'pro' ? new Date() : undefined;
    await req.user.save();
    res.json({ user: req.user.toSelf() });
  })
);

function startOfWeek(now = new Date()) {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}

/** Stats for a user: games this week vs goal, reliability, totals. */
async function statsFor(userId, weeklyGoal = 3) {
  const now = new Date();
  const uid = new mongoose.Types.ObjectId(userId);
  const played = await Game.find({ 'players.user': uid, cancelled: false, startsAt: { $lte: now } })
    .select('startsAt players')
    .lean();

  let checked = 0;
  let thisWeek = 0;
  const weekStart = startOfWeek(now);
  for (const g of played) {
    const me = g.players.find((p) => p.user.toString() === userId.toString());
    if (me?.checkedIn) checked += 1;
    if (g.startsAt >= weekStart) thisWeek += 1;
  }
  const hosted = await Game.countDocuments({ host: uid, cancelled: false });
  return {
    gamesThisWeek: thisWeek,
    weeklyGoal,
    goalProgress: Math.min(100, Math.round((thisWeek / Math.max(1, weeklyGoal)) * 100)),
    gamesJoined: played.length,
    checkIns: checked,
    hosted,
    // Share of started games the player actually showed up to. null = not enough history yet.
    reliability: played.length >= 2 ? Math.round((checked / played.length) * 100) : null,
  };
}

router.get(
  '/me/stats',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ stats: await statsFor(req.user._id.toString(), req.user.weeklyGoal) });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Player not found');
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'Player not found');
    const stats = await statsFor(user._id.toString(), user.weeklyGoal);
    const now = new Date();
    const upcoming = await Game.find({
      'players.user': user._id,
      cancelled: false,
      endsAt: { $gt: now },
    })
      .sort({ startsAt: 1 })
      .limit(6)
      .populate(GAME_POPULATE);
    const isSelf = req.user && req.user._id.equals(user._id);
    res.json({
      user: isSelf ? user.toSelf() : user.toPublic(),
      stats,
      upcoming: upcoming.map((g) => serializeGame(g)),
    });
  })
);

export default router;
