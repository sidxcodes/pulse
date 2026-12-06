export const BRAND = {
  name: 'PULSE',
  fullName: 'Players United for Leagues, Sports & Events',
};

/** PULSE mark: an open ring with a heartbeat line through it. */
export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle
        cx="32"
        cy="32"
        r="25"
        fill="none"
        stroke="#D4FF3F"
        strokeWidth="5"
        strokeDasharray="118 39"
        strokeLinecap="round"
        transform="rotate(-62 32 32)"
      />
      <polyline
        points="13,34 22,34 26.5,24 33,44 38.5,27 42,34 51,34"
        fill="none"
        stroke="#D4FF3F"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 28, word = true, tagline = false }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      {word && (
        <span className="logo__text">
          <span className="logo__word">{BRAND.name}</span>
          {tagline && <span className="logo__tagline">{BRAND.fullName}</span>}
        </span>
      )}
    </span>
  );
}
