import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { rollDie } from '@core/lib/dice'
import { vibrate } from '@core/lib/haptics'
import {
  addRound,
  changeStat,
  ranking,
  rematch,
  remaining,
  removeRound,
  strength,
  totals,
  undoRound,
  updateRound,
  winners,
  type Game,
  type LevelsGame,
  type RoundsGame,
} from './logic'
import { useScorekeeperStore } from './store'
import { useWakeLock } from './useWakeLock'
import styles from './Scorekeeper.module.css'

interface Props {
  game: Game
  onBack: () => void
  onOpen: (id: string) => void
}

export function GameView({ game, onBack, onOpen }: Props) {
  const { t } = useTranslation('scorekeeper')
  const replace = useScorekeeperStore((s) => s.replace)
  const add = useScorekeeperStore((s) => s.add)
  const won = winners(game)
  useWakeLock(won === null)

  // Vibra una vez cuando alguien gana
  const wasWon = useRef(won !== null)
  useEffect(() => {
    if (won && !wasWon.current) vibrate([60, 40, 60, 40, 160])
    wasWon.current = won !== null
  }, [won])

  const names = (ids: string[]) => ids.map((id) => game.players.find((p) => p.id === id)?.name ?? '?')

  return (
    <div className={styles.tool}>
      <button className={styles.backLink} onClick={onBack}>
        ← {t('game.back')}
      </button>
      <p className={styles.rule}>
        {game.mode === 'levels'
          ? t('game.maxLevel', { n: game.maxLevel })
          : game.target === null
            ? t('game.free')
            : t(game.winRule === 'highest' ? 'game.targetHigh' : 'game.targetLow', { target: game.target })}
      </p>

      {won && (
        <div className={styles.winner} role="status">
          <div className={styles.confetti} aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => (
              <span key={i} style={{ ['--i' as string]: i, background: game.players[i % game.players.length]!.color }} />
            ))}
          </div>
          <strong>{won.length === 1 ? t('game.winner', { name: names(won)[0] }) : t('game.tie', { names: names(won).join(', ') })}</strong>
          <button
            className={styles.primary}
            onClick={() => {
              const next = rematch(game)
              add(next)
              onOpen(next.id)
            }}
          >
            {t('game.rematch')}
          </button>
        </div>
      )}

      {game.mode === 'rounds' ? <RoundsView game={game} onChange={replace} finished={won !== null} /> : <LevelsView game={game} onChange={replace} winners={won} />}
    </div>
  )
}

// ─── Rondas ──────────────────────────────────────────────────────────────────

