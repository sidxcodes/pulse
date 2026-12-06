import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SportArt from '../components/SportArt.jsx';
import Logo from '../components/Logo.jsx';
import { Field, Segmented, ProgressRing, ErrorNote } from '../components/ui.jsx';
import { SPORTS, CATEGORIES, GOALS } from '../lib/sports.js';

const STEPS = ['sports', 'about', 'goals'];

export default function Onboarding() {
  const { user, saveProfile, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [sports, setSports] = useState(user?.sports || []);
  const [age, setAge] = useState(user?.age ?? '');
  const [city, setCity] = useState(user?.city || '');
  const [skill, setSkill] = useState(user?.skill || 'intermediate');
  const [goals, setGoals] = useState(user?.goals || []);
  const [weeklyGoal, setWeeklyGoal] = useState(user?.weeklyGoal || 3);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const ageNum = Number(age);
  const ageOk = Number.isInteger(ageNum) && ageNum >= 16 && ageNum <= 99;

  const canNext = step === 0 ? sports.length > 0 : step === 1 ? ageOk : true;

  const next = async () => {
    setError('');
    if (step < STEPS.length - 1) return setStep(step + 1);
    setBusy(true);
    try {
      await saveProfile({ sports, age: ageNum, city: city.trim(), skill, goals, weeklyGoal, onboarded: true });
      toast('You’re all set. Here’s what’s on near you.');
      navigate('/explore', { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="onboard">
      <header className="onboard__head">
        {step > 0 ? (
          <button className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Back">
            <ArrowLeft size={20} />
          </button>
        ) : (
          <Logo size={24} />
        )}
        <div className="dots" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>
        <button className="btn btn--ghost btn--sm" onClick={logout}>Log out</button>
      </header>

      {step === 0 && (
        <section className="onboard__step">
          <h1 className="display-lg">What gets you moving?</h1>
          <p className="muted">Pick everything you play. We’ll show these first on the map and in chats.</p>
          {CATEGORIES.map((cat) => (
            <div key={cat.id} className="onboard__group">
              <h2 className="label">{cat.name}</h2>
              <div className="sport-grid">
                {SPORTS.filter((s) => s.category === cat.id).map((s) => {
                  const on = sports.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`sport-pick${on ? ' is-on' : ''}`}
                      onClick={() => toggle(sports, setSports, s.id)}
                      aria-pressed={on}
                    >
                      <SportArt sport={s.id} size="pick" />
                      <span className="sport-pick__check" aria-hidden>{on && <Check size={14} />}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {step === 1 && (
        <section className="onboard__step onboard__step--narrow">
          <h1 className="display-lg">A bit about you</h1>
          <p className="muted">Games can be set for an age range, so we need your age to match you with the right ones. Others only see the age range of a group.</p>
          <Field label="Age" htmlFor="age" error={age !== '' && !ageOk ? 'PULSE is for people aged 16 and over' : ''}>
            <input id="age" type="number" inputMode="numeric" min={16} max={99} value={age} onChange={(e) => setAge(e.target.value)} />
          </Field>
          <Field label="City or area" htmlFor="city" hint="Optional. Shown on your profile.">
            <input id="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} placeholder="Mangaluru" />
          </Field>
          <Field label="Your usual level">
            <Segmented
              label="Skill level"
              value={skill}
              onChange={setSkill}
              options={[
                { value: 'beginner', label: 'Beginner' },
                { value: 'intermediate', label: 'Intermediate' },
                { value: 'advanced', label: 'Advanced' },
              ]}
            />
          </Field>
        </section>
      )}

      {step === 2 && (
        <section className="onboard__step onboard__step--narrow">
          <h1 className="display-lg">Set your goals</h1>
          <p className="muted">Small steps, big progress. We track games you check in to against your weekly target.</p>
          <div className="goal-ring">
            <ProgressRing value={(Math.min(weeklyGoal, 7) / 7) * 100} size={170}>
              <strong className="display-md">{weeklyGoal}</strong>
              <span className="muted small">games a week</span>
            </ProgressRing>
            <input
              type="range"
              min={1}
              max={7}
              value={weeklyGoal}
              onChange={(e) => setWeeklyGoal(Number(e.target.value))}
              aria-label="Games per week"
            />
          </div>
          <div className="goal-list">
            {GOALS.map((g) => {
              const on = goals.includes(g.id);
              return (
                <button key={g.id} type="button" className={`goal${on ? ' is-on' : ''}`} onClick={() => toggle(goals, setGoals, g.id)} aria-pressed={on}>
                  <span>
                    <strong>{g.id}</strong>
                    <small>{g.hint}</small>
                  </span>
                  <span className="goal__check" aria-hidden>{on && <Check size={14} />}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <footer className="onboard__foot">
        <ErrorNote error={error} />
        <button className="btn btn--volt btn--lg btn--block" disabled={!canNext || busy} onClick={next}>
          {step < STEPS.length - 1 ? 'Next' : busy ? 'Saving…' : 'Start playing'}
        </button>
        {step === 0 && <p className="muted small center">{sports.length ? `${sports.length} selected` : 'Pick at least one'}</p>}
      </footer>
    </div>
  );
}
