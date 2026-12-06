import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Radio, CalendarClock, LocateFixed, Minus, Plus } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeo } from '../context/LocationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import MapView from '../components/MapView.jsx';
import { Field, Segmented, Chip, ErrorNote } from '../components/ui.jsx';
import { SPORTS, sportOf, GAME_TAGS, SKILLS } from '../lib/sports.js';
import { formatDistance } from '../lib/format.js';

function nextHourLocal() {
  const d = new Date(Date.now() + 60 * 60000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

const DURATIONS = [30, 60, 90, 120, 180, 240];

export default function HostGame() {
  const { user } = useAuth();
  const { position, locate } = useGeo();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [mode, setMode] = useState(params.get('mode') === 'later' ? 'later' : 'now');
  const [sport, setSport] = useState(user?.sports?.[0] || 'cricket');
  const [kind, setKind] = useState('open');
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState(nextHourLocal());
  const [duration, setDuration] = useState(90);
  const [point, setPoint] = useState({ lat: position.lat, lng: position.lng });
  const [placeName, setPlaceName] = useState('');
  const [clubId, setClubId] = useState(params.get('clubId') || '');
  const [clubs, setClubs] = useState([]);
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [ageMin, setAgeMin] = useState(16);
  const [ageMax, setAgeMax] = useState(60);
  const [skill, setSkill] = useState('any');
  const [tags, setTags] = useState([]);
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recenter, setRecenter] = useState(0);

  useEffect(() => {
    api('/clubs', { query: { lat: position.lat, lng: position.lng, radiusKm: 25 } })
      .then((d) => setClubs(d.clubs))
      .catch(() => {});
  }, [position.lat, position.lng]);

  // Prefill from a club link (/host?clubId=...)
  useEffect(() => {
    const c = clubs.find((x) => x.id === clubId);
    if (c) {
      setPoint(c.location);
      setPlaceName(c.name);
      if (!c.sports.includes(sport)) setSport(c.sports[0]);
      setRecenter((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, clubs.length]);

  const sportList = useMemo(() => {
    const mine = user?.sports || [];
    return [...mine, ...SPORTS.map((s) => s.id).filter((id) => !mine.includes(id))];
  }, [user?.sports]);

  const toggleTag = (t) => setTags((list) => (list.includes(t) ? list.filter((x) => x !== t) : list.length >= 6 ? list : [...list, t]));

  const useMyLocation = async () => {
    try {
      const p = await locate();
      setPoint({ lat: p.lat, lng: p.lng });
      setClubId('');
      setRecenter((n) => n + 1);
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  };

  const pickOnMap = (p) => {
    setPoint(p);
    setClubId('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (Number(ageMin) > Number(ageMax)) return setError('Minimum age must be lower than maximum age');
    if (mode === 'later' && new Date(startsAt) < new Date()) return setError('Pick a start time in the future');
    setBusy(true);
    try {
      const body = {
        sport,
        kind,
        title: title.trim() || undefined,
        startNow: mode === 'now',
        startsAt: mode === 'later' ? new Date(startsAt).toISOString() : undefined,
        durationMins: duration,
        lat: point.lat,
        lng: point.lng,
        placeName: placeName.trim() || undefined,
        clubId: clubId || undefined,
        maxPlayers: Number(maxPlayers),
        ageMin: Number(ageMin),
        ageMax: Number(ageMax),
        skill,
        tags,
        costPerHead: Number(cost) || 0,
        notes: notes.trim() || undefined,
        teamA: kind === 'match' ? teamA.trim() || undefined : undefined,
        teamB: kind === 'match' ? teamB.trim() || undefined : undefined,
      };
      const d = await api('/games', { method: 'POST', body });
      toast(mode === 'now' ? 'You’re live on the map. Players nearby can see you.' : 'Game scheduled. People can now react and join.');
      navigate(`/games/${d.game.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const selectedClub = clubs.find((c) => c.id === clubId);

  return (
    <div className="page page--narrow host">
      <h1 className="display-lg">Host a game</h1>
      <p className="muted">Put your game on the map so people nearby can find you and join.</p>

      <form className="form" onSubmit={submit}>
        <div className="mode-pick" role="radiogroup" aria-label="When">
          <button type="button" role="radio" aria-checked={mode === 'now'} className={`mode-card${mode === 'now' ? ' is-on' : ''}`} onClick={() => setMode('now')}>
            <Radio size={22} aria-hidden />
            <strong>I’m playing now</strong>
            <span>Show a live pin where you are. Others can walk over and join.</span>
          </button>
          <button type="button" role="radio" aria-checked={mode === 'later'} className={`mode-card${mode === 'later' ? ' is-on' : ''}`} onClick={() => setMode('later')}>
            <CalendarClock size={22} aria-hidden />
            <strong>Schedule for later</strong>
            <span>Pick a date and time. People react, sign up and get reminded in chat.</span>
          </button>
        </div>

        <Field label="Sport">
          <div className="chip-row chip-row--wrap">
            {sportList.map((id) => (
              <Chip key={id} active={sport === id} onClick={() => setSport(id)}>
                {sportOf(id).name}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Format">
          <Segmented
            label="Format"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'open', label: 'Pick-up game' },
              { value: 'match', label: 'Team vs team' },
            ]}
          />
        </Field>

        {kind === 'match' && (
          <div className="grid-2">
            <Field label="Your side" htmlFor="teamA">
              <input id="teamA" value={teamA} onChange={(e) => setTeamA(e.target.value)} placeholder="Team A" maxLength={30} />
            </Field>
            <Field label="Other side" htmlFor="teamB">
              <input id="teamB" value={teamB} onChange={(e) => setTeamB(e.target.value)} placeholder="Team B" maxLength={30} />
            </Field>
          </div>
        )}

        <Field label="Title" htmlFor="title" hint={`Leave empty to use “${sportOf(sport).name} ${kind === 'match' ? 'match' : 'game'}”`}>
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="e.g. Box cricket, 6 overs" />
        </Field>

        <div className="grid-2">
          {mode === 'later' && (
            <Field label="Starts" htmlFor="startsAt">
              <input id="startsAt" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
            </Field>
          )}
          <Field label={mode === 'now' ? 'Playing for' : 'Duration'} htmlFor="duration">
            <select id="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {DURATIONS.map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Where" hint="Tap the map to move the pin, or pick a club.">
          <div className="pick-map">
            <MapView center={point} zoom={15} pick={point} onPick={pickOnMap} recenterToken={recenter} className="map--pick" />
            <button type="button" className="btn btn--dark btn--sm pick-map__me" onClick={useMyLocation}>
              <LocateFixed size={15} aria-hidden /> Use my location
            </button>
          </div>
        </Field>

        <div className="grid-2">
          <Field label="At a club" htmlFor="club">
            <select id="club" value={clubId} onChange={(e) => setClubId(e.target.value)}>
              <option value="">No club, use the pin</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({formatDistance(c.distanceKm)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Place name" htmlFor="placeName">
            <input id="placeName" value={placeName} onChange={(e) => setPlaceName(e.target.value)} maxLength={80} placeholder={selectedClub?.name || 'e.g. Ground behind the school'} />
          </Field>
        </div>

        <div className="grid-3">
          <Field label="Players needed (incl. you)">
            <div className="stepper">
              <button type="button" onClick={() => setMaxPlayers((n) => Math.max(2, n - 1))} aria-label="Fewer players">
                <Minus size={16} />
              </button>
              <output aria-live="polite">{maxPlayers}</output>
              <button type="button" onClick={() => setMaxPlayers((n) => Math.min(50, n + 1))} aria-label="More players">
                <Plus size={16} />
              </button>
            </div>
          </Field>
          <Field label="Youngest" htmlFor="ageMin">
            <input id="ageMin" type="number" min={16} max={99} value={ageMin} onChange={(e) => setAgeMin(e.target.value)} />
          </Field>
          <Field label="Oldest" htmlFor="ageMax">
            <input id="ageMax" type="number" min={16} max={99} value={ageMax} onChange={(e) => setAgeMax(e.target.value)} />
          </Field>
        </div>

        <Field label="Level">
          <Segmented label="Level" value={skill} onChange={setSkill} options={SKILLS.map((s) => ({ value: s.id, label: s.name }))} />
        </Field>

        <Field label="Tags" hint="Up to 6">
          <div className="chip-row chip-row--wrap">
            {GAME_TAGS.map((t) => (
              <Chip key={t} active={tags.includes(t)} onClick={() => toggleTag(t)}>
                {t}
              </Chip>
            ))}
          </div>
        </Field>

        <div className="grid-2">
          <Field label="Cost per player (₹)" htmlFor="cost" hint="Leave empty if it’s free">
            <input id="cost" type="number" min={0} max={10000} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" />
          </Field>
        </div>

        <Field label="Note for players" htmlFor="notes" hint={`${notes.length}/280`}>
          <textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={280} placeholder="What to bring, how to find you, house rules…" />
        </Field>

        {error && (
          <ErrorNote error={error} />
        )}
        {error.includes('Pro') && (
          <p className="small">
            <Link to="/plans" className="link">See Pro plans</Link>
          </p>
        )}

        <button className="btn btn--volt btn--lg btn--block" disabled={busy}>
          {busy ? 'Posting…' : mode === 'now' ? 'Go live on the map' : 'Schedule game'}
        </button>
      </form>
    </div>
  );
}
