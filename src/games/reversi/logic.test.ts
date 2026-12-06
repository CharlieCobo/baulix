import { describe, expect, it } from 'vitest'
import { CELLS, count, cpuMove, createGame, flipsFor, idx, legalMoves, play, type Cell, type ReversiState } from './logic'

/** Juega una lista de casillas [fila, columna] con el jugador en turno. */
function playAll(moves: [number, number][], from: ReversiState = createGame()): ReversiState {
  return moves.reduce<ReversiState>((s, [r, c]) => {
    const next = play(s, idx(r, c))
    if (!next) throw new Error(`Jugada inválida en ${r},${c}`)
    return next
  }, from)
}

/** Tablero a partir de un dibujo: '.' vacía, 'x' negras (1), 'o' blancas (2). */
function boardFrom(rows: string[]): Cell[] {
  return rows.join('').split('').map((ch) => (ch === 'x' ? 1 : ch === 'o' ? 2 : 0)) as Cell[]
}

const stateWith = (board: Cell[], turn: 1 | 2 = 1): ReversiState => ({ ...createGame(turn), board })

describe('posición inicial', () => {
  it('cuatro fichas en el centro y empiezan las negras', () => {
    const s = createGame()
    expect(count(s.board)).toEqual({ 1: 2, 2: 2 })
    expect(s.turn).toBe(1)
  })

  it('las negras tienen exactamente cuatro jugadas', () => {
    expect(legalMoves(createGame().board, 1).sort((a, b) => a - b)).toEqual([idx(2, 3), idx(3, 2), idx(4, 5), idx(5, 4)])
  })
})

describe('jugar', () => {
  it('voltea las fichas encerradas y pasa el turno', () => {
    const s = playAll([[2, 3]])
    expect(s.board[idx(2, 3)]).toBe(1)
    expect(s.board[idx(3, 3)]).toBe(1)
    expect(s.flipped).toEqual([idx(3, 3)])
    expect(count(s.board)).toEqual({ 1: 4, 2: 1 })
    expect(s.turn).toBe(2)
  })

  it('voltea en varias direcciones a la vez (también en diagonal)', () => {
    const board = boardFrom([
      'x.x.x...',
      '.ooo....',
      'xo.ox...',
      '.ooo....',
      'x.x.x...',
      '........',
      '........',
      '........',
    ])
    expect(flipsFor(board, idx(2, 2), 1).sort((a, b) => a - b)).toEqual(
      [idx(1, 1), idx(1, 2), idx(1, 3), idx(2, 1), idx(2, 3), idx(3, 1), idx(3, 2), idx(3, 3)].sort((a, b) => a - b),
    )
  })

  it('no se puede jugar en una casilla ocupada ni sin encerrar nada', () => {
    const s = createGame()
    expect(play(s, idx(3, 3))).toBeNull()
    expect(play(s, idx(0, 0))).toBeNull()
    expect(play(s, -1)).toBeNull()
    expect(play(s, CELLS)).toBeNull()
  })

  it('no voltea a través de un hueco ni hasta el borde', () => {
    const board = boardFrom(['.oo.x...', '........', '........', '........', '........', '........', '........', '........'])
    expect(flipsFor(board, idx(0, 0), 1)).toEqual([])
    const edge = boardFrom(['.ooooooo', '........', '........', '........', '........', '........', '........', '........'])
    expect(flipsFor(edge, idx(0, 0), 1)).toEqual([])
  })
})

describe('pasar y fin de partida', () => {
  it('si el rival no tiene jugada, pasa y repites turno', () => {
    // Blancas solo podrían jugar encerrando negras, y no hay ninguna encerrable
    const board = boardFrom([
      'xo......',
      '........',
      '........',
      '.......o',
      '.......x',
      '.......x',
      '........',
      '........',
    ])
    const s = play(stateWith(board, 1), idx(0, 2))!
    expect(s.board[idx(0, 1)]).toBe(1)
    // Las blancas aún tienen jugada (encima de la columna de negras), así que no pasan
    expect(s.passed).toBeNull()
    expect(s.turn).toBe(2)

    const lonely = boardFrom([
      'xo......',
      'o.......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
    ])
    const after = play(stateWith(lonely, 1), idx(0, 2))!
    // Las blancas no encierran nada, pero las negras aún pueden jugar en (2, 0): pasan las blancas
    expect(after.passed).toBe(2)
    expect(after.turn).toBe(1)
    expect(after.over).toBe(false)
  })

  it('termina cuando nadie puede jugar y gana quien tiene más fichas', () => {
    const board = boardFrom(['xo......', '........', '........', '........', '........', '........', '........', '........'])
    const s = play(stateWith(board, 1), idx(0, 2))!
    expect(s.over).toBe(true)
    expect(s.winner).toBe(1)
    expect(count(s.board)).toEqual({ 1: 3, 2: 0 })
  })

  it('empate con el mismo número de fichas', () => {
    // Tras jugar, cada uno tiene 3 y nadie encierra nada
    const board = boardFrom(['xo......', '........', '........', '........', '........', '........', '.......o', '......oo'])
    const s = play(stateWith(board, 1), idx(0, 2))!
    expect(s.over).toBe(true)
    expect(s.winner).toBeNull()
  })

  it('no se puede jugar con la partida terminada', () => {
    const board = boardFrom(['xo......', '........', '........', '........', '........', '........', '........', '........'])
    const s = play(stateWith(board, 1), idx(0, 2))!
    expect(play(s, idx(5, 5))).toBeNull()
  })
})

describe('CPU', () => {
  it('siempre elige una jugada legal', () => {
    let s = createGame()
    for (let k = 0; k < 20 && !s.over; k++) {
      const i = cpuMove(s, 'normal', () => 0.99)
      expect(legalMoves(s.board, s.turn)).toContain(i)
      s = play(s, i)!
    }
  })

  it('coge la esquina cuando puede', () => {
    const board = boardFrom([
      '.oox....',
      '.o......',
      'x.......',
      '........',
      '........',
      '........',
      '........',
      '........',
    ])
    expect(legalMoves(board, 1)).toContain(idx(0, 0))
    for (const level of ['normal', 'hard'] as const) expect(cpuMove(stateWith(board, 1), level, () => 0.99)).toBe(idx(0, 0))
  })

  it('devuelve -1 si no tiene jugada', () => {
    const board = boardFrom(['x.......', '........', '........', '........', '........', '........', '........', '........'])
    expect(cpuMove(stateWith(board, 1), 'hard')).toBe(-1)
  })

  it('una partida completa CPU contra CPU termina', () => {
    let s = createGame()
    let guard = 0
    while (!s.over && guard++ < 100) s = play(s, cpuMove(s, guard % 2 ? 'easy' : 'normal'))!
    expect(s.over).toBe(true)
    const c = count(s.board)
    expect(c[1] + c[2]).toBeGreaterThan(4)
  })
})
