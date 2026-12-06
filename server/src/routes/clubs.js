import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Club, Game, Review } from '../models/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';
import { parseCenter, withinRadius } from '../utils/geo.js';
import { GAME_POPULATE, serializeClub, serializeGame } from '../utils/serialize.js';
import { userBrief } from '../models/User.js';
import { SPORT_IDS } from '../utils/sports.js';

const router = Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const center = parseCenter(req.query);
    const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || 25, 1), 200);
    const filter = {};
    if (center) Object.assign(filter, withinRadius('location', center, radiusKm));
    if (req.query.sport && SPORT_IDS.includes(req.query.sport)) filter.sports = req.query.sport;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 40)), 'i');
      filter.$or = [{ name: rx }, { area: rx }, { address: rx }];
    }

    const clubs = await Club.find(filter).limit(100);
    const ids = clubs.map((c) => c._id);
    const now = new Date();

    // Live games and next session per club in two small aggregations.
    const live = await Game.aggregate([
      { $match: { club: { $in: ids }, cancelled: false, startsAt: { $lte: now }, endsAt: { $gt: now } } },
      { $group: { _id: '$club', count: { $sum: 1 } } },
    ]);
    const next = await Game.aggregate([
      { $match: { club: { $in: ids }, cancelled: false, startsAt: { $gt: now } } },
      { $sort: { startsAt: 1 } },
      { $group: { _id: '$club', startsAt: { $first: '$startsAt' }, title: { $first: '$title' } } },
    ]);
    const liveBy = new Map(live.map((l) => [l._id.toString(), l.count]));
    const nextBy = new Map(next.map((n) => [n._id.toString(), { startsAt: n.startsAt, title: n.title }]));

    const out = clubs
      .map((c) =>
        serializeClub(c, center, {
          liveCount: liveBy.get(c._id.toString()) || 0,
          nextSession: nextBy.get(c._id.toString()) || null,
        })
      )
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || b.rating - a.rating);

    res.json({ clubs: out });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Club not found');
    const club = await Club.findById(req.params.id);
    if (!club) throw new HttpError(404, 'Club not found');
    const center = parseCenter(req.query);
    const now = new Date();

    const games = await Game.find({ club: club._id, cancelled: false, endsAt: { $gt: now } })
      .sort({ startsAt: 1 })
      .limit(40)
      .populate(GAME_POPULATE);
    const reviews = await Review.find({ club: club._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('user', 'name avatarHue plan');

    res.json({
      club: serializeClub(club, center),
      games: games.map((g) => serializeGame(g, center)),
      reviews: reviews.map((r) => ({
        id: r._id.toString(),
        rating: r.rating,
        text: r.text || '',
        user: userBrief(r.user),
        createdAt: r.createdAt,
      })),
    });
  })
);

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().max(400).optional().default(''),
});

router.post(
  '/:id/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Club not found');
    const club = await Club.findById(req.params.id);
    if (!club) throw new HttpError(404, 'Club not found');
    const data = parse(reviewSchema, req.body);

    await Review.findOneAndUpdate(
      { club: club._id, user: req.user._id },
      { rating: data.rating, text: data.text },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const [agg] = await Review.aggregate([
      { $match: { club: club._id } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    club.rating = agg?.avg || 0;
    club.ratingCount = agg?.count || 0;
    await club.save();

    res.status(201).json({ club: serializeClub(club) });
  })
);

export default router;
