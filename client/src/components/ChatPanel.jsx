import { useCallback, useEffect, useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useRealtime, useSocketEvent } from '../context/RealtimeContext.jsx';
import { Avatar } from './Avatar.jsx';
import { Spinner, ErrorNote } from './ui.jsx';
import { formatTime, formatDay } from '../lib/format.js';

export default function ChatPanel({ room, placeholder = 'Message the group', emptyText = 'No messages yet. Say hi.' }) {
  const { user } = useAuth();
  const { socket, connected } = useRealtime();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(null);
  const listRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const d = await api('/community/messages', { query: { room } });
      setMessages(d.messages);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [room]);

  useEffect(() => {
    setMessages([]);
    load();
  }, [load]);

  useEffect(() => {
    if (!socket || !connected) return undefined;
    socket.emit('room:join', room, (res) => {
      if (res && !res.ok) setError(res.error);
    });
    return () => socket.emit('room:leave', room);
  }, [socket, connected, room]);

  useSocketEvent('chat:new', (msg) => {
    if (msg.room !== room) return;
    setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
    setTyping((t) => (t && t.id === msg.user.id ? null : t));
  });

  useSocketEvent('chat:typing', (p) => {
    if (p.room !== room || p.user.id === user?.id) return;
    setTyping(p.user);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(null), 2500);
  });

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing]);

  const onType = (v) => {
    setText(v);
    if (socket && connected && Date.now() - lastTypingSent.current > 1500) {
      lastTypingSent.current = Date.now();
      socket.emit('chat:typing', room);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    const add = (m) => setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
    try {
      if (socket && connected) {
        const res = await new Promise((resolve) => {
          const t = setTimeout(() => resolve({ ok: false, error: 'Message timed out. Try again.' }), 6000);
          socket.emit('chat:send', { room, text: body }, (r) => {
            clearTimeout(t);
            resolve(r);
          });
        });
        if (!res?.ok) throw new Error(res?.error || 'Message not sent');
        add(res.message);
      } else {
        const d = await api('/community/messages', { method: 'POST', body: { room, text: body } });
        add(d.message);
      }
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="chat">
      <div className="chat__list" ref={listRef}>
        {loading && <div className="chat__loading"><Spinner /></div>}
        {!loading && messages.length === 0 && !error && <p className="chat__empty">{emptyText}</p>}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const mine = m.user.id === user?.id;
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          const grouped = !newDay && prev && prev.user.id === m.user.id && new Date(m.createdAt) - new Date(prev.createdAt) < 5 * 60000;
          return (
            <div key={m.id}>
              {newDay && <p className="chat__day">{formatDay(m.createdAt)}</p>}
              <div className={`msg${mine ? ' msg--mine' : ''}${grouped ? ' msg--grouped' : ''}`}>
                {!mine && <div className="msg__avatar">{!grouped && <Avatar user={m.user} size={30} link />}</div>}
                <div className="msg__bubble">
                  {!mine && !grouped && <span className="msg__name">{m.user.name}</span>}
                  <span className="msg__text">{m.text}</span>
                  <span className="msg__time">{formatTime(m.createdAt)}</span>
                </div>
              </div>
            </div>
          );
        })}
        {typing && <p className="chat__typing">{typing.name.split(' ')[0]} is typing…</p>}
      </div>
      <ErrorNote error={error} onRetry={messages.length ? undefined : load} />
      <form className="chat__form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={placeholder}
          maxLength={500}
          aria-label="Message"
        />
        <button className="btn btn--volt btn--icon" disabled={!text.trim() || sending} aria-label="Send message">
          <SendHorizontal size={18} />
        </button>
      </form>
    </div>
  );
}
