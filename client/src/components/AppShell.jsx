import { NavLink, Outlet, Link } from 'react-router-dom';
import { Compass, Building2, Plus, MessagesSquare, UserRound, Crown } from 'lucide-react';
import Logo from './Logo.jsx';
import NotificationsButton from './NotificationsPanel.jsx';
import { Avatar } from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';

const NAV = [
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/clubs', label: 'Clubs', icon: Building2 },
  { to: '/host', label: 'Host', icon: Plus, primary: true },
  { to: '/community', label: 'Community', icon: MessagesSquare },
  { to: '/me', label: 'Me', icon: UserRound },
];

export default function AppShell() {
  const { user } = useAuth();
  const { connected } = useRealtime();
  return (
    <div className="shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <aside className="rail" aria-label="Main">
        <Link to="/explore" className="rail__logo" aria-label="PULSE home">
          <Logo />
        </Link>
        <nav className="rail__nav">
          {NAV.map(({ to, label, icon: Icon, primary }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `rail__link${primary ? ' rail__link--primary' : ''}${isActive ? ' is-active' : ''}`}>
              <Icon size={20} aria-hidden />
              <span>{primary ? 'Host a game' : label}</span>
            </NavLink>
          ))}
          <NavLink to="/plans" className={({ isActive }) => `rail__link${isActive ? ' is-active' : ''}`}>
            <Crown size={20} aria-hidden />
            <span>{user?.plan === 'pro' ? 'Pro member' : 'Go Pro'}</span>
          </NavLink>
        </nav>
        <div className="rail__foot">
          <NotificationsButton align="left" />
          {user && (
            <Link to="/me" className="rail__me">
              <Avatar user={user} size={34} />
              <span>
                <strong>{user.name.split(' ')[0]}</strong>
                <small className={connected ? 'online' : 'offline'}>{connected ? 'Online' : 'Reconnecting…'}</small>
              </span>
            </Link>
          )}
        </div>
      </aside>

      <header className="topbar">
        <Link to="/explore" aria-label="PULSE home">
          <Logo size={24} />
        </Link>
        <NotificationsButton />
      </header>

      <main id="main" className="main">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, primary }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `tabbar__link${primary ? ' tabbar__link--primary' : ''}${isActive ? ' is-active' : ''}`}>
            <Icon size={primary ? 22 : 20} aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
