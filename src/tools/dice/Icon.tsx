/** Un d20 (icosaedro de frente) y un d6. */
export function DiceIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={30} y={30} width={26} height={26} rx={6} fill="#4cc9f0" transform="rotate(12 43 43)" />
      <circle cx={38} cy={38} r={2.4} fill="var(--bg)" />
      <circle cx={46} cy={46} r={2.4} fill="var(--bg)" />
      <polygon points="24,6 42,16 42,36 24,46 6,36 6,16" fill="#ff5d8f" />
      <polygon points="24,13 35,32 13,32" fill="none" stroke="var(--bg)" strokeWidth={2} strokeLinejoin="round" opacity={0.7} />
      <text x={24} y={29} textAnchor="middle" fontSize={9} fontWeight={700} fill="var(--bg)">
        20
      </text>
    </svg>
  )
}
