import { Link } from 'react-router-dom';
import { MapPin, Users } from 'lucide-react';
import SportArt from './SportArt.jsx';
import { AvatarStack } from './Avatar.jsx';
import { formatWhen, formatDistance } from '../lib/format.js';
import { sportOf } from '../lib/sports.js';

export function StatusBadge({ game }) {
  if (game.status === 'live') return <span className="badge badge--live"><i />Live now</span>;
  if (game.featured) return <span className="badge badge--ember">Featured</span>;
  if (game.kind === 'match') return <span className="badge badge--line">Team match</span>;
  if (game.kind === 'session') return <span className="badge badge--line">Club session</span>;
  return null;
}

export function ageLabel(game) {
  if (game.ageMin <= 16 && game.ageMax >= 60) return 'All ages 16+';
  return `Ages ${game.ageMin}–${game.ageMax}`;
}

export default function GameCard({ game, active, onHover, to }) {
  const s = sportOf(game.sport);
  return (
    <Link
      to={to || `/games/${game.id}`}
      className={`game-card${active ? ' is-active' : ''}`}
      onMouseEnter={() => onHover?.(game.id)}
      onFocus={() => onHover?.(game.id)}
    >
      <SportArt sport={game.sport} size="sm" word={false} />
      <div className="game-card__body">
        <div className="game-card__top">
          <StatusBadge game={game} />
          <span className="game-card__sport">{s.name}</span>
        </div>
        <h3 className="game-card__title">{game.title}</h3>
        <p className="game-card__meta">
          <MapPin size={14} aria-hidden />
          <span className="truncate">{game.placeName}</span>
          {game.distanceKm != null && <span className="muted">{formatDistance(game.distanceKm)}</span>}
        </p>
        <p className="game-card__when">{formatWhen(game)}</p>
        <div className="game-card__foot">
          <AvatarStack users={game.players} total={game.playerCount} size={24} max={4} />
          <span className={`spots${game.spotsLeft === 0 ? ' is-full' : game.spotsLeft <= 2 ? ' is-low' : ''}`}>
            <Users size={14} aria-hidden />
            {game.spotsLeft === 0 ? 'Full' : `${game.spotsLeft} left`}
          </span>
          <span className="muted small">{ageLabel(game)}</span>
        </div>
      </div>
    </Link>
  );
}
