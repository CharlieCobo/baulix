/**
 * Lógica pura del Reversi: tablero de 8 × 8.
 * Juegas una ficha que encierre en línea recta (horizontal, vertical o diagonal)
 * una o más fichas del rival; todas las encerradas se voltean a tu color.
 * Si no tienes jugada pasas, y la partida acaba cuando ninguno puede jugar.
 * Incluye la CPU (minimax con poda alfa-beta y tabla de posiciones).
 */

export type Player = 1 | 2
export type Cell = 0 | Player
export type Level = 'easy' | 'normal' | 'hard'
export type Rng = () => number

export interface ReversiState {
  board: Cell[]
  turn: Player
  /** Fin de partida: nadie puede jugar */
  over: boolean
  /** Ganador al terminar (null si empate o en juego) */
  winner: Player | null
  lastMove: number | null
  /** Fichas volteadas en la última jugada (para animarlas) */
  flipped: number[]
  /** Jugador que acaba de pasar por no tener jugada */
  passed: Player | null
  moves: number
}

export const SIZE = 8
export const CELLS = SIZE * SIZE

export const idx = (row: number, col: number) => row * SIZE + col
export const other = (p: Player): Player => (p === 1 ? 2 : 1)

const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const

export function initialBoard(): Cell[] {
  const board = Array<Cell>(CELLS).fill(0)
  board[idx(3, 3)] = 2
  board[idx(4, 4)] = 2
  board[idx(3, 4)] = 1
  board[idx(4, 3)] = 1
  return board
}

export function createGame(starter: Player = 1): ReversiState {
  return { board: initialBoard(), turn: starter, over: false, winner: null, lastMove: null, flipped: [], passed: null, moves: 0 }
}

/** Fichas que se voltearían si `p` juega en `i` (vacío si la jugada no es legal). */
export function flipsFor(board: readonly Cell[], i: number, p: Player): number[] {
  if (i < 0 || i >= CELLS || board[i] !== 0) return []
  const row = Math.floor(i / SIZE)
  const col = i % SIZE
  const opp = other(p)
  const flips: number[] = []
  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = []
    let r = row + dr
    let c = col + dc
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[idx(r, c)] === opp) {
      line.push(idx(r, c))
      r += dr
      c += dc
    }
    if (line.length > 0 && r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[idx(r, c)] === p) flips.push(...line)
  }
  return flips
}

/** Casillas donde `p` puede jugar. */
export function legalMoves(board: readonly Cell[], p: Player): number[] {
  const moves: number[] = []
  for (let i = 0; i < CELLS; i++) if (board[i] === 0 && flipsFor(board, i, p).length > 0) moves.push(i)
  return moves
}

export function count(board: readonly Cell[]): Record<Player, number> {
  let a = 0
  let b = 0
  for (const c of board) {
    if (c === 1) a++
    else if (c === 2) b++
  }
  return { 1: a, 2: b }
}

/**
 * Juega en `i` con el jugador en turno. Devuelve null si no se puede.
 * Si el rival no tiene jugada, pasa solo y repite turno; si nadie puede, termina.
 */
export function play(s: ReversiState, i: number): ReversiState | null {
  if (s.over) return null
  const flips = flipsFor(s.board, i, s.turn)
  if (flips.length === 0) return null
  const board = [...s.board]
  board[i] = s.turn
  for (const f of flips) board[f] = s.turn

  const opp = other(s.turn)
  let turn = opp
  let passed: Player | null = null
  let over = false
  if (legalMoves(board, opp).length === 0) {
    if (legalMoves(board, s.turn).length === 0) over = true
    else {
      passed = opp
      turn = s.turn
    }
  }
  const c = count(board)
  return {
    board,
    turn,
    over,
    winner: over && c[1] !== c[2] ? (c[1] > c[2] ? 1 : 2) : null,
    lastMove: i,
    flipped: flips,
    passed,
    moves: s.moves + 1,
  }
}

// ─── CPU ─────────────────────────────────────────────────────────────────────

/** Profundidad de búsqueda y probabilidad de jugada al azar por nivel. */
export const CPU: Record<Level, { depth: number; randomness: number }> = {
  easy: { depth: 1, randomness: 0.4 },
  normal: { depth: 3, randomness: 0.05 },
  hard: { depth: 4, randomness: 0 },
}

/**
 * Valor de cada casilla: las esquinas son oro (no se pueden voltear),
 * las casillas pegadas a una esquina vacía son peligrosas (se la regalan al rival).
 */
// prettier-ignore
const WEIGHTS = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
]

/** Valoración de una posición para `me` (positiva = buena). */
export function evaluate(board: readonly Cell[], me: Player): number {
  const opp = other(me)
  let positional = 0
  for (let i = 0; i < CELLS; i++) {
    if (board[i] === me) positional += WEIGHTS[i]!
    else if (board[i] === opp) positional -= WEIGHTS[i]!
  }
  // Movilidad: tener más opciones que el rival suele ganar partidas
  const mobility = legalMoves(board, me).length - legalMoves(board, opp).length
  return positional + mobility * 5
}

const WIN_SCORE = 1_000_000

function minimax(s: ReversiState, depth: number, alpha: number, beta: number, me: Player): number {
  if (s.over) {
    const c = count(s.board)
    const diff = c[me] - c[other(me)]
    return diff === 0 ? 0 : Math.sign(diff) * WIN_SCORE + diff
  }
  if (depth === 0) return evaluate(s.board, me)

  const maximizing = s.turn === me
  let best = maximizing ? -Infinity : Infinity
  for (const i of orderMoves(legalMoves(s.board, s.turn))) {
    const v = minimax(play(s, i)!, depth - 1, alpha, beta, me)
    if (maximizing) {
      best = Math.max(best, v)
      alpha = Math.max(alpha, v)
    } else {
      best = Math.min(best, v)
      beta = Math.min(beta, v)
    }
    if (alpha >= beta) break
  }
  return best
}

/** Mejores casillas primero (mejora mucho la poda). */
const orderMoves = (moves: number[]) => moves.sort((a, b) => WEIGHTS[b]! - WEIGHTS[a]!)

/** Casilla que elige la CPU (juega con el turno actual), o -1 si no tiene jugada. */
export function cpuMove(s: ReversiState, level: Level, rng: Rng = Math.random): number {
  const moves = legalMoves(s.board, s.turn)
  if (moves.length === 0) return -1
  const me = s.turn

  const { depth, randomness } = CPU[level]
  if (rng() < randomness) return moves[Math.floor(rng() * moves.length)]!

  let bestMove = moves[0]!
  let bestScore = -Infinity
  for (const i of orderMoves(moves)) {
    const v = minimax(play(s, i)!, depth - 1, -Infinity, Infinity, me)
    if (v > bestScore) {
      bestScore = v
      bestMove = i
    }
  }
  return bestMove
}
