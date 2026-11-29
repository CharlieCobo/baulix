import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { vibrate } from '@core/lib/haptics'
import { useLocalStorage } from '@core/lib/useLocalStorage'
import { TEAM_COLORS, clampCount, decide, minFingers, pickColor, type Mode, type Result } from '@baulix/core/tools/chosen-finger'
import styles from './ChosenFinger.module.css'

/** Tiempo con los dedos quietos (sin entrar ni salir nadie) antes del sorteo. */
const ARM_MS = 2600
const MODES: Mode[] = ['one', 'many', 'teams']

interface Finger {
  id: number
  x: number
  y: number
  color: string
}

export default function ChosenFinger() {
  const { t } = useTranslation('chosen-finger')
  const [storedMode, setMode] = useLocalStorage<Mode>('chosen:mode', 'one')
  const [storedCount, setCount] = useLocalStorage<number>('chosen:count', 2)
  const mode = MODES.includes(storedMode) ? storedMode : 'one'
  const count = clampCount(storedCount)

  const [fingers, setFingers] = useState<Finger[]>([])
  const [result, setResult] = useState<Result | null>(null)
  /** Cambia cada vez que entra o sale un dedo: reinicia la cuenta atrás. */
  const [round, setRound] = useState(0)
  const areaRef = useRef<HTMLDivElement>(null)
  const fingersRef = useRef(fingers)
  useEffect(() => {
    fingersRef.current = fingers
  })

  const need = minFingers(mode, count)
  const phase = result ? 'done' : fingers.length >= need ? 'arming' : 'waiting'

  // Sorteo cuando nadie se mueve durante ARM_MS
  useEffect(() => {
    if (phase !== 'arming') return
    const timer = setTimeout(() => {
      const ids = fingersRef.current.map((f) => f.id)
      if (ids.length < need) return
      setResult(decide(ids, mode, count))
      vibrate([30, 60, 30, 60, 220])
    }, ARM_MS)
    return () => clearTimeout(timer)
  }, [phase, round, need, mode, count])

  const position = (e: ReactPointerEvent) => {
    const rect = areaRef.current?.getBoundingClientRect()
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) }
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (result) return // con el resultado a la vista no entran dedos nuevos
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Algunos navegadores no permiten capturar punteros sintéticos
    }
    const id = e.pointerId
    if (fingersRef.current.some((f) => f.id === id)) return
    const finger = { id, ...position(e), color: pickColor(fingersRef.current.map((f) => f.color)) }
    setFingers((list) => [...list, finger])
    setRound((r) => r + 1)
    vibrate(8)
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const id = e.pointerId
    if (!fingersRef.current.some((f) => f.id === id)) return
    const { x, y } = position(e)
    setFingers((list) => list.map((f) => (f.id === id ? { ...f, x, y } : f)))
  }

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const id = e.pointerId
    if (!fingersRef.current.some((f) => f.id === id)) return
    const left = fingersRef.current.filter((f) => f.id !== id)
    setFingers(left)
    if (!result) setRound((r) => r + 1)
    else if (left.length === 0) setResult(null) // todos fuera: lista para otra ronda
  }

  const hint =
    phase === 'done'
      ? t(`hint.${result?.kind === 'teams' ? 'teams' : mode === 'many' ? 'many' : 'one'}`)
      : phase === 'arming'
        ? t('hint.arming')
        : fingers.length === 0
          ? t('hint.empty')
          : t('hint.needMore', { count: need - fingers.length })

  const winners = result?.kind === 'winners' ? result.winners : []
  const flood = mode === 'one' && result?.kind === 'winners' ? fingers.find((f) => f.id === winners[0]) : undefined

  return (
    <div className={styles.tool}>
      <div className={`${styles.options} ${fingers.length ? styles.locked : ''}`}>
        <div className={styles.segmented} role="group" aria-label={t('modes.label')}>
          {MODES.map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {t(`modes.${m}`)}
            </button>
          ))}
        </div>
        {mode !== 'one' && (
          <div className={styles.stepper}>
            <span>{t(`count.${mode}`)}</span>
            <button aria-label={t('count.less')} disabled={count <= 2} onClick={() => setCount(count - 1)}>
              −
            </button>
            <strong>{count}</strong>
            <button aria-label={t('count.more')} disabled={count >= 4} onClick={() => setCount(count + 1)}>
              +
            </button>
          </div>
        )}
      </div>

      <div
        ref={areaRef}
        className={`${styles.area} ${phase === 'done' ? styles.done : ''}`}
        role="application"
        aria-label={t('area')}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {flood && <span className={styles.flood} style={{ left: flood.x, top: flood.y, '--c': flood.color } as CSSProperties} />}

        <p className={`${styles.hint} ${fingers.length ? styles.hintTop : ''}`} aria-live="polite">
          <span key={hint}>{hint}</span>
          {phase === 'done' && <small>{t('hint.again')}</small>}
        </p>

        {fingers.map((f) => {
          const team = result?.kind === 'teams' ? result.teams[f.id] : undefined
          const chosen = winners.includes(f.id)
          const out = result?.kind === 'winners' && !chosen
          const color = team !== undefined ? TEAM_COLORS[team] : f.color
          return (
            <div
              key={f.id}
              className={`${styles.finger} ${chosen ? styles.chosen : ''} ${out ? styles.out : ''}`}
              style={{ left: f.x, top: f.y, '--c': color, '--arm': `${ARM_MS}ms` } as CSSProperties}
            >
              <span className={styles.core} />
              {phase === 'arming' && (
                <svg key={round} className={styles.ring} viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="56" />
                </svg>
              )}
              {team !== undefined && <span className={styles.label}>{t('team', { n: team + 1 })}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
