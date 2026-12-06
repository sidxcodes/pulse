import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/index.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError, parse } from '../utils/http.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in a few minutes.' },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'must be at least 2 characters').max(40),
  email: z.string().trim().toLowerCase().email('must be a valid email'),
  password: z.string().min(6, 'must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('must be a valid email'),
  password: z.string().min(1, 'is required'),
});

router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = parse(registerSchema, req.body);
    if (await User.exists({ email: data.email })) throw new HttpError(409, 'An account with this email already exists');
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    res.status(201).json({ token: signToken(user), user: user.toSelf() });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = parse(loginSchema, req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(data.password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Email or password is incorrect');
    res.json({ token: signToken(user), user: user.toSelf() });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toSelf() }));

export default router;
