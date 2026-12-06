import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { vibrate } from '@core/lib/haptics'
import { useLocalStorage } from '@core/lib/useLocalStorage'
import { BOARD_COLOR, DISC_COLORS } from './colors'
import { CELLS, SIZE, count, cpuMove, createGame, legalMoves, other, play as playMove, type Level, type Player, type ReversiState } from './logic'
import { useReversiScores, type Mode } from './scores'
import styles from './Reversi.module.css'

const LEVELS: Level[] = ['easy', 'normal', 'hard']
/** Espera antes de que juegue la CPU: deja ver cómo se voltean tus fichas */
const CPU_DELAY_MS = 700

export default function Reversi() {
  const { t } = useTranslation('reversi')
  const [storedMode, setMode] = useLocalStorage<Mode>('reversi:mode', 'cpu')
  const [storedLevel, setLevel] = useLocalStorage<Level>('reversi:level', 'normal')
  const mode: Mode = storedMode === 'pvp' ? 'pvp' : 'cpu'
  const level = LEVELS.includes(storedLevel) ? storedLevel : 'normal'
  const scores = useReversiScores(mode, level)

  const [phase, setPhase] = useState<'menu' | 'playing'>('menu')
  const [starter, setStarter] = useState<Player>(1)
  const [game, setGame] = useState<ReversiState>(() => createGame(1))
  const [newBest, setNewBest] = useState(false)

  const over = game.over
  const cpuTurn = phase === 'playing' && mode === 'cpu' && game.turn === 2 && !over
  const humanTurn = phase === 'playing' && !over && !cpuTurn
  const legal = new Set(humanTurn ? legalMoves(game.board, game.turn) : [])
  const discs = count(game.board)
  const names: Record<Player, string> = {
    1: mode === 'cpu' ? t('players.you') : t('players.p1'),
    2: mode === 'cpu' ? t('players.cpu') : t('players.p2'),
  }

  /** Abandonar una partida empezada contra la CPU cuenta como derrota para la racha. */
  const abandon = () => {
    if (mode === 'cpu' && game.moves > 0 && !over) scores.recordCpu('loss')
    setNewBest(false)
  }

  const startGame = (first: Player) => {
    setStarter(first)
    setGame(createGame(first))
    setNewBest(false)
    setPhase('playing')
  }

  const play = (i: number) => {
    const next = playMove(game, i)
    if (!next) return
    setGame(next)
    if (next.over) {
      if (next.winner) {
        scores.addWin(next.winner)
        if (mode === 'cpu') setNewBest(scores.recordCpu(next.winner === 1 ? 'win' : 'loss'))
        vibrate(next.winner === 1 || mode === 'pvp' ? [40, 60, 40, 60, 120] : [90, 50, 90])
      } else {
        if (mode === 'cpu') scores.recordCpu('draw')
        vibrate([30, 30, 30])
      }
    } else {
      vibrate(next.passed ? [20, 40, 20] : 10)
    }
  }

  // Turno de la CPU
  useEffect(() => {
    if (!cpuTurn) return
    const timer = setTimeout(() => {
      const i = cpuMove(game, level)
      if (i !== -1) play(i)
    }, CPU_DELAY_MS)
    return () => clearTimeout(timer)
    // play depende de game, que ya está en las dependencias
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurn, game, level])

  // Si sales a mitad de partida contra la CPU, también se rompe la racha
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

  // ─── Menú ──────────────────────────────────────────────────────────────────

  if (phase === 'menu') {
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

  // ─── Partida ───────────────────────────────────────────────────────────────

  const flipped = new Set(game.flipped)
  const status = cpuTurn
    ? t('status.thinking')
    : over && !game.winner
      ? t('status.draw')
      : game.winner && mode === 'cpu'
        ? t(game.winner === 1 ? 'status.youWin' : 'status.youLose')
        : null
  const passNote =
    !over && game.passed
      ? mode === 'cpu'
        ? t(game.passed === 1 ? 'status.passedYou' : 'status.passedCpu')
        : t('status.passed', { name: names[game.passed] })
      : null

  return (
    <div className={styles.game}>
      <div className={styles.score}>
        {([1, 2] as Player[]).map((p) => (
          <div
            key={p}
            className={`${styles.pcard} ${game.turn === p && !over ? styles.active : ''} ${game.winner === p ? styles.winner : ''}`}
            style={{ '--c': DISC_COLORS[p] } as CSSProperties}
          >
            <span className={styles.disc} />
            <span className={styles.pname}>
              {names[p]}
              <small>
                {' '}
                · 🏆 {scores.wins[p]}
              </small>
            </span>
            <span key={discs[p]} className={styles.pts}>
              {discs[p]}
            </span>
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

      <div className={styles.status} aria-live="polite">
        {status ?? (
          <Trans
            t={t}
            i18nKey={game.winner ? 'status.win' : mode === 'cpu' ? 'status.yourTurn' : 'status.turn'}
            values={{ name: names[game.winner ?? game.turn] }}
            components={{ player: <span className={`${styles.who} ${(game.winner ?? game.turn) === 2 ? styles.light : ''}`} style={{ '--c': DISC_COLORS[game.winner ?? game.turn] } as CSSProperties} /> }}
          />
        )}
        {passNote && (
          <span key={game.moves} className={styles.pass}>
            {passNote}
          </span>
        )}
      </div>

      <div
        className={styles.board}
        style={{ '--board': BOARD_COLOR, '--turn': DISC_COLORS[game.turn] } as CSSProperties}
        role="grid"
        aria-label={t('board.label')}
      >
        {Array.from({ length: CELLS }, (_, i) => {
          const p = game.board[i] ?? 0
          const isLegal = legal.has(i)
          const label = `${t('board.cell', { row: Math.floor(i / SIZE) + 1, col: (i % SIZE) + 1 })}, ${
            p === 1 ? t('board.black') : p === 2 ? t('board.white') : isLegal ? t('board.legal') : t('board.empty')
          }`
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              className={`${styles.cell} ${isLegal ? styles.legal : ''}`}
              disabled={!isLegal}
              onClick={() => play(i)}
              aria-label={label}
            >
              {p !== 0 && (
                <span
                  // La key cambia al voltear para relanzar la animación
                  key={`${p}-${game.moves}-${flipped.has(i) || game.lastMove === i}`}
                  className={`${styles.piece} ${flipped.has(i) ? styles.flip : ''} ${game.lastMove === i ? styles.placed : ''} ${
                    over && game.winner && p !== game.winner ? styles.dim : ''
                  }`}
                  style={{ '--c': DISC_COLORS[p], '--from': DISC_COLORS[other(p)] } as CSSProperties}
                />
              )}
            </button>
          )
        })}
      </div>

      <div className={styles.actions}>
        <button
          className={styles.primary}
          onClick={() => {
            abandon()
            // Alterna quién empieza; en 2 jugadores empieza quien perdió
            startGame(game.winner && mode === 'pvp' ? other(game.winner) : other(starter))
          }}
        >
          {t('actions.newGame')}
        </button>
        <button
          className={styles.ghost}
          onClick={() => {
            abandon()
            setPhase('menu')
          }}
        >
          {t('actions.menu')}
        </button>
      </div>

      {mode === 'cpu' && <p className={styles.rules}>{t('streak.rules')}</p>}

      {game.winner && (mode === 'pvp' || game.winner === 1) && (
        <div className={styles.confetti} aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} style={{ '--i': i, '--c': i % 2 ? DISC_COLORS[1] : BOARD_COLOR } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  )
}
