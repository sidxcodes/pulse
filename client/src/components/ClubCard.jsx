import { Link } from 'react-router-dom';
import { Star, MapPin } from 'lucide-react';
import SportArt from './SportArt.jsx';
import { formatDistance, formatMoney, formatWhen } from '../lib/format.js';
import { sportOf, CLUB_TYPES } from '../lib/sports.js';

export default function ClubCard({ club, active, onHover }) {
  return (
    <Link
      to={`/clubs/${club.id}`}
      className={`club-card${active ? ' is-active' : ''}`}
      onMouseEnter={() => onHover?.(club.id)}
      onFocus={() => onHover?.(club.id)}
    >
      <SportArt sport={club.sports[0]} size="sm" word={false} />
      <div className="club-card__body">
        <div className="game-card__top">
          {club.liveCount > 0 && (
            <span className="badge badge--live">
              <i />
              {club.liveCount} live
            </span>
          )}
          <span className="game-card__sport">{CLUB_TYPES[club.type] || 'Club'}</span>
        </div>
        <h3 className="game-card__title">{club.name}</h3>
        <p className="game-card__meta">
          <span className="truncate">{club.sports.map((s) => sportOf(s).name).join(', ')}</span>
        </p>
        <div className="club-card__foot">
          <span className="rating">
            <Star size={14} aria-hidden />
            {club.rating.toFixed(1)} <span className="muted">({club.ratingCount})</span>
          </span>
          {club.distanceKm != null && (
            <span className="muted">
              <MapPin size={13} aria-hidden /> {formatDistance(club.distanceKm)}
            </span>
          )}
          <span className="muted">{club.pricePerHour ? `${formatMoney(club.pricePerHour)}/hr` : 'Free'}</span>
        </div>
        {club.nextSession && (
          <p className="club-card__next">Next: {club.nextSession.title}, {formatWhen({ status: 'upcoming', startsAt: club.nextSession.startsAt })}</p>
        )}
      </div>
    </Link>
  );
}
