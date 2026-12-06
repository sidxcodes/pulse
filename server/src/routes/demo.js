import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';
import { config } from '../config.js';
import { seedDemo } from '../seed/seed.js';
import { getIO } from '../realtime.js';

const router = Router();

router.get('/status', (_req, res) => res.json({ allowDemoSeed: config.allowDemoSeed, center: config.demoCenter }));

// Rebuilds the demo clubs, players and games around a location. Real users' data is never touched.
router.post(
  '/seed',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!config.allowDemoSeed) throw new HttpError(403, 'Demo data is turned off on this server');
    const { lat, lng } = parse(
      z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }),
      req.body
    );
    const result = await seedDemo({ lat, lng }, { activeUserId: req.user._id });
    getIO()?.emit('demo:reseeded', { at: Date.now() });
    res.json({ ok: true, ...result });
  })
);

export default router;
