import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LocateFixed, SlidersHorizontal, Map as MapIcon, List, X, Plus, CalendarPlus, Star } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeo } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSocketEvent } from '../context/RealtimeContext.jsx';
import MapView from '../components/MapView.jsx';
import GameCard, { StatusBadge, ageLabel } from '../components/GameCard.jsx';
import ClubCard from '../components/ClubCard.jsx';
import SportArt from '../components/SportArt.jsx';
import ReactionBar from '../components/ReactionBar.jsx';
import { AvatarStack } from '../components/Avatar.jsx';
import { Chip, Empty, ErrorNote, Sheet, Field, Segmented, Spinner } from '../components/ui.jsx';
import { SPORTS, sportOf, SKILLS, CLUB_TYPES } from '../lib/sports.js';
import { distanceKm } from '../lib/geo.js';
import { formatWhen, formatDistance, plural } from '../lib/format.js';

const VIEWS = [
  { value: 'live', label: 'Playing now' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'clubs', label: 'Clubs' },
];

const endOfToday = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
};

export default function Explore() {
  const { user } = useAuth();
  const { position, source, status: geoStatus, error: geoError, locate } = useGeo();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState('live');
  const [sport, setSport] = useState('all');
  const [radiusKm, setRadiusKm] = useState(15);
  const [fitsAge, setFitsAge] = useState(true);
  const [skill, setSkill] = useState('any');
  const [kind, setKind] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileView, setMobileView] = useState('map');

  const [games, setGames] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [recenter, setRecenter] = useState(0);
  const [demo, setDemo] = useState({ allowDemoSeed: false });
  const [seeding, setSeeding] = useState(false);

  const center = useMemo(() => ({ lat: position.lat, lng: position.lng }), [position.lat, position.lng]);

  const sportChips = useMemo(() => {
    const mine = user?.sports || [];
    return [...mine, ...SPORTS.map((s) => s.id).filter((id) => !mine.includes(id))];
  }, [user?.sports]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const base = { lat: center.lat, lng: center.lng, radiusKm, sport: sport === 'all' ? undefined : sport };
    try {
      const [g, c] = await Promise.all([
        view === 'clubs'
          ? Promise.resolve({ games: [] })
          : api('/games', {
              query: {
                ...base,
                when: view,
                age: fitsAge && user?.age ? user.age : undefined,
                skill: skill === 'any' ? undefined : skill,
                kind: kind === 'all' ? undefined : kind,
              },
            }),
        api('/clubs', { query: base }),
      ]);
      setGames(g.games);
      setClubs(c.clubs);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [center.lat, center.lng, radiusKm, sport, view, fitsAge, skill, kind, user?.age]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api('/demo/status').then(setDemo).catch(() => {});
  }, []);

  useEffect(() => setSelected(null), [view, sport]);

  // Live updates from other players
  const matches = useCallback(
    (g) => {
      if (!g.location || ['ended', 'cancelled'].includes(g.status)) return false;
      if (sport !== 'all' && g.sport !== sport) return false;
      if (kind !== 'all' && g.kind !== kind) return false;
      if (skill !== 'any' && g.skill !== 'any' && g.skill !== skill) return false;
      if (fitsAge && user?.age && (user.age < g.ageMin || user.age > g.ageMax)) return false;
      if (distanceKm(center, g.location) > radiusKm) return false;
      if (view === 'live') return g.status === 'live';
      if (view === 'today') return new Date(g.startsAt) <= endOfToday();
      if (view === 'week') return new Date(g.startsAt) <= new Date(Date.now() + 7 * 864e5);
      return false;
    },
    [sport, kind, skill, fitsAge, user?.age, center, radiusKm, view]
  );

  useSocketEvent('game:upsert', (g) => {
    const withDist = { ...g, distanceKm: g.location ? Math.round(distanceKm(center, g.location) * 10) / 10 : null };
    setGames((list) => {
      const exists = list.some((x) => x.id === g.id);
      if (!matches(g)) return exists ? list.filter((x) => x.id !== g.id) : list;
      return exists ? list.map((x) => (x.id === g.id ? withDist : x)) : [withDist, ...list];
    });
  });
  useSocketEvent('game:removed', ({ id }) => setGames((list) => list.filter((x) => x.id !== id)));
  useSocketEvent('demo:reseeded', () => load());

  const updateGame = (g) => setGames((list) => list.map((x) => (x.id === g.id ? { ...g, distanceKm: x.distanceKm } : x)));

  const selectedGame = selected?.type === 'game' ? games.find((g) => g.id === selected.id) : null;
  const selectedClub = selected?.type === 'club' ? clubs.find((c) => c.id === selected.id) : null;

  const quickJoin = async (g) => {
    if (g.kind === 'match') return navigate(`/games/${g.id}`);
    try {
      const d = await api(`/games/${g.id}/join`, { method: 'POST', query: center });
      updateGame(d.game);
      toast(`You’re in. ${g.status === 'live' ? 'Head over now.' : 'See you there.'}`);
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  };

  const seedDemo = async () => {
    setSeeding(true);
    try {
      const r = await api('/demo/seed', { method: 'POST', body: center });
      toast(`Added ${r.games} demo games and ${r.clubs} clubs around you`);
      await load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setSeeding(false);
    }
  };

  const findMe = async () => {
    try {
      await locate();
      setRecenter((n) => n + 1);
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  };

  const liveCount = games.filter((g) => g.status === 'live').length;
  const listCount = view === 'clubs' ? clubs.length : games.length;
  const activeFilters = (radiusKm !== 15) + !fitsAge + (skill !== 'any') + (kind !== 'all');
  const hasNothingNearby = !loading && !error && clubs.length === 0 && games.length === 0;

  const headline =
    view === 'clubs'
      ? `${plural(clubs.length, 'club')} within ${radiusKm} km`
      : view === 'live'
        ? `${plural(liveCount, 'game')} live within ${radiusKm} km`
        : `${plural(games.length, 'game')} ${view === 'today' ? 'today' : 'this week'}`;

  return (
    <div className={`explore explore--${mobileView}`}>
      <section className="explore__panel" aria-label="Games list">
        <div className="explore__head">
          <div className="explore__title">
            <h1 className="display-md">Find your game</h1>
            <button className="loc-chip" onClick={findMe} disabled={geoStatus === 'locating'}>
              <LocateFixed size={15} aria-hidden />
              {geoStatus === 'locating' ? 'Locating…' : source === 'gps' ? 'Near you' : source === 'default' ? 'Mangaluru (default)' : 'Saved location'}
            </button>
          </div>
          {geoError && source !== 'gps' && <p className="hint-line">{geoError} Showing {source === 'default' ? 'Mangaluru' : 'your last location'} for now.</p>}

          <Segmented label="When" value={view} onChange={setView} options={VIEWS} />

          <div className="chip-row" role="group" aria-label="Sport">
            <Chip active={sport === 'all'} onClick={() => setSport('all')}>All sports</Chip>
            {sportChips.map((id) => (
              <Chip key={id} active={sport === id} onClick={() => setSport(id)}>
                {sportOf(id).name}
              </Chip>
            ))}
          </div>

          <div className="explore__bar">
            <p className="explore__count" aria-live="polite">
              {loading ? 'Looking around…' : headline}
            </p>
            <button className="btn btn--ghost btn--sm" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal size={16} aria-hidden /> Filters{activeFilters ? ` (${activeFilters})` : ''}
            </button>
          </div>
        </div>

        <div className="explore__list">
          <ErrorNote error={error} onRetry={load} />
          {loading && listCount === 0 && (
            <div className="list-loading">
              <Spinner />
            </div>
          )}
          {view === 'clubs'
            ? clubs.map((c) => (
                <ClubCard key={c.id} club={c} active={hovered === c.id || selected?.id === c.id} onHover={setHovered} />
              ))
            : games.map((g) => (
                <GameCard key={g.id} game={g} active={hovered === g.id || selected?.id === g.id} onHover={setHovered} />
              ))}

          {!loading && !error && listCount === 0 && (
            <Empty
              title={view === 'live' ? 'Nobody’s playing nearby right now.' : view === 'clubs' ? 'No clubs in this area yet.' : 'Nothing scheduled here yet.'}
              action={
                <>
                  {view !== 'clubs' && (
                    <Link to={`/host?mode=${view === 'live' ? 'now' : 'later'}`} className="btn btn--volt">
                      {view === 'live' ? 'Start a game here' : 'Schedule a game'}
                    </Link>
                  )}
                  {radiusKm < 50 && (
                    <button className="btn btn--ghost" onClick={() => setRadiusKm(50)}>
                      Search 50 km
                    </button>
                  )}
                  {hasNothingNearby && demo.allowDemoSeed && (
                    <button className="btn btn--ghost" onClick={seedDemo} disabled={seeding}>
                      {seeding ? 'Adding…' : 'Add demo games around me'}
                    </button>
                  )}
                </>
              }
            >
              {view === 'live' ? 'Be the first. Mark your spot and people nearby will see it on the map.' : 'Try another sport, a bigger area, or host one yourself.'}
            </Empty>
          )}
        </div>
      </section>

      <section className="explore__map" aria-label="Map">
        <MapView
          center={center}
          me={source === 'default' ? null : center}
          games={view === 'clubs' ? [] : games}
          clubs={clubs}
          selected={selected || (hovered ? { type: view === 'clubs' ? 'club' : 'game', id: hovered } : null)}
          onSelect={setSelected}
          radiusKm={radiusKm}
          recenterToken={recenter}
          zoom={radiusKm > 20 ? 12 : 13}
        />

        <div className="map-actions">
          <button className="icon-btn icon-btn--float" onClick={findMe} aria-label="Center on my location">
            <LocateFixed size={20} />
          </button>
        </div>

        <div className="map-legend" aria-hidden>
          <span><i className="lg lg--live" />Playing now</span>
          <span><i className="lg lg--soon" />Scheduled</span>
          <span><i className="lg lg--club" />Club</span>
        </div>

        {selectedGame && (
          <div className="map-card" role="dialog" aria-label={selectedGame.title}>
            <button className="icon-btn map-card__close" onClick={() => setSelected(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="map-card__row">
              <SportArt sport={selectedGame.sport} size="xs" word={false} />
              <div className="map-card__info">
                <StatusBadge game={selectedGame} />
                <h3>{selectedGame.title}</h3>
                <p className="muted small">
                  {selectedGame.placeName}
                  {selectedGame.distanceKm != null && `, ${formatDistance(selectedGame.distanceKm)}`}
                </p>
              </div>
            </div>
            <div className="map-card__facts">
              <span>{formatWhen(selectedGame)}</span>
              <span>{selectedGame.spotsLeft ? `${selectedGame.spotsLeft} of ${selectedGame.maxPlayers} spots open` : 'Full'}</span>
              <span>{selectedGame.playersAge ? `Players aged ${selectedGame.playersAge.min}–${selectedGame.playersAge.max}` : ageLabel(selectedGame)}</span>
            </div>
            <div className="map-card__people">
              <AvatarStack users={selectedGame.players} total={selectedGame.playerCount} size={26} />
              <ReactionBar game={selectedGame} onChange={updateGame} compact />
            </div>
            <div className="map-card__actions">
              <Link to={`/games/${selectedGame.id}`} className="btn btn--ghost">Details</Link>
              {selectedGame.players.some((p) => p.id === user?.id) ? (
                <Link to={`/games/${selectedGame.id}`} className="btn btn--line">You’re in</Link>
              ) : (
                <button className="btn btn--volt" onClick={() => quickJoin(selectedGame)} disabled={selectedGame.spotsLeft === 0}>
                  {selectedGame.spotsLeft === 0 ? 'Full' : selectedGame.kind === 'match' ? 'Pick a side' : 'Join game'}
                </button>
              )}
            </div>
          </div>
        )}

        {selectedClub && (
          <div className="map-card" role="dialog" aria-label={selectedClub.name}>
            <button className="icon-btn map-card__close" onClick={() => setSelected(null)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="map-card__row">
              <SportArt sport={selectedClub.sports[0]} size="xs" word={false} />
              <div className="map-card__info">
                <span className="muted small">{CLUB_TYPES[selectedClub.type]}</span>
                <h3>{selectedClub.name}</h3>
                <p className="muted small">
                  <Star size={12} aria-hidden /> {selectedClub.rating.toFixed(1)}, {formatDistance(selectedClub.distanceKm)}
                </p>
              </div>
            </div>
            <div className="map-card__facts">
              <span>{selectedClub.sports.map((s) => sportOf(s).name).join(', ')}</span>
              <span>{selectedClub.liveCount ? `${selectedClub.liveCount} live now` : 'No live games'}</span>
            </div>
            <div className="map-card__actions">
              <Link to={`/clubs/${selectedClub.id}`} className="btn btn--volt">View club</Link>
            </div>
          </div>
        )}

        {!selectedGame && !selectedClub && (
        <div className="host-fab">
          <Link to="/host?mode=now" className="btn btn--volt btn--lg">
            <Plus size={18} aria-hidden /> I’m playing here
          </Link>
          <Link to="/host?mode=later" className="btn btn--dark btn--lg" aria-label="Schedule a game">
            <CalendarPlus size={18} aria-hidden />
            <span className="hide-sm">Schedule</span>
          </Link>
        </div>
        )}
      </section>

      <button className="view-toggle" onClick={() => setMobileView((v) => (v === 'map' ? 'list' : 'map'))}>
        {mobileView === 'map' ? <List size={18} aria-hidden /> : <MapIcon size={18} aria-hidden />}
        {mobileView === 'map' ? `List (${listCount})` : 'Map'}
      </button>

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <Field label={`Distance: within ${radiusKm} km`}>
          <input type="range" min={2} max={50} step={1} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} aria-label="Distance in km" />
        </Field>
        <Field label="Age" hint={user?.age ? `Only show games open to a ${user.age}-year-old` : 'Add your age in your profile to use this'}>
          <Segmented
            label="Age filter"
            value={fitsAge ? 'mine' : 'any'}
            onChange={(v) => setFitsAge(v === 'mine')}
            options={[
              { value: 'mine', label: 'Fits my age' },
              { value: 'any', label: 'Any age' },
            ]}
          />
        </Field>
        <Field label="Level">
          <Segmented label="Level" value={skill} onChange={setSkill} options={SKILLS.map((s) => ({ value: s.id, label: s.id === 'any' ? 'Any' : s.name }))} />
        </Field>
        <Field label="Type">
          <Segmented
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: 'All' },
              { value: 'open', label: 'Pick-up' },
              { value: 'match', label: 'Team match' },
              { value: 'session', label: 'Club session' },
            ]}
          />
        </Field>
        <div className="sheet__actions">
          <button
            className="btn btn--ghost"
            onClick={() => {
              setRadiusKm(15);
              setFitsAge(true);
              setSkill('any');
              setKind('all');
            }}
          >
            Reset
          </button>
          <button className="btn btn--volt" onClick={() => setFiltersOpen(false)}>
            Show {view === 'clubs' ? plural(clubs.length, 'club') : plural(games.length, 'game')}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
