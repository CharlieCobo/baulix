/** Tres dedos de colores y el elegido con su halo. */
export function ChosenFingerIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx={40} cy={26} r={15} fill="none" stroke="#f7b538" strokeWidth={3} opacity={0.5} />
      <circle cx={40} cy={26} r={10} fill="#f7b538" />
      <circle cx={18} cy={20} r={7} fill="#4cc9f0" opacity={0.35} />
      <circle cx={22} cy={46} r={7} fill="#ff5d8f" opacity={0.35} />
      <circle cx={45} cy={49} r={7} fill="#b8e04a" opacity={0.35} />
    </svg>
  )
}
