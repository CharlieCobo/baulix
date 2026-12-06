import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { GRID, HIT, MISS, SHIP, SPACE } from '../colors'
import { CELLS, colOf, isSunk, rowOf, type Ship, type Shot } from '../logic'
import styles from '../OrbitalBattle.module.css'

interface Props {
  ships: readonly Ship[]
  shots: readonly Shot[]
  /** Qué naves se ven: todas (tu flota), solo las destruidas (sector enemigo) o ninguna */
  reveal: 'all' | 'sunk'
  label: string
  mini?: boolean
  /** Si se pasa, las casillas son botones */
  onCell?: (i: number) => void
  /** Casillas que se pueden tocar (por defecto, las no disparadas) */
  canTap?: (i: number) => boolean
  lastShot?: number | null
  /** Nave resaltada (colocación) */
  selected?: string | null
  shake?: boolean
}

/** Parte de la nave que ocupa una casilla, para redondear proa y popa. */
function segment(ship: Ship, i: number) {
  const k = ship.cells.indexOf(i)
  const part = ship.cells.length === 1 ? 'single' : k === 0 ? 'start' : k === ship.cells.length - 1 ? 'end' : 'mid'
  return `${styles[part]} ${ship.orientation === 'h' ? styles.horizontal : styles.vertical}`
}

export function SectorGrid({ ships, shots, reveal, label, mini, onCell, canTap, lastShot, selected, shake }: Props) {
  const { t } = useTranslation('orbital-battle')
  const owner = new Map<number, Ship>()
  for (const s of ships) for (const i of s.cells) owner.set(i, s)

  return (
    <div
      className={`${styles.sector} ${mini ? styles.mini : ''} ${shake ? styles.shake : ''}`}
      style={{ '--space': SPACE, '--grid': GRID, '--ship': SHIP, '--hit': HIT, '--miss': MISS } as CSSProperties}
      role="grid"
      aria-label={label}
    >
      {Array.from({ length: CELLS }, (_, i) => {
        const ship = owner.get(i)
        const shot = shots[i] ?? 0
        const sunk = ship ? isSunk(ship, shots) : false
        const visible = ship && (reveal === 'all' || sunk)
        const state = shot === 1 ? t('battle.miss') : shot === 2 ? (sunk ? t('battle.sunk') : t('battle.hit')) : visible ? t('battle.ship') : t('battle.unknown')
        const cellLabel = `${t('battle.cell', { row: rowOf(i) + 1, col: colOf(i) + 1 })}, ${state}`
        const tappable = onCell && (canTap ? canTap(i) : shot === 0)
        const content = (
          <>
            {visible && (
              <span
                className={`${styles.hull} ${segment(ship, i)} ${sunk ? styles.wreck : ''} ${selected === ship.id ? styles.selectedShip : ''}`}
              />
            )}
            {shot === 1 && <span className={styles.missMark} />}
            {shot === 2 && <span key={`${i}-hit`} className={`${styles.hitMark} ${sunk ? styles.sunkMark : ''}`} />}
            {lastShot === i && <span key={`${i}-last`} className={styles.lastMark} />}
          </>
        )
        return onCell ? (
          <button key={i} type="button" role="gridcell" className={styles.cell} disabled={!tappable} onClick={() => onCell(i)} aria-label={cellLabel}>
            {content}
          </button>
        ) : (
          <span key={i} role="gridcell" className={styles.cell} aria-label={mini ? undefined : cellLabel}>
            {content}
          </span>
        )
      })}
    </div>
  )
}
