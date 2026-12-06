import mongoose from 'mongoose';
import { Game, Notification, Club } from './models/index.js';
import { GAME_POPULATE, serializeGame } from './utils/serialize.js';
import { SPORT_IDS } from './utils/sports.js';

let io = null;

export const setIO = (instance) => {
  io = instance;
};
export const getIO = () => io;

export const emitToRoom = (room, event, payload) => io?.to(room).emit(event, payload);
export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);

/** Push the latest state of a game to every connected client (keeps maps live). */
export async function broadcastGame(gameId) {
  if (!io) return;
  try {
    const game = await Game.findById(gameId).populate(GAME_POPULATE);
    if (!game) return;
    if (game.cancelled) io.emit('game:removed', { id: game._id.toString() });
    else io.emit('game:upsert', serializeGame(game));
  } catch (e) {
    console.error('[pulse] broadcastGame failed', e.message);
  }
}

/** Save a notification and push it live to the user. Never notifies yourself. */
export async function notify(userId, { type, text, link, actor }) {
  if (!userId || (actor && actor.toString() === userId.toString())) return;
  try {
    const n = await Notification.create({ user: userId, type, text, link, actor });
    emitToUser(userId.toString(), 'notify', {
      id: n._id.toString(),
      type,
      text,
      link,
      read: false,
      createdAt: n.createdAt,
    });
  } catch (e) {
    console.error('[pulse] notify failed', e.message);
  }
}

/**
 * Chat rooms:
 *  sport:<sportId>  open to everyone signed in
 *  club:<clubId>    open to everyone signed in
 *  game:<gameId>    only the host and players
 */
export async function canAccessRoom(user, room) {
  if (!user || typeof room !== 'string') return false;
  const [type, id] = room.split(':');
  if (!id) return false;
  if (type === 'sport') return SPORT_IDS.includes(id);
  if (!mongoose.isValidObjectId(id)) return false;
  if (type === 'club') return !!(await Club.exists({ _id: id }));
  if (type === 'game') {
    const game = await Game.findById(id).select('host players.user');
    if (!game) return false;
    const uid = user._id.toString();
    return game.host.toString() === uid || game.players.some((p) => p.user.toString() === uid);
  }
  return false;
}