function RoundsView({ game, onChange, finished }: { game: RoundsGame; onChange: (g: Game) => void; finished: boolean }) {
  const { t } = useTranslation('scorekeeper')
  /** null: cerrado · -1: ronda nueva · n: editando la ronda n */
  const [editing, setEditing] = useState<number | null>(null)
  const sums = totals(game)
  const rank = ranking(game)
  const placeOf = new Map(rank.map((r) => [r.player.id, r.place]))

  return (
    <>
      <ol className={styles.scoreboard}>
        {rank.map(({ player, score, place }) => {
          const left = game.winRule === 'highest' ? remaining(game, player.id) : null
          return (
            <li key={player.id} style={{ ['--c' as string]: player.color }}>
              <span className={styles.place}>{t('game.place', { n: place })}</span>
              <span className={styles.pname}>{player.name}</span>
              {left !== null && left > 0 && <span className={styles.left}>{t('game.toTarget', { n: left })}</span>}
              <span className={styles.total}>{score}</span>
            </li>
          )
        })}
      </ol>

      {editing === null ? (
        <div className={styles.row}>
          {game.rounds.length > 0 && (
            <button className={styles.ghost} onClick={() => onChange(undoRound(game))}>
              ↶ {t('game.undo')}
            </button>
          )}
          {!finished && (
            <button className={styles.primary} onClick={() => setEditing(-1)}>
              + {t('game.addRound')}
            </button>
          )}
        </div>
      ) : (
        <RoundEntry
          key={editing}
          game={game}
          index={editing}
          onCancel={() => setEditing(null)}
          onDelete={editing >= 0 ? () => (onChange(removeRound(game, editing)), setEditing(null)) : undefined}
          onSave={(scores) => {
            onChange(editing < 0 ? addRound(game, scores) : updateRound(game, editing, scores))
            vibrate(15)
            setEditing(null)
          }}
        />
      )}

      {game.rounds.length === 0 ? (
        <p className={styles.empty}>{t('game.noRounds')}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th />
                {game.players.map((p) => (
                  <th key={p.id} scope="col" style={{ color: p.color }}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {game.rounds.map((round, i) => (
                <tr key={i} className={editing === i ? styles.editingRow : undefined}>
                  <th scope="row">
                    <button className={styles.roundBtn} aria-label={t('game.editRound', { n: i + 1 })} onClick={() => setEditing(i)}>
                      {t('game.round', { n: i + 1 })} ✎
                    </button>
                  </th>
                  {game.players.map((p) => (
                    <td key={p.id}>{round[p.id] ?? 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('game.total')}</th>
                {game.players.map((p) => (
                  <td key={p.id} className={placeOf.get(p.id) === 1 ? styles.lead : undefined}>
                    {sums[p.id]}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  )
}

/** Puntos de una ronda: un campo grande por jugador, con botón de signo (el teclado numérico del iPhone no tiene "−"). */
function RoundEntry({
  game,
  index,
  onSave,
  onCancel,
  onDelete,
}: {
  game: RoundsGame
  index: number
  onSave: (scores: Record<string, number>) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const { t } = useTranslation('scorekeeper')
  const initial = index >= 0 ? game.rounds[index] : undefined
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(game.players.map((p) => [p.id, initial ? String(initial[p.id] ?? 0) : ''])),
  )
  const set = (id: string, v: string) => setValues((s) => ({ ...s, [id]: v }))
  const save = () => onSave(Object.fromEntries(game.players.map((p) => [p.id, Number(values[p.id]) || 0])))

  return (
    <form
      className={styles.panel}
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <h2 className={styles.panelTitle}>{index >= 0 ? t('game.editRound', { n: index + 1 }) : t('game.newRound', { n: game.rounds.length + 1 })}</h2>
      <div className={styles.entries}>
        {game.players.map((p, i) => {
          const v = values[p.id] ?? ''
          return (
            <label key={p.id} className={styles.entry} style={{ ['--c' as string]: p.color }}>
              <span>{p.name}</span>
              <span className={styles.entryInput}>
                <button
                  type="button"
                  className={styles.sign}
                  aria-label={t('game.sign', { name: p.name })}
                  aria-pressed={v.startsWith('-')}
                  onClick={() => set(p.id, v.startsWith('-') ? v.slice(1) : `-${v}`)}
                >
                  ±
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint={i === game.players.length - 1 ? 'done' : 'next'}
                  autoFocus={i === 0}
                  placeholder="0"
                  aria-label={t('game.points', { name: p.name })}
                  value={v}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d-]/g, '')
                    set(p.id, (raw.startsWith('-') ? '-' : '') + raw.replace(/-/g, '').slice(0, 6))
                  }}
                />
              </span>
            </label>
          )
        })}
      </div>
      <div className={styles.row}>
        {onDelete && (
          <button type="button" className={`${styles.ghost} ${styles.danger}`} onClick={onDelete}>
            {t('game.deleteRound')}
          </button>
        )}
        <button type="button" className={styles.ghost} onClick={onCancel}>
          {t('game.cancel')}
        </button>
        <button type="submit" className={styles.primary}>
          {t('game.saveRound')}
        </button>
      </div>
    </form>
  )
}

// ─── Niveles ─────────────────────────────────────────────────────────────────

function LevelsView({ game, onChange, winners: won }: { game: LevelsGame; onChange: (g: Game) => void; winners: string[] | null }) {
  const { t } = useTranslation('scorekeeper')
  const [roll, setRoll] = useState<{ n: number; key: number } | null>(null)
  const step = (playerId: string, stat: 'level' | 'gear', delta: number) => {
    onChange(changeStat(game, playerId, stat, delta))
    vibrate(10)
  }

  return (
    <>
      <ul className={styles.levelCards}>
        {game.players.map((p) => {
          const s = game.stats[p.id] ?? { level: 1, gear: 0 }
          return (
            <li key={p.id} className={won?.includes(p.id) ? styles.levelWon : undefined} style={{ ['--c' as string]: p.color }}>
              <div className={styles.levelHead}>
                <span className={styles.pname}>{p.name}</span>
                <span className={styles.strength}>
                  <small>{t('game.strength')}</small>
                  {strength(s)}
                </span>
              </div>
              <div className={styles.counters}>
                {(['level', 'gear'] as const).map((stat) => {
                  const what = t(`game.${stat}`)
                  return (
                    <div key={stat} className={styles.counter}>
                      <small>{what}</small>
                      <div>
                        <button aria-label={t('game.less', { what, name: p.name })} onClick={() => step(p.id, stat, -1)}>
                          −
                        </button>
                        <output>{s[stat]}</output>
                        <button aria-label={t('game.more', { what, name: p.name })} onClick={() => step(p.id, stat, 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
      <div className={styles.row}>
        <button
          className={styles.ghost}
          onClick={() => {
            setRoll({ n: rollDie(6), key: Date.now() })
            vibrate(20)
          }}
        >
          🎲 {t('game.rollD6')}
        </button>
        {roll && (
          <output key={roll.key} className={styles.die} aria-live="polite">
            {roll.n}
          </output>
        )}
      </div>
    </>
  )
}
