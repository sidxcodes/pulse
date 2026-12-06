import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import SportArt from '../components/SportArt.jsx';
import { Field, ErrorNote } from '../components/ui.jsx';
import { safeNext } from '../lib/nav.js';

export default function Auth({ mode }) {
  const isSignup = mode === 'signup';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const next = safeNext(`?${params.toString()}`);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = isSignup ? await register(form.name, form.email, form.password) : await login(form.email, form.password);
      navigate(!user.onboarded ? '/onboarding' : next || '/explore', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const useDemo = () => setForm((f) => ({ ...f, email: 'demo@pulse.app', password: 'pulse123' }));

  return (
    <div className="auth">
      <div className="auth__art">
        <SportArt sport={isSignup ? 'football' : 'cricket'} size="hero" />
        <p className="auth__quote">{isSignup ? 'Your people are already out there. Go find them.' : 'Good to see you. The pitch is waiting.'}</p>
      </div>
      <div className="auth__panel">
        <Link to="/" aria-label="PULSE home">
          <Logo tagline />
        </Link>
        <h1 className="display-md">{isSignup ? 'Create your account' : 'Log in'}</h1>
        <p className="muted">
          {isSignup ? 'Already have one? ' : 'New here? '}
          <Link to={isSignup ? '/login' : '/signup'} className="link">
            {isSignup ? 'Log in' : 'Create an account'}
          </Link>
        </p>
        <form className="form" onSubmit={submit} noValidate>
          {isSignup && (
            <Field label="Your name" htmlFor="name">
              <input id="name" value={form.name} onChange={set('name')} autoComplete="name" required minLength={2} maxLength={40} />
            </Field>
          )}
          <Field label="Email" htmlFor="email">
            <input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
          </Field>
          <Field label="Password" htmlFor="password" hint={isSignup ? 'At least 6 characters' : undefined}>
            <input
              id="password"
              type="password"
              value={form.password}
              onChange={set('password')}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={6}
            />
          </Field>
          <ErrorNote error={error} />
          <button className="btn btn--volt btn--lg btn--block" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
          </button>
          {!isSignup && (
            <button type="button" className="btn btn--ghost btn--block" onClick={useDemo}>
              Fill in the demo account
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
