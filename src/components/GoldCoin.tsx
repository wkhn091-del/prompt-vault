/** Metallic SF coin — premium 3D look for Vault shop UI. */
export function GoldCoin({
  size = 28,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const id = `pv-coin-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden
      style={{
        filter: "drop-shadow(0 0 6px rgba(255,179,92,0.55))",
      }}
    >
      <defs>
        <radialGradient id={`${id}-metal`} cx="30%" cy="26%" r="72%">
          <stop offset="0%" stopColor="#fff8e8" />
          <stop offset="22%" stopColor="#ffe09a" />
          <stop offset="48%" stopColor="#f0c14b" />
          <stop offset="72%" stopColor="#c47a28" />
          <stop offset="100%" stopColor="#6b3010" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0c8" />
          <stop offset="35%" stopColor="#e8b35c" />
          <stop offset="65%" stopColor="#8a4a18" />
          <stop offset="100%" stopColor="#ffe0a8" />
        </linearGradient>
        <radialGradient id={`${id}-inner`} cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#ffe9b0" />
          <stop offset="55%" stopColor="#d4a03a" />
          <stop offset="100%" stopColor="#7a3810" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30.5" fill={`url(#${id}-rim)`} />
      <circle cx="32" cy="32" r="26" fill={`url(#${id}-metal)`} />
      <circle cx="32" cy="32" r="20" fill={`url(#${id}-inner)`} />
      <circle
        cx="32"
        cy="32"
        r="19"
        fill="none"
        stroke="#5a2808"
        strokeOpacity="0.28"
        strokeWidth="1.1"
      />
      <circle
        cx="32"
        cy="32"
        r="16.5"
        fill="none"
        stroke="#fff4dc"
        strokeOpacity="0.32"
        strokeWidth="0.9"
      />
      <text
        x="32"
        y="37.5"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize="15"
        fill="#4a1e08"
        opacity="0.88"
      >
        SF
      </text>
      <text
        x="31.2"
        y="36.6"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize="15"
        fill="#ffe9b8"
        opacity="0.22"
      >
        SF
      </text>
      <ellipse
        cx="22"
        cy="17"
        rx="11"
        ry="6.5"
        fill="#fff"
        opacity="0.38"
        transform="rotate(-32 22 17)"
      />
      <ellipse
        cx="40"
        cy="44"
        rx="7"
        ry="3.5"
        fill="#3a1808"
        opacity="0.22"
        transform="rotate(-18 40 44)"
      />
    </svg>
  );
}
