import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Share2, CalendarDays, Users, MapPin, Navigation, IndianRupee, Clock3, CheckCircle2, Lock, Crown } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeo } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSocketEvent } from '../context/RealtimeContext.jsx';
import SportArt from '../components/SportArt.jsx';
import MapView from '../components/MapView.jsx';
import ReactionBar from '../components/ReactionBar.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import { Avatar, AvatarStack } from '../components/Avatar.jsx';
import { StatusBadge, ageLabel } from '../components/GameCard.jsx';
import { PageLoader, ErrorNote, Empty } from '../components/ui.jsx';
import { sportOf, skillName, KUDOS } from '../lib/sports.js';
import { formatDay, formatRange, formatDistance, formatMoney, formatWhen, initials } from '../lib/format.js';
import { directionsUrl, distanceKm, getPosition } from '../lib/geo.js';

function Crest({ name, side }) {
  return (
    <span className={`crest crest--${side}`} aria-hidden>
      <svg viewBox="0 0 48 56">
        <path d="M24 2 44 9v18c0 13-9 22-20 27C13 49 4 40 4 27V9z" />
      </svg>
      <b>{initials(name)}</b>
    </span>
  );
}

export default function GameDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { position } = useGeo();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [game, setGame] = useState(null);
  const [myKudos, setMyKudos] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('details');

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api(`/games/${id}`, { query: { lat: position.lat, lng: position.lng } });
      setGame(d.game);
      setMyKudos(d.myKudos || []);
    } catch (e) {
      setError(e.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const withDistance = (g) => ({ ...g, distanceKm: g.location ? Math.round(distanceKm(position, g.location) * 10) / 10 : null });

  useSocketEvent('game:upsert', (g) => g.id === id && setGame(withDistance(g)));
  useSocketEvent('game:removed', (p) => p.id === id && setGame((g) => (g ? { ...g, status: 'cancelled' } : g)));

  if (error && !game) {
    return (
      <div className="page">
        <Empty title="We couldn’t open this game." action={<Link to="/explore" className="btn btn--volt">Back to the map</Link>}>
          {error}
        </Empty>
      </div>
    );
  }
  if (!game) return <PageLoader />;

  const s = sportOf(game.sport);
  const me = game.players.find((p) => p.id === user?.id);
  const isHost = game.host.id === user?.id;
  const open = !['ended', 'cancelled'].includes(game.status);
  const started = new Date(game.startsAt) <= new Date();
  const checkinOpen = me && !me.checkedIn && open && new Date(game.startsAt) - Date.now() <= 30 * 60000;
  const teammates = game.players.filter((p) => p.id !== user?.id);

  const act = async (name, fn, success) => {
    setBusy(name);
    try {
      const d = await fn();
      if (d?.game) setGame(withDistance(d.game));
      if (success) toast(success);
      return d;
    } catch (e) {
      toast(e.message, { type: 'error' });
      return null;
    } finally {
      setBusy('');
    }
  };

  const join = (team) =>
    act('join', () => api(`/games/${id}/join`, { method: 'POST', body: team ? { team } : undefined }), game.status === 'live' ? 'You’re in. Head over now.' : 'You’re in. See you there.');
  const leave = () => act('leave', () => api(`/games/${id}/leave`, { method: 'POST' }), 'You left the game');
  const extend = () => act('extend', () => api(`/games/${id}/extend`, { method: 'POST', body: { minutes: 30 } }), 'Added 30 minutes');
  const cancel = async () => {
    if (!window.confirm('Cancel this game for everyone? Players will be notified.')) return;
    const d = await act('cancel', () => api(`/games/${id}`, { method: 'DELETE' }), 'Game cancelled');
    if (d) navigate('/explore');
  };
  const checkIn = async () => {
    setBusy('checkin');
    try {
      const p = await getPosition();
      const d = await api(`/games/${id}/checkin`, { method: 'POST', body: { lat: p.lat, lng: p.lng } });
      setGame(withDistance(d.game));
      toast('Checked in. Have a great game!');
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setBusy('');
    }
  };
  const giveKudos = async (to, type) => {
    try {
      await api(`/games/${id}/kudos`, { method: 'POST', body: { to, type } });
      setMyKudos((k) => [...k, { to, type }]);
      toast('Kudos sent');
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  };
  const share = async () => {
    const url = window.location.href;
    const text = `${game.title} at ${game.placeName}, ${formatWhen(game)}. Join on PULSE:`;
    try {
      if (navigator.share) await navigator.share({ title: game.title, text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast('Link copied');
      }
    } catch {
      /* user closed the share sheet */
    }
  };

  const teamCap = Math.ceil(game.maxPlayers / 2);
  const team = (t) => game.players.filter((p) => p.team === t);

  const actionButtons = (
    <div className="action-stack">
      {game.status === 'cancelled' && <p className="banner banner--warn">The host cancelled this game.</p>}
      {game.status === 'ended' && <p className="banner">This game has ended.</p>}
      {open && !me && game.kind !== 'match' && (
        <button className="btn btn--volt btn--lg btn--block" onClick={() => join()} disabled={busy === 'join' || game.spotsLeft === 0}>
          {game.spotsLeft === 0 ? 'Game is full' : game.kind === 'session' ? `Book session${game.costPerHead ? `, ${formatMoney(game.costPerHead)}` : ''}` : 'Join game'}
        </button>
      )}
      {open && !me && game.kind === 'match' && <p className="muted small center">Pick a side below to join the lineup.</p>}
      {checkinOpen && (
        <button className="btn btn--volt btn--lg btn--block" onClick={checkIn} disabled={busy === 'checkin'}>
          <MapPin size={18} aria-hidden /> {busy === 'checkin' ? 'Checking your location…' : 'Check in at the spot'}
        </button>
      )}
      {me?.checkedIn && (
        <p className="banner banner--ok">
          <CheckCircle2 size={16} aria-hidden /> You’re checked in
        </p>
      )}
      {open && me && !isHost && (
        <button className="btn btn--ghost btn--block" onClick={leave} disabled={busy === 'leave'}>
          Leave game
        </button>
      )}
      {open && isHost && (
        <div className="host-tools">
          {game.status === 'live' && (
            <button className="btn btn--line" onClick={extend} disabled={busy === 'extend'}>
              <Clock3 size={16} aria-hidden /> Add 30 min
            </button>
          )}
          <button className="btn btn--danger" onClick={cancel} disabled={busy === 'cancel'}>
            Cancel game
          </button>
        </div>
      )}
      <a className="btn btn--ghost btn--block" href={directionsUrl(game.location)} target="_blank" rel="noreferrer">
        <Navigation size={16} aria-hidden /> Get directions
      </a>
    </div>
  );

  return (
    <div className="detail">
      <div className="detail__hero">
        <SportArt sport={game.sport} size="hero">
          <div className="detail__hero-bar">
            <button className="icon-btn icon-btn--glass" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/explore'))} aria-label="Back">
              <ArrowLeft size={20} />
            </button>
            <button className="icon-btn icon-btn--glass" onClick={share} aria-label="Share game">
              <Share2 size={18} />
            </button>
          </div>
        </SportArt>
      </div>

      <div className="detail__grid">
        <header className="detail__head">
            <StatusBadge game={game} />
            <h1 className="display-lg">{game.title}</h1>
            <p className="detail__place">
              <MapPin size={16} aria-hidden />
              {game.club ? <Link to={`/clubs/${game.club.id}`} className="link">{game.club.name}</Link> : game.placeName}
              {game.distanceKm != null && <span className="muted">{formatDistance(game.distanceKm)} away</span>}
            </p>
            <p className="muted">
              {s.name}, {skillName(game.skill).toLowerCase()}
              {game.kind === 'match' ? ', team match' : game.kind === 'session' ? ', club session' : ', pick-up game'}
            </p>
          </header>
        <aside className="detail__side">
          <div className="side-card">
            <div className="side-card__host">
              <Avatar user={game.host} size={40} link />
              <div>
                <span className="muted small">Hosted by</span>
                <Link to={`/u/${game.host.id}`} className="side-card__name">{game.host.name}</Link>
              </div>
            </div>
            <p className="side-card__when">{formatWhen(game)}</p>
            {actionButtons}
          </div>
        </aside>
        <div className="detail__main">

          <div className="facts">
            <div className="fact">
              <CalendarDays size={18} aria-hidden />
              <div>
                <strong>{game.status === 'live' ? 'Happening now' : formatDay(game.startsAt)}</strong>
                <span>{formatRange(game)}</span>
              </div>
            </div>
            <div className="fact">
              <Users size={18} aria-hidden />
              <div>
                <strong>{game.playerCount}/{game.maxPlayers}</strong>
                <span>{game.spotsLeft ? `${game.spotsLeft} spots left` : 'Full'}</span>
              </div>
            </div>
            <div className="fact">
              <span className="fact__age" aria-hidden>{game.ageMin}+</span>
              <div>
                <strong>{ageLabel(game)}</strong>
                <span>{game.playersAge ? `Playing now: ${game.playersAge.min}–${game.playersAge.max}` : 'No players yet'}</span>
              </div>
            </div>
            <div className="fact">
              <IndianRupee size={18} aria-hidden />
              <div>
                <strong>{formatMoney(game.costPerHead)}</strong>
                <span>{game.costPerHead ? 'per player' : 'No cost'}</span>
              </div>
            </div>
          </div>

          {(game.tags.length > 0 || game.notes) && (
            <section className="block">
              {game.tags.length > 0 && (
                <div className="tag-row">
                  {game.tags.map((t) => (
                    <span key={t} className="tag">{t}</span>
                  ))}
                </div>
              )}
              {game.notes && (
                <blockquote className="host-note">
                  <Avatar user={game.host} size={28} />
                  <p>{game.notes}</p>
                </blockquote>
              )}
            </section>
          )}

          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'details'} className={tab === 'details' ? 'is-on' : ''} onClick={() => setTab('details')}>
              Players
            </button>
            <button role="tab" aria-selected={tab === 'chat'} className={tab === 'chat' ? 'is-on' : ''} onClick={() => setTab('chat')}>
              Group chat
            </button>
          </div>

          {tab === 'details' && (
            <>
              {game.kind === 'match' ? (
                <section className="block">
                  <div className="versus">
                    {['A', 'B'].map((t) => (
                      <div key={t} className="versus__side">
                        <Crest name={game.teams[t]} side={t} />
                        <h3>{game.teams[t]}</h3>
                        <p className="muted small">{team(t).length}/{teamCap} players</p>
                        <ul className="lineup">
                          {team(t).map((p) => (
                            <li key={p.id}>
                              <Link to={`/u/${p.id}`}>
                                <Avatar user={p} size={26} />
                                <span className="lineup__name">{p.name}</span>
                                {p.id === game.host.id && <Crown size={13} aria-label="Host" />}
                                {p.checkedIn && <CheckCircle2 size={13} className="ok" aria-label="Checked in" />}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        {open && !me && (
                          <button className="btn btn--volt btn--block" onClick={() => join(t)} disabled={busy === 'join' || team(t).length >= teamCap}>
                            {team(t).length >= teamCap ? 'Side is full' : `Join ${game.teams[t]}`}
                          </button>
                        )}
                      </div>
                    ))}
                    <span className="versus__vs" aria-hidden>vs</span>
                  </div>
                </section>
              ) : (
                <section className="block">
                  <div className="block__head">
                    <h2>Who’s playing</h2>
                    <AvatarStack users={game.players} total={game.playerCount} size={26} />
                  </div>
                  <ul className="people">
                    {game.players.map((p) => (
                      <li key={p.id}>
                        <Link to={`/u/${p.id}`}>
                          <Avatar user={p} size={36} />
                          <span className="people__name">{p.name}</span>
                          {p.id === game.host.id && <span className="tag tag--host">Host</span>}
                          {p.checkedIn && <span className="tag tag--ok"><CheckCircle2 size={12} aria-hidden /> Here</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="block">
                <h2>React</h2>
                <p className="muted small">Reactions show on the map so others can see what’s buzzing.</p>
                <ReactionBar game={game} onChange={(g) => setGame(withDistance(g))} />
              </section>

              {me && started && teammates.length > 0 && game.status !== 'cancelled' && (
                <section className="block">
                  <h2>Give kudos</h2>
                  <p className="muted small">One per player, per game. Kudos show on their profile.</p>
                  <ul className="kudos-list">
                    {teammates.map((p) => {
                      const given = myKudos.find((k) => k.to === p.id);
                      return (
                        <li key={p.id}>
                          <Avatar user={p} size={30} />
                          <span className="people__name">{p.name}</span>
                          <div className="kudos-picks">
                            {given ? (
                              <span className="tag tag--ok">{KUDOS.find((k) => k.id === given.type)?.name} sent</span>
                            ) : (
                              KUDOS.filter((k) => k.id !== 'great_host' || p.id === game.host.id).map((k) => (
                                <button key={k.id} className="chip chip--sm" onClick={() => giveKudos(p.id, k.id)}>
                                  <span aria-hidden>{k.icon}</span> {k.name}
                                </button>
                              ))
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              <section className="block">
                <div className="block__head">
                  <h2>Where</h2>
                  <a className="link small" href={directionsUrl(game.location)} target="_blank" rel="noreferrer">
                    Open in Google Maps
                  </a>
                </div>
                <MapView center={game.location} zoom={15} games={[game]} interactive={false} className="map--mini" />
              </section>
            </>
          )}

          {tab === 'chat' &&
            (me || isHost ? (
              <section className="block block--chat">
                <ChatPanel room={`game:${game.id}`} placeholder="Message the players" />
              </section>
            ) : (
              <Empty title="Join to see the group chat.">
                <Lock size={14} aria-hidden /> Only players in this game can read and send messages.
              </Empty>
            ))}
          <ErrorNote error={error} onRetry={load} />
        </div>

      </div>

    </div>
  );
}
