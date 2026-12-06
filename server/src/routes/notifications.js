import { Router } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

const shape = (n) => ({
  id: n._id.toString(),
  type: n.type,
  text: n.text,
  link: n.link || null,
  read: n.read,
  createdAt: n.createdAt,
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [items, unread] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ notifications: items.map(shape), unread });
  })
);

router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
    res.json({ ok: true });
  })
);

router.post(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (mongoose.isValidObjectId(req.params.id)) {
      await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { read: true } });
    }
    res.json({ ok: true });
  })
);

export default router;
