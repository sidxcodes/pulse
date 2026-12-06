import { sportOf } from '../lib/sports.js';

const S = 'rgba(255,255,255,0.16)';

/** Line drawings of each playing surface, drawn on a 400x240 canvas. */
function Surface({ type }) {
  switch (type) {
    case 'pitch':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <ellipse cx="200" cy="120" rx="190" ry="112" />
          <ellipse cx="200" cy="120" rx="110" ry="66" strokeDasharray="6 8" />
          <rect x="186" y="78" width="28" height="84" />
          <path d="M180 92h40M180 148h40" />
        </g>
      );
    case 'field':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <rect x="12" y="12" width="376" height="216" />
          <path d="M200 12v216" />
          <circle cx="200" cy="120" r="38" />
          <rect x="12" y="66" width="58" height="108" />
          <rect x="330" y="66" width="58" height="108" />
          <rect x="12" y="96" width="20" height="48" />
          <rect x="368" y="96" width="20" height="48" />
        </g>
      );
    case 'court':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <rect x="24" y="22" width="352" height="196" />
          <rect x="24" y="46" width="352" height="148" />
          <path d="M200 22v196M100 46v148M300 46v148M100 120h200" />
        </g>
      );
    case 'track':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          {[0, 18, 36, 54].map((i) => (
            <rect key={i} x={20 + i} y={14 + i} width={360 - i * 2} height={212 - i * 2} rx={106 - i} />
          ))}
        </g>
      );
    case 'pool':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <rect x="14" y="14" width="372" height="212" rx="6" />
          {[56, 98, 140, 182].map((y) => (
            <path key={y} d={`M14 ${y}h372`} strokeDasharray="10 10" />
          ))}
        </g>
      );
    case 'arena':
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <circle cx="290" cy="110" r="70" />
          <circle cx="290" cy="110" r="36" />
          <path d="M290 20v50M290 150v50M200 110h50M330 110h50" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M0 ${8 + i * 20}h400`} stroke="rgba(255,255,255,0.05)" />
          ))}
        </g>
      );
    case 'board':
      return (
        <g>
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 10 }, (_, c) =>
              (r + c) % 2 ? <rect key={`${r}-${c}`} x={c * 40} y={r * 40} width="40" height="40" fill="rgba(255,255,255,0.06)" /> : null
            )
          )}
          <rect x="1" y="1" width="398" height="238" fill="none" stroke={S} strokeWidth="2" />
        </g>
      );
    case 'mat':
    default:
      return (
        <g fill="none" stroke={S} strokeWidth="2">
          <rect x="30" y="20" width="340" height="200" />
          <path d="M200 20v200M30 90h340M30 150h340" strokeDasharray="4 6" />
          <circle cx="200" cy="120" r="30" />
        </g>
      );
  }
}

/**
 * Typographic sport artwork: the playing surface in line, with the sport name set large and
 * cropped. Used everywhere a photo would normally go, so every card stays on-brand.
 */
export default function SportArt({ sport, size = 'md', word = true, className = '', children }) {
  const s = sportOf(sport);
  return (
    <div
      className={`sport-art sport-art--${size} ${className}`}
      style={{ '--art-a': s.a, '--art-b': s.b }}
      aria-hidden={!children}
    >
      <svg className="sport-art__surface" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice">
        <Surface type={s.surface} />
      </svg>
      {word ? <span className="sport-art__word">{s.name}</span> : <span className="sport-art__mono">{s.short}</span>}
      {children}
    </div>
  );
}
