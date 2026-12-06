import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, LogOut, Crown, MapPin } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Avatar } from '../components/Avatar.jsx';
import GameCard from '../components/GameCard.jsx';
import { PageLoader, ProgressRing, Empty, Sheet, Field, Segmented, Chip, ErrorNote } from '../components/ui.jsx';
import { SPORTS, sportOf, KUDOS } from '../lib/sports.js';

function EditProfile({ open, onClose, user, onSaved }) {
  const { saveProfile } = useAuth();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ name: user.name, age: user.age ?? '', city: user.city, bio: user.bio, sports: user.sports, skill: user.skill, weeklyGoal: user.weeklyGoal });
      setError('');
    }
  }, [open, user]);

  if (!open || !form) return null;
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await saveProfile({ ...form, age: Number(form.age), weeklyGoal: Number(form.weeklyGoal) });
      onSaved(u);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Edit profile" wide>
      <form className="form" onSubmit={save}>
        <div className="grid-2">
          <Field label="Name" htmlFor="p-name">
            <input id="p-name" value={form.name} onChange={set('name')} maxLength={40} />
          </Field>
          <Field label="Age" htmlFor="p-age">
            <input id="p-age" type="number" min={16} max={99} value={form.age} onChange={set('age')} />
          </Field>
        </div>
        <Field label="City or area" htmlFor="p-city">
          <input id="p-city" value={form.city} onChange={set('city')} maxLength={60} />
        </Field>
        <Field label="Bio" htmlFor="p-bio" hint={`${form.bio.length}/160`}>
          <textarea id="p-bio" rows={2} value={form.bio} onChange={set('bio')} maxLength={160} />
        </Field>
        <Field label="Level">
          <Segmented label="Level" value={form.skill} onChange={set('skill')} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }]} />
        </Field>
        <Field label={`Weekly goal: ${form.weeklyGoal} games`}>
          <input type="range" min={1} max={7} value={form.weeklyGoal} onChange={set('weeklyGoal')} aria-label="Weekly goal" />
        </Field>
        <Field label="Sports">
          <div className="chip-row chip-row--wrap">
            {SPORTS.map((s) => (
              <Chip key={s.id} active={form.sports.includes(s.id)} onClick={() => set('sports')(form.sports.includes(s.id) ? form.sports.filter((x) => x !== s.id) : [...form.sports, s.id])}>
                {s.name}
              </Chip>
            ))}
          </div>
        </Field>
        <ErrorNote error={error} />
        <button className="btn btn--volt btn--lg btn--block" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Sheet>
  );
}

export default function Profile({ self = false }) {
  const params = useParams();
  const { user: me, logout } = useAuth();
  const { toast } = useToast();
  const id = self ? me?.id : params.id;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api(`/users/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => {
    setData(null);
    if (id) load();
  }, [id, load]);

  if (error && !data) return <div className="page"><Empty title="Player not found.">{error}</Empty></div>;
  if (!data) return <PageLoader />;

  const { user, stats, upcoming } = data;
  const isMe = me?.id === user.id;
  const facts = [user.age ? `${user.age}` : null, user.city || null].filter(Boolean).join(', ');
  const kudosTotal = Object.values(user.kudos).reduce((a, b) => a + b, 0);

  return (
    <div className="page profile">
      <header className="profile__head">
        <Avatar user={user} size={88} />
        <div className="profile__id">
          <h1 className="display-lg">
            {user.name} {user.plan === 'pro' && <span className="badge badge--volt"><Crown size={12} aria-hidden /> Pro</span>}
          </h1>
          {facts && <p className="muted"><MapPin size={14} aria-hidden /> {facts}</p>}
          {user.bio && <p className="profile__bio">{user.bio}</p>}
          <div className="tag-row">
            <span className="tag tag--quiet">{user.skill[0].toUpperCase() + user.skill.slice(1)}</span>
            {user.sports.map((s) => (
              <span key={s} className="tag">{sportOf(s).name}</span>
            ))}
          </div>
        </div>
        {isMe && (
          <div className="profile__actions">
            <button className="btn btn--ghost btn--sm" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden /> Edit</button>
            <button className="btn btn--ghost btn--sm" onClick={() => { logout(); toast('Logged out'); }}><LogOut size={15} aria-hidden /> Log out</button>
          </div>
        )}
      </header>

      <div className="profile__grid">
        <section className="panel goal-panel">
          <ProgressRing value={stats.goalProgress} size={150}>
            <strong className="display-md">{stats.goalProgress}%</strong>
            <span className="muted small">weekly goal</span>
          </ProgressRing>
          <div>
            <h2>{stats.gamesThisWeek} of {stats.weeklyGoal} games this week</h2>
            <p className="muted small">
              {stats.gamesThisWeek >= stats.weeklyGoal ? 'Goal reached. Anything more is a bonus.' : `${stats.weeklyGoal - stats.gamesThisWeek} more to hit the goal.`}
            </p>
            {isMe && stats.gamesThisWeek < stats.weeklyGoal && <Link to="/explore" className="btn btn--volt btn--sm">Find a game</Link>}
          </div>
        </section>

        <section className="panel stats">
          <div><strong>{stats.gamesJoined}</strong><span>Games joined</span></div>
          <div><strong>{stats.checkIns}</strong><span>Showed up</span></div>
          <div><strong>{stats.hosted}</strong><span>Hosted</span></div>
          <div>
            <strong>{stats.reliability == null ? 'New' : `${stats.reliability}%`}</strong>
            <span>Reliability</span>
          </div>
        </section>

        <section className="panel kudos">
          <h2>Kudos <span className="muted">{kudosTotal}</span></h2>
          <ul>
            {KUDOS.map((k) => (
              <li key={k.id}>
                <span aria-hidden>{k.icon}</span>
                <strong>{user.kudos[k.id] || 0}</strong>
                <span className="muted small">{k.name}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="block">
        <h2>{isMe ? 'Your upcoming games' : 'Upcoming games'}</h2>
        {upcoming.length === 0 ? (
          <Empty title="Nothing on the calendar." action={isMe ? <Link to="/explore" className="btn btn--volt">Explore games</Link> : null} />
        ) : (
          <div className="card-grid">
            {upcoming.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
        )}
      </section>

      {isMe && <EditProfile open={editing} onClose={() => setEditing(false)} user={me} onSaved={() => load()} />}
    </div>
  );
}
