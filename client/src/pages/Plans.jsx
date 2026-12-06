import { useState } from 'react';
import { Check } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SportArt from '../components/SportArt.jsx';

const PRO = ['Host unlimited games at once', 'Pro badge on your profile and pins', 'Book club sessions first', 'Member discounts at partner clubs', 'Progress tracking and goal history'];
const FREE = ['Find and join any game', 'Host up to 3 games at a time', 'Group chats and sport crews', 'Check-ins and kudos'];

export default function Plans() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const isPro = user?.plan === 'pro';

  const choose = async (plan) => {
    setBusy(true);
    try {
      const d = await api('/users/me/plan', { method: 'POST', body: { plan } });
      setUser(d.user);
      toast(plan === 'pro' ? 'Pro trial started. Host as many games as you like.' : 'You’re on the free plan now.');
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow plans">
      <div className="plans__art">
        <SportArt sport="basketball" size="banner" />
      </div>
      <h1 className="display-xl">Play more.<br />Belong here.</h1>
      <p className="muted">Choose the plan that fits how often you play. Cancel any time.</p>

      <article className={`plan plan--pro${isPro ? ' is-current' : ''}`}>
        <span className="plan__flag">Most popular</span>
        <h2>PULSE Pro</h2>
        <p className="plan__price"><strong>₹249</strong> /month</p>
        <ul>
          {PRO.map((f) => (
            <li key={f}><Check size={16} aria-hidden /> {f}</li>
          ))}
        </ul>
        {isPro ? (
          <button className="btn btn--line btn--lg btn--block" disabled>You’re on Pro</button>
        ) : (
          <button className="btn btn--volt btn--lg btn--block" onClick={() => choose('pro')} disabled={busy}>
            Start 14-day free trial
          </button>
        )}
        <p className="muted small center">Demo build: no payment is taken.</p>
      </article>

      <article className={`plan${!isPro ? ' is-current' : ''}`}>
        <h2>Free</h2>
        <p className="plan__price"><strong>₹0</strong> /month</p>
        <ul>
          {FREE.map((f) => (
            <li key={f}><Check size={16} aria-hidden /> {f}</li>
          ))}
        </ul>
        {isPro ? (
          <button className="btn btn--ghost btn--block" onClick={() => choose('free')} disabled={busy}>Switch to Free</button>
        ) : (
          <p className="muted small">Your current plan</p>
        )}
      </article>
    </div>
  );
}
