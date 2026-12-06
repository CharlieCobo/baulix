import { BOARD_COLOR, DISC_COLORS } from './colors'

/** Trozo de tapete verde con el cuadrado central de fichas. */
export function ReversiIcon({ size = 56 }: { size?: number }) {
  const cells: (0 | 1 | 2)[][] = [
    [0, 0, 0, 0],
    [0, 2, 1, 0],
    [0, 1, 1, 1],
    [0, 0, 0, 0],
  ]
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={4} y={4} width={56} height={56} rx={10} fill={BOARD_COLOR} />
      {[1, 2, 3].map((k) => (
        <g key={k} stroke="rgb(0 0 0 / 0.25)" strokeWidth={1.2}>
          <line x1={4 + k * 14} y1={6} x2={4 + k * 14} y2={58} />
          <line x1={6} y1={4 + k * 14} x2={58} y2={4 + k * 14} />
        </g>
      ))}
      {cells.map((row, r) =>
        row.map((p, c) =>
          p === 0 ? null : <circle key={`${r}-${c}`} cx={11 + c * 14} cy={11 + r * 14} r={5.4} fill={DISC_COLORS[p]} />,
        ),
      )}
    </svg>
  )
}
