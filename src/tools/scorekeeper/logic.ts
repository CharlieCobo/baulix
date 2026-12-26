/**
 * Marcador: lógica pura de las partidas. Sin React.
 *
 * Dos modos:
 * - "rounds": puntos ronda a ronda. Gana el primero en llegar al objetivo
 *   ("highest") o, si gana quien menos tiene ("lowest"), la partida acaba
 *   cuando alguien llega al objetivo y gana el de menos puntos.
 * - "levels": nivel + bonus de equipo = fuerza. Gana quien llega al nivel máximo.
 */

export type Mode = 'rounds' | 'levels'
export type WinRule = 'highest' | 'lowest'
export type PresetId = 'reach500' | 'lowestTo100' | 'free' | 'level10'

export interface Player {
  id: string
  name: string
  color: string
}

interface Base {
  id: string
  players: Player[]
  createdAt: number
  updatedAt: number
}

export interface RoundsGame extends Base {
  mode: 'rounds'
  winRule: WinRule
  /** null: sin objetivo (se juega libre) */
  target: number | null
  /** Una entrada por ronda: puntos de cada jugador por su id */
  rounds: Record<string, number>[]
}

export interface LevelsGame extends Base {
  mode: 'levels'
  maxLevel: number
  stats: Record<string, { level: number; gear: number }>
}

export type Game = RoundsGame | LevelsGame

export const PLAYER_COLORS = ['#ff5d8f', '#4cc9f0', '#b8e04a', '#a35cf0', '#f7b538', '#ff8a5b', '#5ee6b8', '#3b6ff0', '#f0505a', '#e7e9ff'] as const
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 10
export const MIN_LEVEL = 1

export const PRESETS: Record<PresetId, { mode: Mode; winRule?: WinRule; target?: number | null; maxLevel?: number }> = {
  reach500: { mode: 'rounds', winRule: 'highest', target: 500 },
  lowestTo100: { mode: 'rounds', winRule: 'lowest', target: 100 },
  free: { mode: 'rounds', winRule: 'highest', target: null },
  level10: { mode: 'levels', maxLevel: 10 },
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const int = (n: number) => (Number.isFinite(n) ? Math.trunc(n) : 0)

// ─── Crear ───────────────────────────────────────────────────────────────────

/** Jugadores a partir de sus nombres (los vacíos se llaman "Jugador N"). */
export function makePlayers(names: readonly string[], fallback: (n: number) => string): Player[] {
  return names.slice(0, MAX_PLAYERS).map((name, i) => ({
    id: newId(),
    name: name.trim() || fallback(i + 1),
    color: PLAYER_COLORS[i % PLAYER_COLORS.length]!,
  }))
}

export function createRoundsGame(players: Player[], winRule: WinRule, target: number | null, now = Date.now()): RoundsGame {
  return { id: newId(), mode: 'rounds', players, winRule, target: target && target > 0 ? int(target) : null, rounds: [], createdAt: now, updatedAt: now }
}

export function createLevelsGame(players: Player[], maxLevel = 10, now = Date.now()): LevelsGame {
  const stats: LevelsGame['stats'] = {}
  for (const p of players) stats[p.id] = { level: MIN_LEVEL, gear: 0 }
  return { id: newId(), mode: 'levels', players, maxLevel: Math.max(2, int(maxLevel)), stats, createdAt: now, updatedAt: now }
}

export function createFromPreset(preset: PresetId, players: Player[], now = Date.now()): Game {
  const p = PRESETS[preset]
  return p.mode === 'levels' ? createLevelsGame(players, p.maxLevel, now) : createRoundsGame(players, p.winRule ?? 'highest', p.target ?? null, now)
}

/** Misma partida (jugadores y reglas) con el marcador a cero. */
export function rematch(game: Game, now = Date.now()): Game {
  return game.mode === 'levels' ? createLevelsGame(game.players, game.maxLevel, now) : createRoundsGame(game.players, game.winRule, game.target, now)
}

// ─── Rondas ──────────────────────────────────────────────────────────────────

export function totals(game: RoundsGame): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of game.players) out[p.id] = 0
  for (const round of game.rounds) for (const p of game.players) out[p.id]! += round[p.id] ?? 0
  return out
}

