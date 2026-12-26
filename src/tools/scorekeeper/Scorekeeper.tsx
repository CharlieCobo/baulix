import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  PRESETS,
  createLevelsGame,
  createRoundsGame,
  makePlayers,
  winners,
  type PresetId,
  type WinRule,
} from './logic'
import { useScorekeeperStore } from './store'
import { GameView } from './GameView'
import styles from './Scorekeeper.module.css'

const PRESET_IDS = Object.keys(PRESETS) as PresetId[]

/** Lista de partidas y, con ?partida=<id>, la partida abierta (así "atrás" vuelve a la lista). */
export default function Scorekeeper() {
  const { t, i18n } = useTranslation('scorekeeper')
  const [params, setParams] = useSearchParams()
  const games = useScorekeeperStore((s) => s.games)
  const add = useScorekeeperStore((s) => s.add)
  const remove = useScorekeeperStore((s) => s.remove)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const open = games.find((g) => g.id === params.get('partida'))
  if (open) return <GameView game={open} onBack={() => setParams({})} onOpen={(id) => setParams({ partida: id }, { replace: true })} />

  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.resolvedLanguage, { day: 'numeric', month: 'short' })

  return (
    <div className={styles.tool}>
      {creating ? (
        <CreatePanel
          onCancel={() => setCreating(false)}
          onCreate={(game) => {
            add(game)
            setCreating(false)
            setParams({ partida: game.id })
          }}
        />
      ) : (
        <button className={styles.primary} onClick={() => setCreating(true)}>
          + {t('list.new')}
        </button>
      )}

      {games.length === 0 && !creating ? (
        <p className={styles.empty}>{t('list.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {games.map((g) => {
            const names = g.players.map((p) => p.name).join(', ')
            const done = winners(g) !== null
            return (
              <li key={g.id} className={styles.cardItem}>
                <button className={styles.card} onClick={() => setParams({ partida: g.id })}>
                  <span className={styles.dots} aria-hidden="true">
                    {g.players.map((p) => (
                      <i key={p.id} style={{ background: p.color }} />
                    ))}
                  </span>
                  <span className={styles.cardName}>{names}</span>
                  <span className={styles.cardMeta}>
                    <span className={styles.chip}>{g.mode === 'levels' ? t('list.levelsMode') : t('list.rounds', { count: g.rounds.length })}</span>
                    {done && <span className={`${styles.chip} ${styles.chipDone}`}>{t('list.finished')}</span>}
                    <span>{t('list.updated', { date: date(g.updatedAt) })}</span>
                  </span>
                </button>
                {confirmId === g.id ? (
                  <span className={styles.confirm}>
                    <button className={styles.ghost} onClick={() => setConfirmId(null)}>
                      {t('list.cancel')}
                    </button>
                    <button
                      className={`${styles.ghost} ${styles.danger}`}
                      autoFocus
                      onClick={() => {
                        remove(g.id)
                        setConfirmId(null)
                      }}
                    >
                      {t('list.delete')}
                    </button>
                  </span>
                ) : (
                  <button className={styles.trash} aria-label={t('list.deleteNamed', { names })} title={t('list.delete')} onClick={() => setConfirmId(g.id)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function CreatePanel({ onCancel, onCreate }: { onCancel: () => void; onCreate: (game: ReturnType<typeof createRoundsGame> | ReturnType<typeof createLevelsGame>) => void }) {
  const { t } = useTranslation('scorekeeper')
  const [preset, setPreset] = useState<PresetId>('reach500')
  const [names, setNames] = useState<string[]>(['', ''])
  const [target, setTarget] = useState('500')
  const [rule, setRule] = useState<WinRule>('highest')
  const [maxLevel, setMaxLevel] = useState('10')
  const config = PRESETS[preset]

  const choose = (id: PresetId) => {
    const p = PRESETS[id]
    setPreset(id)
    if (p.mode === 'rounds') {
      setTarget(p.target ? String(p.target) : '')
      setRule(p.winRule ?? 'highest')
    } else setMaxLevel(String(p.maxLevel ?? 10))
  }

  const start = () => {
    const players = makePlayers(names, (n) => t('create.player', { n }))
    if (config.mode === 'levels') return onCreate(createLevelsGame(players, Number(maxLevel) || 10))
    const n = Number(target)
    onCreate(createRoundsGame(players, rule, target.trim() && Number.isFinite(n) && n > 0 ? n : null))
  }

  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>{t('create.title')}</h2>
      <div className={styles.label} role="radiogroup" aria-label={t('create.presets')}>
        {t('create.presets')}
        <div className={styles.presets}>
          {PRESET_IDS.map((id) => (
            <button key={id} role="radio" aria-checked={preset === id} className={styles.option} onClick={() => choose(id)}>
              <strong>{t(`create.preset.${id}.name`)}</strong>
              <span>{t(`create.preset.${id}.hint`)}</span>
            </button>
          ))}
        </div>
      </div>

      {config.mode === 'rounds' ? (
        <div className={styles.settings}>
          <label className={styles.label}>
            {t('create.target')}
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={target}
              placeholder={t('create.targetHint')}
              onChange={(e) => setTarget(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <div className={styles.label} role="radiogroup" aria-label={t('create.rule')}>
            {t('create.rule')}
            <div className={styles.segmented}>
              {(['highest', 'lowest'] as const).map((r) => (
                <button key={r} role="radio" aria-checked={rule === r} onClick={() => setRule(r)}>
                  {t(`create.rules.${r}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <label className={styles.label}>
          {t('create.maxLevel')}
          <input className={styles.input} type="text" inputMode="numeric" value={maxLevel} onChange={(e) => setMaxLevel(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        </label>
      )}

      <div className={styles.label}>
        {t('create.players')}
        <ol className={styles.playerInputs}>
          {names.map((name, i) => {
            const label = name.trim() || t('create.player', { n: i + 1 })
            return (
              <li key={i}>
                <i style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] }} aria-hidden="true" />
                <input
                  className={styles.input}
                  value={name}
                  maxLength={20}
                  placeholder={t('create.player', { n: i + 1 })}
                  aria-label={t('create.player', { n: i + 1 })}
                  onChange={(e) => setNames(names.map((v, j) => (j === i ? e.target.value : v)))}
                />
                {names.length > MIN_PLAYERS && (
                  <button className={styles.iconBtn} aria-label={t('create.removePlayer', { name: label })} onClick={() => setNames(names.filter((_, j) => j !== i))}>
                    ×
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        {names.length < MAX_PLAYERS && (
          <button className={styles.ghost} onClick={() => setNames([...names, ''])}>
            + {t('create.addPlayer')}
          </button>
        )}
      </div>

      <div className={styles.row}>
        <button className={styles.ghost} onClick={onCancel}>
          {t('create.cancel')}
        </button>
        <button className={styles.primary} onClick={start}>
          {t('create.start')}
        </button>
      </div>
    </div>
  )
}
