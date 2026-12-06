import { userBrief } from '../models/User.js';
import { fromPoint, distanceKm, round1 } from './geo.js';

export const GAME_POPULATE = [
  { path: 'host', select: 'name avatarHue plan' },
  { path: 'players.user', select: 'name avatarHue age plan' },
  { path: 'club', select: 'name area type' },
];

export function gameStatus(game, now = new Date()) {
  if (game.cancelled) return 'cancelled';
  if (now < game.startsAt) return 'upcoming';
  if (now < game.endsAt) return 'live';
  return 'ended';
}

const idOf = (ref) => (ref && ref._id ? ref._id.toString() : ref ? ref.toString() : null);

export function serializeGame(game, center = null) {
  const location = fromPoint(game.location);
  const players = (game.players || []).map((p) => {
    const brief = userBrief(p.user) || { id: idOf(p.user), name: 'Player', avatarHue: 90, plan: 'free' };
    return { ...brief, team: p.team || null, checkedIn: !!p.checkedIn };
  });

  const ages = (game.players || []).map((p) => p.user?.age).filter((a) => typeof a === 'number');
  const playersAge = ages.length
    ? {
        min: Math.min(...ages),
        max: Math.max(...ages),
        avg: Math.round(ages.reduce((s, a) => s + a, 0) / ages.length),
      }
    : null;

  const reactionMap = new Map();
  for (const r of game.reactions || []) {
    const entry = reactionMap.get(r.emoji) || { emoji: r.emoji, count: 0, users: [] };
    entry.count += 1;
    entry.users.push(idOf(r.user));
    reactionMap.set(r.emoji, entry);
  }

  const club = game.club && game.club._id
    ? { id: game.club._id.toString(), name: game.club.name, area: game.club.area || '' }
    : null;

  return {
    id: game._id.toString(),
    title: game.title,
    sport: game.sport,
    kind: game.kind,
    status: gameStatus(game),
    startsAt: game.startsAt,
    endsAt: game.endsAt,
    location,
    placeName: game.placeName || club?.name || 'Pinned spot',
    distanceKm: center && location ? round1(distanceKm(center, location)) : null,
    club,
    host: userBrief(game.host) || { id: idOf(game.host), name: 'Host', avatarHue: 90, plan: 'free' },
    maxPlayers: game.maxPlayers,
    playerCount: players.length,
    spotsLeft: Math.max(0, game.maxPlayers - players.length),
    players,
    ageMin: game.ageMin,
    ageMax: game.ageMax,
    playersAge,
    skill: game.skill,
    tags: game.tags || [],
    costPerHead: game.costPerHead || 0,
    notes: game.notes || '',
    teams: game.kind === 'match' ? { A: game.teams?.A || 'Team A', B: game.teams?.B || 'Team B' } : null,
    reactions: [...reactionMap.values()],
    featured: !!game.featured,
    createdAt: game.createdAt,
  };
}

export function serializeClub(club, center = null, extra = {}) {
  const location = fromPoint(club.location);
  return {
    id: club._id.toString(),
    name: club.name,
    type: club.type,
    sports: club.sports || [],
    address: club.address || '',
    area: club.area || '',
    location,
    distanceKm: center && location ? round1(distanceKm(center, location)) : null,
    rating: Math.round((club.rating || 0) * 10) / 10,
    ratingCount: club.ratingCount || 0,
    pricePerHour: club.pricePerHour || 0,
    openHours: club.openHours || '',
    amenities: club.amenities || [],
    about: club.about || '',
    verified: !!club.verified,
    ...extra,
  };
}

export function serializeMessage(m) {
  return {
    id: m._id.toString(),
    room: m.room,
    text: m.text,
    user: userBrief(m.user) || { id: idOf(m.user), name: 'Player', avatarHue: 90, plan: 'free' },
    createdAt: m.createdAt,
  };
}
