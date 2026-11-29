/** Una ficha con líneas de texto y dos barras. */
export function CharacterSheetsIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x={12} y={6} width={40} height={52} rx={7} fill="var(--cell-active)" />
      <rect x={19} y={14} width={20} height={4} rx={2} fill="var(--text)" opacity={0.8} />
      <rect x={19} y={22} width={26} height={3} rx={1.5} fill="var(--muted)" />
      <rect x={19} y={34} width={26} height={5} rx={2.5} fill="var(--cell)" />
      <rect x={19} y={34} width={18} height={5} rx={2.5} fill="#b8e04a" />
      <rect x={19} y={44} width={26} height={5} rx={2.5} fill="var(--cell)" />
      <rect x={19} y={44} width={10} height={5} rx={2.5} fill="#a35cf0" />
    </svg>
  )
}
