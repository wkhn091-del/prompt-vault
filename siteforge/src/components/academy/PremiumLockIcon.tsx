/** Metallic gold padlock — premium lock mark (no emoji). */
export function PremiumLockIcon({
  size = 16,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const id = `sf-lock-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      style={{ filter: "drop-shadow(0 0 4px rgba(255,179,92,0.55))" }}
    >
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe9b0" />
          <stop offset="45%" stopColor="#f0c14b" />
          <stop offset="100%" stopColor="#8a4a18" />
        </linearGradient>
        <linearGradient id={`${id}-shackle`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5f0e8" />
          <stop offset="50%" stopColor="#c4b8a8" />
          <stop offset="100%" stopColor="#7a7064" />
        </linearGradient>
      </defs>
      <path
        d="M8 11V8.2C8 5.9 9.8 4 12 4s4 1.9 4 4.2V11"
        fill="none"
        stroke={`url(#${id}-shackle)`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="5.5"
        y="10.5"
        width="13"
        height="10"
        rx="2.5"
        fill={`url(#${id}-body)`}
      />
      <circle cx="12" cy="15.2" r="1.55" fill="#4a1e08" opacity="0.75" />
      <rect
        x="11.25"
        y="15.8"
        width="1.5"
        height="2.4"
        rx="0.6"
        fill="#4a1e08"
        opacity="0.7"
      />
      <ellipse cx="9.2" cy="12.2" rx="3.2" ry="1.4" fill="#fff" opacity="0.28" />
    </svg>
  );
}
