import { Link } from 'react-router-dom';
import { initials } from '../lib/format.js';

export function Avatar({ user, size = 36, link = false, ring = false }) {
  if (!user) return null;
  const hue = user.avatarHue ?? 90;
  const el = (
    <span
      className={`avatar${ring ? ' avatar--ring' : ''}${user.plan === 'pro' ? ' avatar--pro' : ''}`}
      style={{ '--size': `${size}px`, '--hue': hue }}
      title={user.name}
    >
      {initials(user.name)}
    </span>
  );
  return link ? (
    <Link to={`/u/${user.id}`} className="avatar-link" aria-label={`${user.name}'s profile`}>
      {el}
    </Link>
  ) : (
    el
  );
}

export function AvatarStack({ users = [], max = 4, size = 30, total }) {
  const shown = users.slice(0, max);
  const extra = (total ?? users.length) - shown.length;
  return (
    <span className="avatar-stack" style={{ '--size': `${size}px` }}>
      {shown.map((u) => (
        <Avatar key={u.id} user={u} size={size} ring />
      ))}
      {extra > 0 && <span className="avatar avatar--more" style={{ '--size': `${size}px` }}>+{extra}</span>}
    </span>
  );
}