const touch = <G extends Game>(game: G, patch: Partial<G>, now = Date.now()): G => ({ ...game, ...patch, updatedAt: now })

const cleanRound = (game: RoundsGame, scores: Record<string, number>) => Object.fromEntries(game.players.map((p) => [p.id, int(scores[p.id] ?? 0)]))

export const addRound = (game: RoundsGame, scores: Record<string, number>, now?: number) =>
  touch(game, { rounds: [...game.rounds, cleanRound(game, scores)] }, now)

export const updateRound = (game: RoundsGame, index: number, scores: Record<string, number>, now?: number) =>
  index < 0 || index >= game.rounds.length ? game : touch(game, { rounds: game.rounds.map((r, i) => (i === index ? cleanRound(game, scores) : r)) }, now)

export const removeRound = (game: RoundsGame, index: number, now?: number) =>
  index < 0 || index >= game.rounds.length ? game : touch(game, { rounds: game.rounds.filter((_, i) => i !== index) }, now)

/** Quita la última ronda. */
export const undoRound = (game: RoundsGame, now?: number) => removeRound(game, game.rounds.length - 1, now)

// ─── Niveles ─────────────────────────────────────────────────────────────────

export const strength = (s: { level: number; gear: number }) => s.level + s.gear

/** Cambia nivel (entre 1 y el máximo) o bonus de equipo (puede ser negativo por maldiciones). */
export function changeStat(game: LevelsGame, playerId: string, stat: 'level' | 'gear', delta: number, now?: number): LevelsGame {
  const current = game.stats[playerId]
  if (!current) return game
  const next = { ...current }
  if (stat === 'level') next.level = Math.min(game.maxLevel, Math.max(MIN_LEVEL, current.level + int(delta)))
  else next.gear = current.gear + int(delta)
  return touch(game, { stats: { ...game.stats, [playerId]: next } }, now)
}

// ─── Clasificación y ganador ─────────────────────────────────────────────────

/** Valor con el que compite cada jugador (total, o nivel en modo niveles). */
function scoreOf(game: Game, playerId: string): number {
  if (game.mode === 'rounds') return totals(game)[playerId] ?? 0
  const s = game.stats[playerId]
  return s ? s.level : MIN_LEVEL
}

/** Jugadores ordenados del primero al último, con su puesto (los empates comparten puesto). */
export function ranking(game: Game): { player: Player; score: number; place: number }[] {
  const lowFirst = game.mode === 'rounds' && game.winRule === 'lowest'
  const rows = game.players.map((player) => ({
    player,
    score: scoreOf(game, player.id),
    // En niveles, a igual nivel desempata la fuerza
    tie: game.mode === 'levels' ? strength(game.stats[player.id] ?? { level: 1, gear: 0 }) : 0,
  }))
  rows.sort((a, b) => (lowFirst ? a.score - b.score : b.score - a.score) || b.tie - a.tie)
  let place = 0
  return rows.map((r, i) => {
    const prev = rows[i - 1]
    if (!prev || prev.score !== r.score || prev.tie !== r.tie) place = i + 1
    return { player: r.player, score: r.score, place }
  })
}

/** Ids de los ganadores si la partida ha terminado (puede haber empate); null si sigue. */
export function winners(game: Game): string[] | null {
  if (game.mode === 'levels') {
    const won = game.players.filter((p) => (game.stats[p.id]?.level ?? 0) >= game.maxLevel).map((p) => p.id)
    return won.length ? won : null
  }
  if (game.target === null || game.rounds.length === 0) return null
  const t = totals(game)
  const values = game.players.map((p) => t[p.id] ?? 0)
  if (!values.some((v) => v >= game.target!)) return null
  const best = game.winRule === 'highest' ? Math.max(...values) : Math.min(...values)
  return game.players.filter((p) => t[p.id] === best).map((p) => p.id)
}

/** Puntos que le faltan al jugador para el objetivo (solo "highest" con objetivo). */
export function remaining(game: RoundsGame, playerId: string): number | null {
  if (game.target === null) return null
  return Math.max(0, game.target - (totals(game)[playerId] ?? 0))
}
