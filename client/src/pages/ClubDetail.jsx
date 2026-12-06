import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock3, MapPin, Navigation, BadgeCheck, CalendarPlus } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeo } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SportArt from '../components/SportArt.jsx';
import GameCard from '../components/GameCard.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import { Avatar, AvatarStack } from '../components/Avatar.jsx';
import { PageLoader, Empty, ErrorNote } from '../components/ui.jsx';
import { sportOf, CLUB_TYPES, skillName } from '../lib/sports.js';
import { formatDistance, formatMoney, formatShortDay, formatTime, timeAgo } from '../lib/format.js';
import { directionsUrl } from '../lib/geo.js';

function Stars({ value, onChange }) {
  return (
    <div className="stars" role={onChange ? 'radiogroup' : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className={n <= value ? 'is-on' : ''}>
            <Star size={22} />
          </button>
        ) : (
          <Star key={n} size={14} className={n <= Math.round(value) ? 'is-on' : ''} aria-hidden />
        )
      )}
    </div>
  );
}

export default function ClubDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { position } = useGeo();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('book');
  const [sessionTitle, setSessionTitle] = useState(null);
  const [slotId, setSlotId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState({ rating: 0, text: '' });

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api(`/clubs/${id}`, { query: { lat: position.lat, lng: position.lng } }));
    } catch (e) {
      setError(e.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const sessions = useMemo(() => (data?.games || []).filter((g) => g.kind === 'session' && g.status === 'upcoming'), [data]);
  const others = useMemo(() => (data?.games || []).filter((g) => g.kind !== 'session' || g.status === 'live'), [data]);
  const titles = useMemo(() => [...new Set(sessions.map((s) => s.title))], [sessions]);
  const activeTitle = sessionTitle && titles.includes(sessionTitle) ? sessionTitle : titles[0];
  const slots = sessions.filter((s) => s.title === activeTitle);
  const slot = slots.find((s) => s.id === slotId) || slots[0];

  if (error && !data) {
    return (
      <div className="page">
        <Empty title="We couldn’t open this club." action={<Link to="/clubs" className="btn btn--volt">All clubs</Link>}>
          {error}
        </Empty>
      </div>
    );
  }
  if (!data) return <PageLoader />;
  const { club, reviews } = data;
  const joined = slot?.players.some((p) => p.id === user?.id);

  const book = async () => {
    if (!slot) return;
    setBusy(true);
    try {
      await api(`/games/${slot.id}/join`, { method: 'POST' });
      toast(`Booked: ${slot.title}, ${formatShortDay(slot.startsAt)} at ${formatTime(slot.startsAt)}`);
      await load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const sendReview = async (e) => {
    e.preventDefault();
    if (!review.rating) return toast('Pick a star rating first', { type: 'error' });
    try {
      await api(`/clubs/${id}/reviews`, { method: 'POST', body: review });
      toast('Thanks for the review');
      setReview({ rating: 0, text: '' });
      await load();
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  };

  return (
    <div className="detail">
      <div className="detail__hero">
        <SportArt sport={club.sports[0]} size="hero">
          <div className="detail__hero-bar">
            <button className="icon-btn icon-btn--glass" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/clubs'))} aria-label="Back">
              <ArrowLeft size={20} />
            </button>
          </div>
        </SportArt>
      </div>

      <div className="detail__grid">
        <header className="detail__head">
          <span className="muted">{CLUB_TYPES[club.type]}</span>
          <h1 className="display-lg">
            {club.name} {club.verified && <BadgeCheck size={22} className="verified" aria-label="Verified club" />}
          </h1>
          <p className="detail__place">
            <MapPin size={16} aria-hidden /> {club.address}
            {club.distanceKm != null && <span className="muted">{formatDistance(club.distanceKm)} away</span>}
          </p>
          <div className="club-meta">
            <span className="rating"><Star size={15} aria-hidden /> {club.rating.toFixed(1)} <span className="muted">({club.ratingCount} reviews)</span></span>
            <span><Clock3 size={15} aria-hidden /> {club.openHours}</span>
            <span>{club.pricePerHour ? `${formatMoney(club.pricePerHour)} per hour` : 'Free to use'}</span>
          </div>
          <div className="tag-row">
            {club.sports.map((s) => (
              <span key={s} className="tag">{sportOf(s).name}</span>
            ))}
            {club.amenities.map((a) => (
              <span key={a} className="tag tag--quiet">{a}</span>
            ))}
          </div>
        </header>

        <aside className="detail__side">
          <div className="side-card">
            <p className="side-card__about">{club.about}</p>
            <a className="btn btn--ghost btn--block" href={directionsUrl(club.location)} target="_blank" rel="noreferrer">
              <Navigation size={16} aria-hidden /> Get directions
            </a>
            <Link className="btn btn--line btn--block" to={`/host?mode=later&clubId=${club.id}`}>
              <CalendarPlus size={16} aria-hidden /> Host a game here
            </Link>
          </div>
        </aside>

        <div className="detail__main">
          <div className="tabs" role="tablist">
            {[
              ['book', 'Book a session'],
              ['games', `Games here (${others.length})`],
              ['chat', 'Club chat'],
              ['reviews', 'Reviews'],
            ].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'book' &&
            (sessions.length === 0 ? (
              <Empty title="No sessions listed this week.">Check the games tab, or host your own game here.</Empty>
            ) : (
              <section className="block booking">
                <div className="chip-row chip-row--wrap" role="group" aria-label="Session">
                  {titles.map((t) => (
                    <button key={t} type="button" className={`chip${t === activeTitle ? ' is-on' : ''}`} onClick={() => { setSessionTitle(t); setSlotId(null); }}>
                      {t}
                    </button>
                  ))}
                </div>
                {slot && (
                  <>
                    <div className="booking__summary">
                      {slot.featured && <span className="badge badge--ember">Featured</span>}
                      <h2>{slot.title}</h2>
                      <p className="muted">
                        {sportOf(slot.sport).name}, {skillName(slot.skill).toLowerCase()}, {formatMoney(slot.costPerHead)}
                        {slot.costPerHead ? ' per player' : ''}
                      </p>
                      <div className="booking__people">
                        <AvatarStack users={slot.players} total={slot.playerCount} size={28} />
                        <span className="muted small">{slot.spotsLeft ? `${slot.spotsLeft} of ${slot.maxPlayers} spots left` : 'Full'}</span>
                      </div>
                    </div>
                    <p className="label">Select your date and time</p>
                    <div className="slots" role="radiogroup" aria-label="Date and time">
                      {slots.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          role="radio"
                          aria-checked={s.id === slot.id}
                          className={`slot${s.id === slot.id ? ' is-on' : ''}`}
                          onClick={() => setSlotId(s.id)}
                          disabled={s.spotsLeft === 0 && !s.players.some((p) => p.id === user?.id)}
                        >
                          <strong>{formatShortDay(s.startsAt)}</strong>
                          <span>{formatTime(s.startsAt)}</span>
                        </button>
                      ))}
                    </div>
                    {joined ? (
                      <Link to={`/games/${slot.id}`} className="btn btn--line btn--lg btn--block">You’re booked. View session</Link>
                    ) : (
                      <button className="btn btn--volt btn--lg btn--block" onClick={book} disabled={busy || slot.spotsLeft === 0}>
                        {slot.spotsLeft === 0 ? 'Session full' : busy ? 'Booking…' : 'Book session'}
                      </button>
                    )}
                  </>
                )}
              </section>
            ))}

          {tab === 'games' && (
            <section className="block list-stack">
              {others.length === 0 ? (
                <Empty title="No games here right now." action={<Link className="btn btn--volt" to={`/host?mode=now&clubId=${club.id}`}>Start one</Link>} />
              ) : (
                others.map((g) => <GameCard key={g.id} game={g} />)
              )}
            </section>
          )}

          {tab === 'chat' && (
            <section className="block block--chat">
              <ChatPanel room={`club:${club.id}`} placeholder={`Message everyone at ${club.name}`} emptyText="Ask about courts, timings or find a partner here." />
            </section>
          )}

          {tab === 'reviews' && (
            <section className="block">
              <form className="review-form" onSubmit={sendReview}>
                <p className="label">Rate this club</p>
                <Stars value={review.rating} onChange={(rating) => setReview((r) => ({ ...r, rating }))} />
                <textarea rows={2} maxLength={400} value={review.text} onChange={(e) => setReview((r) => ({ ...r, text: e.target.value }))} placeholder="What should other players know?" aria-label="Review" />
                <button className="btn btn--volt btn--sm">Post review</button>
              </form>
              <ul className="reviews">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <Avatar user={r.user} size={32} link />
                    <div>
                      <p>
                        <strong>{r.user?.name}</strong> <span className="muted small">{timeAgo(r.createdAt)}</span>
                      </p>
                      <Stars value={r.rating} />
                      {r.text && <p>{r.text}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ErrorNote error={error} onRetry={load} />
        </div>
      </div>
    </div>
  );
}
