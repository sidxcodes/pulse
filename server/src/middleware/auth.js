import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { HttpError } from '../utils/http.js';

export const signToken = (user) => jwt.sign({ sub: user._id.toString() }, config.jwtSecret, { expiresIn: '30d' });

export async function userFromToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    return await User.findById(payload.sub);
  } catch {
    return null;
  }
}

const bearer = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

/** Requires a valid token. Sets req.user. */
export async function requireAuth(req, _res, next) {
  try {
    const user = await userFromToken(bearer(req));
    if (!user) throw new HttpError(401, 'Please log in to continue');
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

/** Sets req.user when a valid token is present, otherwise continues as a guest. */
export async function optionalAuth(req, _res, next) {
  try {
    req.user = await userFromToken(bearer(req));
    next();
  } catch (e) {
    next(e);
  }
}
