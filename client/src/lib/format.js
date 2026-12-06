const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const shortDay = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric' });

const validDate = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return d != null && !Number.isNaN(date.getTime()) ? date : null;
};

// Formatters never throw: a missing or bad date renders as an empty string instead of crashing the page.
export const formatTime = (d) => {
  const date = validDate(d);
  return date ? timeFmt.format(date).replace(/[\u202f\u00a0]/g, ' ').toLowerCase() : '';
};

function dayLabel(date) {
  const d = validDate(date);
  if (!d) return '';
  const today = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(d) - start(today)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return dayFmt.format(d);
}

export const formatDay = dayLabel;
export const formatShortDay = (d) => {
  const date = validDate(d);
  return date ? shortDay.format(date) : '';
};

/** Status-aware one-liner, e.g. "Live, ends 7:30 pm" or "Tomorrow, 6:00 am". */
export function formatWhen(game) {
  if (!game) return '';
  if (game.status === 'live') return game.endsAt ? `Live, ends ${formatTime(game.endsAt)}` : 'Live now';
  if (game.status === 'ended') return `Ended ${dayLabel(game.endsAt).toLowerCase()}`;
  if (game.status === 'cancelled') return 'Cancelled';
  const mins = Math.round((new Date(game.startsAt) - Date.now()) / 60000);
  if (mins <= 60 && mins > 0) return `Starts in ${mins} min`;
  return `${dayLabel(game.startsAt)}, ${formatTime(game.startsAt)}`;
}

export function formatRange(game) {
  return `${formatTime(game.startsAt)} – ${formatTime(game.endsAt)}`;
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return '';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

export const formatMoney = (n) => (n ? `₹${Number(n).toLocaleString('en-IN')}` : 'Free');

export function timeAgo(date) {
  const s = Math.round((Date.now() - new Date(date)) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = validDate(date);
  return d ? dayFmt.format(d) : '';
}

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';
