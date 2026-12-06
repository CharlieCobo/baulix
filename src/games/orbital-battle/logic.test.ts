import { describe, expect, it } from 'vitest'
import {
  CELLS,
  FLEET,
  cpuShot,
  createBattle,
  emptyShots,
  fire,
  fleetDestroyed,
  heatMap,
  idx,
  nextToPlace,
  occupied,
  placeShip,
  randomFleet,
  shipCells,
  type BattleState,
  type Sector,
  type Ship,
} from './logic'

/** Generador pseudoaleatorio con semilla, para tests reproducibles. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** Flota en filas pares, cada nave empezando en la columna 0. */
const rowFleet = (): Ship[] =>
  FLEET.map((f, k) => ({ id: f.id, cells: shipCells(idx(k * 2, 0), f.size, 'h')!, orientation: 'h' as const }))

describe('colocación', () => {
  it('una nave no se sale del sector', () => {
    expect(shipCells(idx(0, 7), 4, 'h')).toBeNull()
    expect(shipCells(idx(7, 0), 4, 'v')).toBeNull()
    expect(shipCells(idx(0, 6), 4, 'h')).toEqual([idx(0, 6), idx(0, 7), idx(0, 8), idx(0, 9)])
  })

  it('al tocar cerca del borde, la nave se desplaza hacia dentro', () => {
    const ships = placeShip([], 'mothership', idx(3, 9), 'h')!
    expect(ships[0]!.cells).toEqual([idx(3, 5), idx(3, 6), idx(3, 7), idx(3, 8), idx(3, 9)])
  })

  it('no se puede solapar con otra nave, pero sí recolocar la misma', () => {
    const one = placeShip([], 'mothership', idx(0, 0), 'h')!
    expect(placeShip(one, 'cruiser', idx(0, 2), 'v')).toBeNull()
    const moved = placeShip(one, 'mothership', idx(0, 2), 'h')!
    expect(moved).toHaveLength(1)
    expect(moved[0]!.cells[0]).toBe(idx(0, 2))
  })

  it('indica la siguiente nave por colocar', () => {
    expect(nextToPlace([])).toBe('mothership')
    expect(nextToPlace(rowFleet())).toBeNull()
  })

  it('la flota al azar está completa, dentro del sector y sin solapes', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const ships = randomFleet(seeded(seed))
      expect(ships.map((s) => s.id)).toEqual(FLEET.map((f) => f.id))
      const total = FLEET.reduce((n, f) => n + f.size, 0)
      expect(occupied(ships).size).toBe(total)
      for (const s of ships) for (const i of s.cells) expect(i >= 0 && i < CELLS).toBe(true)
    }
  })
})

describe('disparos', () => {
  const battle = () => createBattle({ 1: rowFleet(), 2: rowFleet() })

  it('fallar pasa el turno', () => {
    const s = fire(battle(), idx(1, 0))!
    expect(s.sectors[2].shots[idx(1, 0)]).toBe(1)
    expect(s.lastResult).toEqual({ by: 1, result: 'miss', ship: null })
    expect(s.turn).toBe(2)
  })

  it('impactar da otro disparo', () => {
    const s = fire(battle(), idx(0, 0))!
    expect(s.lastResult?.result).toBe('hit')
    expect(s.turn).toBe(1)
    expect(s.stats[1]).toEqual({ shots: 1, hits: 1 })
  })

  it('destruir una nave lo anuncia', () => {
    let s = battle()
    s = fire(s, idx(8, 0))!
    s = fire(s, idx(8, 1))!
    expect(s.lastResult).toEqual({ by: 1, result: 'sunk', ship: 'fighter' })
  })

  it('no se puede repetir casilla', () => {
    const s = fire(battle(), idx(1, 0))!
    const back = fire(s, idx(1, 0)) // ahora dispara el 2, al sector del 1
    expect(back).not.toBeNull()
    const again = fire({ ...s, turn: 1 }, idx(1, 0))
    expect(again).toBeNull()
  })

  it('gana quien destruye toda la flota', () => {
    let s: BattleState = battle()
    for (const ship of rowFleet()) for (const i of ship.cells) s = fire(s, i)!
    expect(s.winner).toBe(1)
    expect(fleetDestroyed(s.sectors[2])).toBe(true)
    expect(fire(s, idx(9, 9))).toBeNull()
  })
})

describe('CPU', () => {
  const sectorWith = (marks: Record<number, 1 | 2>, ships = rowFleet()): Sector => {
    const shots = emptyShots()
    for (const [i, v] of Object.entries(marks)) shots[Number(i)] = v
    return { ships, shots }
  }

  it('nunca repite casilla', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const sector = sectorWith({ [idx(0, 0)]: 2, [idx(5, 5)]: 1 })
      for (let k = 0; k < 30; k++) expect(sector.shots[cpuShot(sector, level, seeded(k))]).toBe(0)
    }
  })

  it('remata siguiendo la línea de dos impactos', () => {
    const sector = sectorWith({ [idx(4, 4)]: 2, [idx(4, 5)]: 2 }, [{ id: 'cruiser', cells: [idx(4, 3), idx(4, 4), idx(4, 5), idx(4, 6)], orientation: 'h' }])
    for (let k = 0; k < 10; k++) expect([idx(4, 3), idx(4, 6)]).toContain(cpuShot(sector, 'normal', seeded(k)))
  })

  it('en Difícil, con un impacto abierto dispara al lado', () => {
    const sector = sectorWith({ [idx(5, 5)]: 2 })
    expect([idx(4, 5), idx(6, 5), idx(5, 4), idx(5, 6)]).toContain(cpuShot(sector, 'hard', seeded(3)))
  })

  it('el mapa de probabilidad ignora casillas sin hueco para ninguna nave', () => {
    // Casilla (0,0) rodeada de vacíos: no cabe ni el caza
    const sector = sectorWith({ [idx(0, 1)]: 1, [idx(1, 0)]: 1 })
    expect(heatMap(sector)[idx(0, 0)]).toBe(0)
  })

  it('la CPU termina destruyendo una flota en cada nivel', () => {
    for (const [level, max] of [
      ['easy', 100],
      ['normal', 100],
      ['hard', 100],
    ] as const) {
      const rng = seeded(7)
      let s = createBattle({ 1: randomFleet(rng), 2: randomFleet(rng) }, 2)
      let guard = 0
      while (s.winner === null && guard++ < 500) {
        // Solo dispara la CPU
        s = { ...s, turn: 2 }
        s = fire(s, cpuShot(s.sectors[1], level, rng))!
      }
      expect(s.winner).toBe(2)
      expect(s.stats[2].shots).toBeLessThanOrEqual(max)
    }
  })

  it('Difícil gana de media en menos disparos que Fácil', () => {
    const average = (level: 'easy' | 'hard') => {
      let total = 0
      for (let g = 0; g < 15; g++) {
        const rng = seeded(100 + g)
        let s = createBattle({ 1: randomFleet(rng), 2: randomFleet(rng) }, 2)
        while (s.winner === null) s = fire({ ...s, turn: 2 }, cpuShot(s.sectors[1], level, rng))!
        total += s.stats[2].shots
      }
      return total / 15
    }
    expect(average('hard')).toBeLessThan(average('easy'))
  })
})
