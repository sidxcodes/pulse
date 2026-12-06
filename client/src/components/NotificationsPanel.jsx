import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { timeAgo } from '../lib/format.js';

export default function NotificationsButton({ align = 'right' }) {
  const { notifications, unread, markAllRead } = useRealtime();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    setOpen((o) => !o);
    if (!open && unread) markAllRead();
  };

  return (
    <div className={`notif notif--${align}`} ref={ref}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} aria-expanded={open}>
        <Bell size={20} />
        {unread > 0 && <span className="notif__dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="notif__panel" role="dialog" aria-label="Notifications">
          <p className="notif__head">Notifications</p>
          {notifications.length === 0 ? (
            <p className="notif__empty">When people join your games, react or send kudos, you’ll see it here.</p>
          ) : (
            <ul>
              {notifications.map((n) => (
                <li key={n.id} className={n.read ? '' : 'is-new'}>
                  {n.link ? (
                    <Link to={n.link} onClick={() => setOpen(false)}>
                      <span>{n.text}</span>
                      <time>{timeAgo(n.createdAt)}</time>
                    </Link>
                  ) : (
                    <div>
                      <span>{n.text}</span>
                      <time>{timeAgo(n.createdAt)}</time>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
