import { describe, expect, it } from 'vitest'
import {
  MAX_PLAYERS,
  addRound,
  changeStat,
  createFromPreset,
  createLevelsGame,
  createRoundsGame,
  makePlayers,
  ranking,
  rematch,
  remaining,
  removeRound,
  strength,
  totals,
  undoRound,
  updateRound,
  winners,
  type LevelsGame,
  type RoundsGame,
} from './logic'

const fallback = (n: number) => `Jugador ${n}`
const trio = () => makePlayers(['Ana', '', 'Cleo'], fallback)
const ids = (g: { players: { id: string }[] }) => g.players.map((p) => p.id) as [string, string, string]

describe('jugadores', () => {
  it('nombra a los que no tienen nombre y les da colores distintos', () => {
    const p = trio()
    expect(p.map((x) => x.name)).toEqual(['Ana', 'Jugador 2', 'Cleo'])
    expect(new Set(p.map((x) => x.color)).size).toBe(3)
    expect(new Set(p.map((x) => x.id)).size).toBe(3)
  })
  it('como mucho 10 jugadores', () => {
    expect(makePlayers(Array(15).fill('x'), fallback)).toHaveLength(MAX_PLAYERS)
  })
})

describe('modo rondas', () => {
  it('suma las rondas y guarda solo enteros de los jugadores de la partida', () => {
    let g = createRoundsGame(trio(), 'highest', 500)
    const [a, b, c] = ids(g)
    g = addRound(g, { [a]: 20, [b]: 35.7, [c]: -5, intruso: 99 })
    g = addRound(g, { [a]: 10 })
    expect(totals(g)).toEqual({ [a]: 30, [b]: 35, [c]: -5 })
    expect(Object.keys(g.rounds[0]!)).toHaveLength(3)
  })

  it('editar, borrar y deshacer rondas', () => {
    let g = createRoundsGame(trio(), 'highest', null)
    const [a, b, c] = ids(g)
    g = addRound(g, { [a]: 5, [b]: 5, [c]: 5 })
    g = addRound(g, { [a]: 7, [b]: 0, [c]: 1 })
    g = updateRound(g, 0, { [a]: 1, [b]: 2, [c]: 3 })
    expect(totals(g)).toEqual({ [a]: 8, [b]: 2, [c]: 4 })
    g = undoRound(g)
    expect(g.rounds).toHaveLength(1)
    g = removeRound(g, 0)
    expect(g.rounds).toHaveLength(0)
    expect(undoRound(g)).toBe(g) // sin rondas no cambia
    expect(updateRound(g, 5, {})).toBe(g)
  })

  it('"highest": gana el primero que llega al objetivo; con varios, el de más puntos', () => {
    let g = createRoundsGame(trio(), 'highest', 100)
    const [a, b, c] = ids(g)
    g = addRound(g, { [a]: 60, [b]: 90, [c]: 10 })
    expect(winners(g)).toBeNull()
    expect(remaining(g, b)).toBe(10)
    g = addRound(g, { [a]: 50, [b]: 15, [c]: 0 })
    expect(winners(g)).toEqual([a]) // 110 > 105
    expect(remaining(g, a)).toBe(0)
  })

  it('"lowest": acaba cuando alguien llega al objetivo y gana el de menos', () => {
    let g = createRoundsGame(trio(), 'lowest', 100)
    const [a, b, c] = ids(g)
    g = addRound(g, { [a]: 40, [b]: 20, [c]: 60 })
    expect(winners(g)).toBeNull()
    g = addRound(g, { [a]: 30, [b]: 30, [c]: 45 })
    expect(winners(g)).toEqual([b])
    expect(ranking(g).map((r) => r.player.id)).toEqual([b, a, c])
  })

  it('empates: comparten puesto y ganan juntos', () => {
    let g = createRoundsGame(trio(), 'highest', 50)
    const [a, b, c] = ids(g)
    g = addRound(g, { [a]: 50, [b]: 50, [c]: 10 })
    expect(winners(g)).toEqual([a, b])
    expect(ranking(g).map((r) => r.place)).toEqual([1, 1, 3])
  })

  it('sin objetivo nunca termina', () => {
    let g = createRoundsGame(trio(), 'highest', null)
    g = addRound(g, { [ids(g)[0]]: 10000 })
    expect(winners(g)).toBeNull()
    expect(remaining(g, ids(g)[0])).toBeNull()
  })
})

describe('modo niveles', () => {
  it('nivel entre 1 y el máximo; el bonus puede ser negativo; fuerza = nivel + bonus', () => {
    let g = createLevelsGame(trio(), 10)
    const [a] = ids(g)
    g = changeStat(g, a, 'level', -3)
    expect(g.stats[a]).toEqual({ level: 1, gear: 0 })
    g = changeStat(g, a, 'level', 4)
    g = changeStat(g, a, 'gear', 3)
    g = changeStat(g, a, 'gear', -5)
    expect(g.stats[a]).toEqual({ level: 5, gear: -2 })
    expect(strength(g.stats[a]!)).toBe(3)
    g = changeStat(g, a, 'level', 99)
    expect(g.stats[a]!.level).toBe(10)
  })

  it('gana quien llega al nivel máximo; a igual nivel ordena la fuerza', () => {
    let g: LevelsGame = createLevelsGame(trio(), 10)
    const [a, b, c] = ids(g)
    g = changeStat(g, a, 'level', 4)
    g = changeStat(g, b, 'level', 4)
    g = changeStat(g, b, 'gear', 6)
    expect(ranking(g).map((r) => r.player.id)).toEqual([b, a, c])
    expect(winners(g)).toBeNull()
    g = changeStat(g, c, 'level', 9)
    expect(winners(g)).toEqual([c])
  })

  it('jugador desconocido: no cambia nada', () => {
    const g = createLevelsGame(trio())
    expect(changeStat(g, 'nadie', 'level', 1)).toBe(g)
  })
})

describe('plantillas y revancha', () => {
  it('las plantillas crean la partida correcta', () => {
    expect(createFromPreset('reach500', trio())).toMatchObject({ mode: 'rounds', winRule: 'highest', target: 500 })
    expect(createFromPreset('lowestTo100', trio())).toMatchObject({ mode: 'rounds', winRule: 'lowest', target: 100 })
    expect(createFromPreset('free', trio())).toMatchObject({ mode: 'rounds', target: null })
    expect(createFromPreset('level10', trio())).toMatchObject({ mode: 'levels', maxLevel: 10 })
  })

  it('revancha: mismos jugadores y reglas, marcador a cero, id nuevo', () => {
    let g = createRoundsGame(trio(), 'lowest', 100) as RoundsGame
    g = addRound(g, { [ids(g)[0]]: 30 })
    const r = rematch(g) as RoundsGame
    expect(r.id).not.toBe(g.id)
    expect(r.players).toEqual(g.players)
    expect(r.rounds).toEqual([])
    expect(r).toMatchObject({ winRule: 'lowest', target: 100 })
    const lv = rematch(changeStat(createLevelsGame(trio(), 8), ids(g)[0], 'level', 3)) as LevelsGame
    expect(lv.maxLevel).toBe(8)
    expect(Object.values(lv.stats).every((s) => s.level === 1 && s.gear === 0)).toBe(true)
  })
})
