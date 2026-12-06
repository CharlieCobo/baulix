import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { vibrate } from '@core/lib/haptics'
import { useLocalStorage } from '@core/lib/useLocalStorage'
import { PLAYER_COLORS } from './colors'
import { SectorGrid } from './components/SectorGrid'
import {
  FLEET,
  cpuShot,
  createBattle,
  fire,
  isSunk,
  nextToPlace,
  other,
  placeShip,
  randomFleet,
  type BattleState,
  type Level,
  type Orientation,
  type Player,
  type Ship,
  type ShipId,
} from './logic'
import { useOrbitalScores, type Mode } from './scores'
import styles from './OrbitalBattle.module.css'

const LEVELS: Level[] = ['easy', 'normal', 'hard']
/** Espera antes de cada disparo de la CPU: deja ver el resultado del tuyo */
const CPU_DELAY_MS = 750

type Phase =
  | { name: 'menu' }
  | { name: 'place'; player: Player }
  | { name: 'handoff'; to: Player; reason: 'place' | 'turn' }
  | { name: 'battle' }

export default function OrbitalBattle() {
  const { t } = useTranslation('orbital-battle')
  const [storedMode, setMode] = useLocalStorage<Mode>('orbital:mode', 'cpu')
  const [storedLevel, setLevel] = useLocalStorage<Level>('orbital:level', 'normal')
  const mode: Mode = storedMode === 'pvp' ? 'pvp' : 'cpu'
  const level = LEVELS.includes(storedLevel) ? storedLevel : 'normal'
  const scores = useOrbitalScores(mode, level)

  const [phase, setPhase] = useState<Phase>({ name: 'menu' })
  const [starter, setStarter] = useState<Player>(1)
  // Colocación
  const [draft, setDraft] = useState<Ship[]>([])
  const [selected, setSelected] = useState<ShipId | null>('mothership')
  const [orientation, setOrientation] = useState<Orientation>('h')
  const [shake, setShake] = useState(0)
  const [firstFleet, setFirstFleet] = useState<Ship[]>([])
  // Batalla
  const [battle, setBattle] = useState<BattleState | null>(null)
  /** Quién tiene el móvil (en 2 jugadores cambia tras pasarlo) */
  const [viewer, setViewer] = useState<Player>(1)
  const [newBest, setNewBest] = useState(false)

  const names: Record<Player, string> = {
    1: mode === 'cpu' ? t('players.you') : t('players.p1'),
    2: mode === 'cpu' ? t('players.cpu') : t('players.p2'),
  }
  const winner = battle?.winner ?? null
  const inBattle = phase.name === 'battle' && battle !== null
  const cpuTurn = inBattle && mode === 'cpu' && battle.turn === 2 && winner === null
  const mustPass = inBattle && mode === 'pvp' && winner === null && battle.turn !== viewer

  /** Abandonar una batalla empezada contra la CPU cuenta como derrota para la racha. */
  const abandon = () => {
    if (mode === 'cpu' && battle && battle.stats[1].shots > 0 && battle.winner === null) scores.recordCpu('loss')
    setNewBest(false)
  }

  const startPlacing = (player: Player) => {
    setDraft([])
    setSelected('mothership')
    setOrientation('h')
    setPhase({ name: 'place', player })
  }

  const startGame = (first: Player) => {
    setStarter(first)
    setBattle(null)
    setNewBest(false)
    startPlacing(1)
  }

  const beginBattle = (fleets: Record<Player, Ship[]>) => {
    const b = createBattle(fleets, starter)
    setBattle(b)
    setViewer(mode === 'cpu' ? 1 : starter)
    setPhase(mode === 'pvp' ? { name: 'handoff', to: starter, reason: 'turn' } : { name: 'battle' })
  }

  // ─── Colocación ────────────────────────────────────────────────────────────

  const tapPlacement = (i: number) => {
    const onShip = draft.find((s) => s.cells.includes(i))
    // Tocar una nave ya colocada la selecciona para moverla o girarla
    if (onShip && onShip.id !== selected) {
      setSelected(onShip.id)
      setOrientation(onShip.orientation)
      vibrate(8)
      return
    }
    const id = selected ?? nextToPlace(draft)
    if (!id) return
    const next = placeShip(draft, id, i, orientation)
    if (!next) {
      setShake((n) => n + 1)
      vibrate([20, 30, 20])
      return
    }
    setDraft(next)
    setSelected(nextToPlace(next))
    vibrate(10)
  }

  const rotate = () => {
    const o: Orientation = orientation === 'h' ? 'v' : 'h'
    setOrientation(o)
    const ship = draft.find((s) => s.id === selected)
    if (!ship) return
    const next = placeShip(draft, ship.id, ship.cells[0]!, o)
    if (next) setDraft(next)
    else {
      setShake((n) => n + 1)
      vibrate([20, 30, 20])
    }
  }

  const confirmFleet = (player: Player) => {
    if (nextToPlace(draft)) return
    if (mode === 'cpu') beginBattle({ 1: draft, 2: randomFleet() })
    else if (player === 1) {
      setFirstFleet(draft)
      setPhase({ name: 'handoff', to: 2, reason: 'place' })
    } else beginBattle({ 1: firstFleet, 2: draft })
  }

  // ─── Disparos ──────────────────────────────────────────────────────────────

  const shoot = (b: BattleState, i: number) => {
    const next = fire(b, i)
    if (!next) return
    setBattle(next)
    const shooter = b.turn
    if (next.winner) {
      scores.addWin(next.winner)
      if (mode === 'cpu') setNewBest(scores.recordCpu(next.winner === 1 ? 'win' : 'loss'))
      vibrate(next.winner === 1 || mode === 'pvp' ? [40, 60, 40, 60, 120] : [90, 50, 90])
    } else if (next.lastResult?.result === 'sunk') vibrate([60, 40, 60])
    else if (next.lastResult?.result === 'hit') vibrate(shooter === viewer ? 35 : [50, 30, 50])
    else vibrate(8)
  }

  // Turno de la CPU (repite mientras acierte)
  useEffect(() => {
    if (!cpuTurn || !battle) return
    const timer = setTimeout(() => {
      const i = cpuShot(battle.sectors[1], level)
      if (i !== -1) shoot(battle, i)
    }, CPU_DELAY_MS)
    return () => clearTimeout(timer)
    // shoot depende de battle, que ya está en las dependencias
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurn, battle, level])

  // Si sales a mitad de batalla contra la CPU, también se rompe la racha
  const latest = useRef({ abandon })
  useEffect(() => {
    latest.current = { abandon }
  })
  useEffect(() => {
    const ref = latest
    const onLeave = () => ref.current.abandon()
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      onLeave()
    }
  }, [])

  const playerName = (p: Player) => <span className={styles.who} style={{ '--c': PLAYER_COLORS[p] } as CSSProperties} />

  // ─── Menú ──────────────────────────────────────────────────────────────────

  if (phase.name === 'menu') {
    return (
      <div className={styles.game}>
        <div className={styles.panel}>
          <div className={styles.segmented} role="group" aria-label={t('modes.label')}>
            <button aria-pressed={mode === 'pvp'} onClick={() => setMode('pvp')}>
              {t('modes.pvp')}
            </button>
            <button aria-pressed={mode === 'cpu'} onClick={() => setMode('cpu')}>
              {t('modes.cpu')}
            </button>
          </div>
          <p className={styles.hint}>{t(mode === 'cpu' ? 'modes.cpuHint' : 'modes.pvpHint')}</p>
          {mode === 'cpu' && (
            <div className={styles.option}>
              <span className={styles.optionLabel}>{t('level.label')}</span>
              <div className={styles.segmented} role="group" aria-label={t('level.label')}>
                {LEVELS.map((l) => (
                  <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>
                    {t(`level.${l}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className={styles.primary} onClick={() => startGame(1)}>
            {t('actions.play')}
          </button>
          {mode === 'cpu' && scores.bestStreak > 0 && <p className={styles.hint}>{t('actions.record', { n: scores.bestStreak })}</p>}
          <p className={styles.keys}>{t('actions.rules')}</p>
        </div>
      </div>
    )
  }

  // ─── Pasar el móvil ────────────────────────────────────────────────────────

  if (phase.name === 'handoff') {
    const { to, reason } = phase
    return (
      <div className={styles.game}>
        <div className={`${styles.panel} ${styles.handoff}`} style={{ '--c': PLAYER_COLORS[to] } as CSSProperties}>
          <span className={styles.handoffIcon} aria-hidden="true">
            📱
          </span>
          <h2 className={styles.handoffTitle}>
            <Trans t={t} i18nKey="handoff.title" values={{ name: names[to] }} components={{ player: playerName(to) }} />
          </h2>
          <p className={styles.hint}>{t(reason === 'place' ? 'handoff.place' : 'handoff.turn')}</p>
          <button
            className={styles.primary}
            onClick={() => {
              if (reason === 'place') startPlacing(to)
              else {
                setViewer(to)
                setPhase({ name: 'battle' })
              }
            }}
          >
            {t('handoff.ready', { name: names[to] })}
          </button>
        </div>
      </div>
    )
  }

  // ─── Colocación ────────────────────────────────────────────────────────────

  if (phase.name === 'place') {
    const { player } = phase
    const complete = nextToPlace(draft) === null
    return (
      <div className={styles.game}>
        <div className={styles.placeHead}>
          <h2 className={styles.placeTitle}>
            {mode === 'pvp' ? (
              <Trans t={t} i18nKey="place.titlePlayer" values={{ name: names[player] }} components={{ player: playerName(player) }} />
            ) : (
              t('place.title')
            )}
          </h2>
          <p className={styles.hint}>{mode === 'pvp' ? t('place.secret') : t('place.hint')}</p>
        </div>

        <div className={styles.dock} role="group" aria-label={t('place.fleet')}>
          {FLEET.map((f) => {
            const placed = draft.some((s) => s.id === f.id)
            return (
              <button
                key={f.id}
                className={`${styles.dockShip} ${selected === f.id ? styles.dockSelected : ''} ${placed ? styles.dockPlaced : ''}`}
                aria-pressed={selected === f.id}
                onClick={() => {
                  setSelected(f.id)
                  const ship = draft.find((s) => s.id === f.id)
                  if (ship) setOrientation(ship.orientation)
                }}
              >
                <span className={styles.pips} aria-hidden="true">
                  {Array.from({ length: f.size }, (_, k) => (
                    <span key={k} />
                  ))}
                </span>
                <span className={styles.dockName}>{t(`ships.${f.id}`)}</span>
              </button>
            )
          })}
        </div>

        <SectorGrid
          key="place"
          ships={draft}
          shots={[]}
          reveal="all"
          label={t('place.board')}
          onCell={tapPlacement}
          canTap={() => true}
          selected={selected}
          shake={shake % 2 === 1}
        />

        <div className={styles.tools}>
          <button className={styles.ghost} onClick={rotate}>
            {orientation === 'h' ? '↔' : '↕'} {t(orientation === 'h' ? 'place.horizontal' : 'place.vertical')}
          </button>
          <button
            className={styles.ghost}
            onClick={() => {
              setDraft(randomFleet())
              setSelected(null)
              vibrate(12)
            }}
          >
            🎲 {t('place.random')}
          </button>
          <button
            className={styles.ghost}
            disabled={draft.length === 0}
            onClick={() => {
              setDraft([])
              setSelected('mothership')
            }}
          >
            {t('place.clear')}
          </button>
        </div>

        <div className={styles.actions}>
          <button className={styles.primary} disabled={!complete} onClick={() => confirmFleet(player)}>
            {complete ? t('place.ready') : t('place.missing', { count: FLEET.length - draft.length })}
          </button>
          <button className={styles.ghost} onClick={() => setPhase({ name: 'menu' })}>
            {t('actions.menu')}
          </button>
        </div>
      </div>
    )
  }

  // ─── Batalla ───────────────────────────────────────────────────────────────

  if (!battle) return null
  const me = viewer
  const enemy = other(me)
  const mine = battle.sectors[me]
  const theirs = battle.sectors[enemy]
  const last = battle.lastResult
  const canFire = !cpuTurn && !mustPass && winner === null && battle.turn === me

  let status: ReactNode
  if (winner !== null) {
    status =
      mode === 'cpu' ? (
        t(winner === 1 ? 'status.youWin' : 'status.youLose')
      ) : (
        <Trans t={t} i18nKey="status.win" values={{ name: names[winner] }} components={{ player: playerName(winner) }} />
      )
  } else if (cpuTurn) {
    status =
      last?.by === 2 ? (
        t(`status.cpu.${last.result}`, { ship: last.ship ? t(`ships.${last.ship}`) : '' })
      ) : (
        <>
          {last ? t('status.miss') : null}
          <span className={last ? styles.sub : undefined}>{t('status.thinking')}</span>
        </>
      )
  } else if (mustPass) {
    status = t('status.miss')
  } else if (last && last.by === me) {
    status = t(`status.${last.result}`, { ship: last.ship ? t(`ships.${last.ship}`) : '' })
  } else if (last && mode === 'cpu' && last.by === 2) {
    status = (
      <>
        {t(`status.cpu.${last.result}`, { ship: last.ship ? t(`ships.${last.ship}`) : '' })}
        <span className={styles.sub}>{t('status.yourTurn')}</span>
      </>
    )
  } else {
    status =
      mode === 'cpu' ? t('status.yourTurn') : <Trans t={t} i18nKey="status.turn" values={{ name: names[me] }} components={{ player: playerName(me) }} />
  }

  const fleetChips = (sectorShips: readonly Ship[], shots: BattleState['sectors'][Player]['shots']) => (
    <div className={styles.chips}>
      {FLEET.map((f) => {
        const ship = sectorShips.find((s) => s.id === f.id)
        const down = ship ? isSunk(ship, shots) : false
        return (
          <span key={f.id} className={`${styles.chip} ${down ? styles.chipDown : ''}`} title={t(`ships.${f.id}`)}>
            <span className={styles.pips} aria-hidden="true">
              {Array.from({ length: f.size }, (_, k) => (
                <span key={k} />
              ))}
            </span>
            <span className={styles.srOnly}>
              {t(`ships.${f.id}`)}
              {down ? `, ${t('battle.sunk')}` : ''}
            </span>
          </span>
        )
      })}
    </div>
  )

  const accuracy = (p: Player) => (battle.stats[p].shots ? Math.round((battle.stats[p].hits / battle.stats[p].shots) * 100) : 0)

  return (
    <div className={styles.game}>
      <div className={styles.score}>
        {([me, enemy] as Player[]).map((p) => (
          <div
            key={p}
            className={`${styles.pcard} ${battle.turn === p && winner === null ? styles.active : ''}`}
            style={{ '--c': PLAYER_COLORS[p] } as CSSProperties}
          >
            <span className={styles.pname}>
              {names[p]} <small>· 🏆 {scores.wins[p]}</small>
            </span>
            {fleetChips(battle.sectors[p].ships, battle.sectors[p].shots)}
          </div>
        ))}
      </div>

      {mode === 'cpu' && (
        <div className={`${styles.streak} ${scores.streak > 0 ? styles.hot : ''}`}>
          <span>
            {scores.streak > 0 ? '🔥' : '🧊'} {t('streak.current')} <strong key={scores.streak} className={styles.streakValue}>{scores.streak}</strong>
          </span>
          {newBest ? <span className={styles.newBest}>🏆 {t('streak.newBest')}</span> : <span className={styles.muted}>{t('streak.best', { count: scores.bestStreak })}</span>}
        </div>
      )}

      <div key={`${battle.stats[1].shots}-${battle.stats[2].shots}`} className={`${styles.status} ${last?.result === 'sunk' ? styles.boom : ''}`} aria-live="polite">
        {status}
      </div>

      <div className={styles.boardLabel}>{t('battle.enemy')}</div>
      <SectorGrid
        ships={theirs.ships}
        shots={theirs.shots}
        reveal={winner !== null ? 'all' : 'sunk'}
        label={t('battle.enemy')}
        onCell={canFire ? (i) => shoot(battle, i) : undefined}
        lastShot={battle.lastShot[enemy]}
      />

      {winner !== null && (
        <div className={styles.stats}>
          {([me, enemy] as Player[]).map((p) => (
            <div key={p}>
              <span className={styles.statsName}>{names[p]}</span>
              <span>
                {t('stats.shots')}: <strong>{battle.stats[p].shots}</strong>
              </span>
              <span>
                {t('stats.accuracy')}: <strong>{accuracy(p)}%</strong>
              </span>
            </div>
          ))}
        </div>
      )}

      {mustPass ? (
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => setPhase({ name: 'handoff', to: battle.turn, reason: 'turn' })}>
            📱 {t('handoff.pass', { name: names[battle.turn] })}
          </button>
        </div>
      ) : (
        <div className={styles.ownRow}>
          <div className={styles.ownBoard}>
            <div className={styles.boardLabel}>{mode === 'cpu' ? t('battle.own') : t('battle.ownOf', { name: names[me] })}</div>
            <SectorGrid ships={mine.ships} shots={mine.shots} reveal="all" label={t('battle.own')} mini lastShot={battle.lastShot[me]} />
          </div>
          <div className={styles.sideActions}>
            <button
              className={styles.primary}
              onClick={() => {
                abandon()
                // Alterna quién empieza; en 2 jugadores empieza quien perdió
                startGame(winner && mode === 'pvp' ? other(winner) : other(starter))
              }}
            >
              {t('actions.newGame')}
            </button>
            <button
              className={styles.ghost}
              onClick={() => {
                abandon()
                setBattle(null)
                setPhase({ name: 'menu' })
              }}
            >
              {t('actions.menu')}
            </button>
          </div>
        </div>
      )}

      {mode === 'cpu' && <p className={styles.rules}>{t('streak.rules')}</p>}

      {winner !== null && (mode === 'pvp' || winner === 1) && (
        <div className={styles.confetti} aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} style={{ '--i': i, '--c': i % 2 ? PLAYER_COLORS[1] : PLAYER_COLORS[2] } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  )
}
