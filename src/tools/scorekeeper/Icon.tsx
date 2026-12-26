/** Una pizarra de marcador con dos columnas de puntos y una corona. */
export function ScorekeeperIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={8} y={12} width={48} height={44} rx={8} fill="var(--cell-active)" />
      <rect x={14} y={20} width={16} height={4} rx={2} fill="#ff5d8f" />
      <rect x={34} y={20} width={16} height={4} rx={2} fill="#4cc9f0" />
      <rect x={14} y={30} width={12} height={3} rx={1.5} fill="var(--muted)" />
      <rect x={34} y={30} width={10} height={3} rx={1.5} fill="var(--muted)" />
      <rect x={14} y={37} width={9} height={3} rx={1.5} fill="var(--muted)" />
      <rect x={34} y={37} width={13} height={3} rx={1.5} fill="var(--muted)" />
      <rect x={14} y={46} width={14} height={4} rx={2} fill="var(--text)" />
      <rect x={34} y={46} width={11} height={4} rx={2} fill="var(--text)" />
      <path d="M24 4l4 5 4-6 4 6 4-5-2 8H26z" fill="#f7b538" />
    </svg>
  )
}
