import { HIT, SHIP, SPACE } from './colors'

/** Sector con estrellas, una nave y una mira sobre un impacto. */
export function OrbitalBattleIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={4} y={4} width={56} height={56} rx={10} fill={SPACE} />
      {[
        [14, 12],
        [50, 16],
        [44, 50],
        [10, 44],
        [30, 8],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.1} fill="#fff" opacity={0.7} />
      ))}
      {/* Nave: casco alargado con proa en punta */}
      <path d="M12 34 h22 l8 4 l-8 4 h-22 a4 4 0 0 1 0 -8 z" fill={SHIP} />
      <rect x={16} y={36.5} width={3} height={3} rx={1} fill={SPACE} opacity={0.6} />
      <rect x={23} y={36.5} width={3} height={3} rx={1} fill={SPACE} opacity={0.6} />
      {/* Mira */}
      <g stroke={HIT} strokeWidth={2.4} fill="none" strokeLinecap="round">
        <circle cx={44} cy={24} r={8} />
        <line x1={44} y1={12} x2={44} y2={17} />
        <line x1={44} y1={31} x2={44} y2={36} />
        <line x1={32} y1={24} x2={37} y2={24} />
        <line x1={51} y1={24} x2={56} y2={24} />
      </g>
      <circle cx={44} cy={24} r={2.6} fill={HIT} />
    </svg>
  )
}
