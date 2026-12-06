import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Trophy } from 'lucide-react';
import { api } from '../lib/api.js';
import { useSocketEvent } from '../context/RealtimeContext.jsx';
import SportArt from '../components/SportArt.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { PageLoader, ErrorNote, Empty } from '../components/ui.jsx';
import { timeAgo, formatWhen } from '../lib/format.js';

function ChannelRow({ ch, active, onOpen }) {
  return (
    <li>
      <button className={`channel${active ? ' is-on' : ''}`} onClick={() => onOpen(ch.room)}>
        <SportArt sport={ch.sport} size="xs" word={false} />
        <span className="channel__body">
          <span className="channel__top">
            <strong className="truncate">{ch.title}</strong>
            {ch.lastMessage && <time>{timeAgo(ch.lastMessage.createdAt)}</time>}
          </span>
          <span className="channel__last truncate">
            {ch.status === 'live' && <span className="live-dot" aria-label="Live" />}
            {ch.lastMessage ? `${ch.lastMessage.author.split(' ')[0]}: ${ch.lastMessage.text}` : ch.subtitle}
          </span>
        </span>
      </button>
    </li>
  );
}

export default function Community() {
  const [params, setParams] = useSearchParams();
  const room = params.get('room');
  const [channels, setChannels] = useState(null);
  const [leaders, setLeaders] = useState([]);
  const [extra, setExtra] = useState(null);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [c, l] = await Promise.all([api('/community/channels'), api('/community/leaderboard')]);
      setChannels(c);
      setLeaders(l.leaders);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the "last message" preview fresh for rooms in the list.
  useSocketEvent('chat:new', (m) => {
    setChannels((c) => {
      if (!c) return c;
      const patch = (list) =>
        list.map((ch) => (ch.room === m.room ? { ...ch, lastMessage: { text: m.text, createdAt: m.createdAt, author: m.user.name } } : ch));
      return { games: patch(c.games), clubs: patch(c.clubs), sports: patch(c.sports) };
    });
  });

  const all = useMemo(() => (channels ? [...channels.games, ...channels.clubs, ...channels.sports] : []), [channels]);
  const current = all.find((c) => c.room === room) || (extra?.room === room ? extra : null);

  useEffect(() => {
    if (!room || !channels || all.some((c) => c.room === room)) return;
    api('/community/room', { query: { room } })
      .then((d) => setExtra(d.room))
      .catch((e) => setError(e.message));
  }, [room, channels, all]);

  const open = (r) => setParams({ room: r });

  if (!channels && !error) return <PageLoader />;

  const mySports = channels?.sports.filter((s) => s.mine) || [];
  const otherSports = channels?.sports.filter((s) => !s.mine) || [];

  return (
    <div className={`community${room ? ' has-room' : ''}`}>
      <aside className="community__list">
        <h1 className="display-md">Community</h1>
        <ErrorNote error={error} onRetry={load} />
        {channels && (
          <>
            {channels.games.length > 0 && (
              <section>
                <h2 className="label">Your games</h2>
                <ul className="channels">
                  {channels.games.map((ch) => (
                    <ChannelRow key={ch.room} ch={{ ...ch, subtitle: `${formatWhen(ch)}, ${ch.subtitle}` }} active={ch.room === room} onOpen={open} />
                  ))}
                </ul>
              </section>
            )}
            {channels.clubs.length > 0 && (
              <section>
                <h2 className="label">Your clubs</h2>
                <ul className="channels">
                  {channels.clubs.map((ch) => (
                    <ChannelRow key={ch.room} ch={ch} active={ch.room === room} onOpen={open} />
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h2 className="label">Your sports</h2>
              <ul className="channels">
                {mySports.map((ch) => (
                  <ChannelRow key={ch.room} ch={ch} active={ch.room === room} onOpen={open} />
                ))}
              </ul>
              {showAll ? (
                <ul className="channels">
                  {otherSports.map((ch) => (
                    <ChannelRow key={ch.room} ch={ch} active={ch.room === room} onOpen={open} />
                  ))}
                </ul>
              ) : (
                <button className="btn btn--ghost btn--sm" onClick={() => setShowAll(true)}>
                  Show {otherSports.length} more sports
                </button>
              )}
            </section>
            {leaders.length > 0 && (
              <section className="leaders">
                <h2 className="label"><Trophy size={14} aria-hidden /> Most check-ins</h2>
                <ol>
                  {leaders.slice(0, 5).map((l, i) => (
                    <li key={l.id}>
                      <span className="leaders__rank">{i + 1}</span>
                      <Link to={`/u/${l.id}`}>
                        <Avatar user={l} size={28} />
                        <span className="truncate">{l.name}</span>
                      </Link>
                      <span className="muted small">{l.checkIns} games</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </aside>

      <section className="community__chat">
        {room && current ? (
          <>
            <header className="chat-head">
              <button className="icon-btn show-sm" onClick={() => setParams({})} aria-label="Back to chats">
                <ArrowLeft size={20} />
              </button>
              <SportArt sport={current.sport} size="xs" word={false} />
              <div className="chat-head__text">
                <strong>{current.title}</strong>
                <span className="muted small">{current.subtitle}</span>
              </div>
              {current.kind === 'game' && <Link to={`/games/${current.gameId}`} className="btn btn--ghost btn--sm">View game</Link>}
              {current.kind === 'club' && <Link to={`/clubs/${current.clubId}`} className="btn btn--ghost btn--sm">View club</Link>}
            </header>
            <ChatPanel key={room} room={room} />
          </>
        ) : room ? (
          <PageLoader />
        ) : (
          <Empty title="Pick a chat on the left.">Game chats open when you join a game. Sport crews are open to everyone nearby.</Empty>
        )}
      </section>
    </div>
  );
}
