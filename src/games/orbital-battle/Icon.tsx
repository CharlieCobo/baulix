import { HIT, NEON2, SHIP, SPACE } from './colors'

/** Sector con rejilla de neón, una nave cyberpunk y una mira sobre un impacto. */
export function OrbitalBattleIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={4} y={4} width={56} height={56} rx={10} fill={SPACE} />
      <g stroke={SHIP} strokeOpacity={0.14} strokeWidth={1}>
        {[18, 32, 46].map((k) => (
          <g key={k}>
            <line x1={k} y1={6} x2={k} y2={58} />
            <line x1={6} y1={k} x2={58} y2={k} />
          </g>
        ))}
      </g>
      {/* Nave: casco anguloso con borde de neón, aletas y motor */}
      <path d="M16 31 L21 26 L36 26 L44 36 L36 46 L21 46 L16 41 Z" fill="#120f2b" stroke={SHIP} strokeWidth={1.8} strokeLinejoin="miter" />
      <path d="M22 26 L26 20 L34 20 L32 26 Z M22 46 L26 52 L34 52 L32 46 Z" fill="#1c1640" stroke={NEON2} strokeWidth={1.2} />
      <line x1={20} y1={36} x2={38} y2={36} stroke={NEON2} strokeWidth={1.4} strokeDasharray="3 2" />
      <rect x={24} y={31} width={4} height={2} fill={SHIP} />
      <rect x={30} y={31} width={4} height={2} fill={SHIP} />
      <rect x={12} y={33} width={4} height={6} rx={1} fill={NEON2} />
      {/* Mira */}
      <g stroke={HIT} strokeWidth={2.2} fill="none" strokeLinecap="round">
        <circle cx={46} cy={18} r={7} />
        <line x1={46} y1={8} x2={46} y2={12} />
        <line x1={46} y1={24} x2={46} y2={28} />
        <line x1={36} y1={18} x2={40} y2={18} />
        <line x1={52} y1={18} x2={56} y2={18} />
      </g>
      <circle cx={46} cy={18} r={2.4} fill={HIT} />
    </svg>
  )
}
