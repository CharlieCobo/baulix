import type { ShipId } from '../logic'
import styles from '../OrbitalBattle.module.css'

interface Props {
  id: ShipId
  size: number
  vertical: boolean
  sunk?: boolean
  selected?: boolean
}

/**
 * Nave cyberpunk en SVG: casco anguloso oscuro con borde de neón, luces de cabina
 * y motor que parpadea en la popa. Se dibuja en horizontal (proa a la derecha) y,
 * si la nave va en vertical, se gira para que la proa apunte hacia abajo.
 */
export function ShipArt({ id, size, vertical, sunk, selected }: Props) {
  const L = size * 100
  // Casco: popa recortada a la izquierda, proa en punta a la derecha
  const hull = `M10 34 L24 20 L${L - 70} 20 L${L - 10} 50 L${L - 70} 80 L24 80 L10 66 Z`
  // Quilla interior: la línea de luz que recorre la nave
  const keel = `M30 50 L${L - 60} 50`
  // Ventanas: una por casilla salvo la proa
  const windows = Array.from({ length: size - 1 }, (_, k) => k * 100 + 60)

  const art = (
    <>
      {/* Aletas: la nodriza y el crucero llevan dos pares, el caza unas alas anchas */}
      {(id === 'mothership' || id === 'cruiser') && (
        <>
          <path className={styles.fin} d={`M40 20 L64 4 L118 4 L100 20 Z M40 80 L64 96 L118 96 L100 80 Z`} />
          {id === 'mothership' && <path className={styles.fin} d={`M${L - 240} 20 L${L - 222} 8 L${L - 170} 8 L${L - 160} 20 Z M${L - 240} 80 L${L - 222} 92 L${L - 170} 92 L${L - 160} 80 Z`} />}
        </>
      )}
      {id === 'fighter' && <path className={styles.fin} d="M48 20 L80 2 L120 2 L110 20 Z M48 80 L80 98 L120 98 L110 80 Z" />}
      {id === 'frigate' && <path className={styles.fin} d="M150 20 L170 8 L210 8 L200 20 Z M150 80 L170 92 L210 92 L200 80 Z" />}

      <path className={styles.hullShape} d={hull} />
      <path className={styles.keel} d={keel} />
      {windows.map((x) => (
        <rect key={x} className={styles.window} x={x} y={34} width={22} height={7} rx={2} />
      ))}
      {/* Sensor de proa */}
      <circle className={styles.sensor} cx={L - 44} cy={50} r={6} />
      {/* Motor */}
      <rect className={styles.engine} x={0} y={40} width={12} height={20} rx={3} />
    </>
  )

  return (
    <svg
      className={`${styles.shipArt} ${sunk ? styles.shipSunk : ''} ${selected ? styles.shipSelected : ''}`}
      viewBox={vertical ? `0 0 100 ${L}` : `0 0 ${L} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {vertical ? <g transform="translate(100 0) rotate(90)">{art}</g> : art}
    </svg>
  )
}
