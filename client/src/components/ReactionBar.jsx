import { useState } from 'react';
import { api } from '../lib/api.js';
import { REACTIONS } from '../lib/sports.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

/** Tap an emoji to react to a game. Reactions show on the map pin too. */
export default function ReactionBar({ game, onChange, compact = false }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(null);

  const react = async (emoji) => {
    if (!user) return toast('Log in to react', { type: 'error' });
    setBusy(emoji);
    try {
      const d = await api(`/games/${game.id}/react`, { method: 'POST', body: { emoji } });
      onChange?.(d.game);
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`reactions${compact ? ' reactions--compact' : ''}`} role="group" aria-label="React to this game">
      {REACTIONS.map((emoji) => {
        const r = game.reactions?.find((x) => x.emoji === emoji);
        const mine = !!(user && r?.users?.includes(user.id));
        return (
          <button
            key={emoji}
            type="button"
            className={`reaction${mine ? ' is-mine' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              react(emoji);
            }}
            disabled={busy === emoji}
            aria-pressed={mine}
            aria-label={`${emoji} ${r?.count || 0}`}
          >
            <span aria-hidden>{emoji}</span>
            {r?.count ? <span className="reaction__n">{r.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
