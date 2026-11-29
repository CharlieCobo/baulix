import { describe, expect, it } from 'vitest'
import { FINGER_COLORS, clampCount, decide, minFingers, pickColor, shuffle } from './logic'

/** rng determinista (LCG) para que los tests no dependan del azar. */
const seeded = (seed = 42) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32
    return s / 2 ** 32
  }
}

describe('colores', () => {
  it('no repite color mientras queden libres', () => {
    const rng = seeded()
    const used: string[] = []
    for (let i = 0; i < FINGER_COLORS.length; i++) used.push(pickColor(used, rng))
    expect(new Set(used).size).toBe(FINGER_COLORS.length)
  })
  it('con todos usados devuelve igualmente un color de la paleta', () => {
    expect(FINGER_COLORS).toContain(pickColor([...FINGER_COLORS], () => 0.5))
  })
})

describe('shuffle', () => {
  it('es una permutación y no toca el original', () => {
    const items = [1, 2, 3, 4, 5]
    const out = shuffle(items, seeded(7))
    expect([...out].sort()).toEqual(items)
    expect(items).toEqual([1, 2, 3, 4, 5])
  })
})

describe('mínimo de dedos', () => {
  it('uno: 2 · varios: elegidos + 1 · equipos: un dedo por equipo', () => {
    expect(minFingers('one', 3)).toBe(2)
    expect(minFingers('many', 2)).toBe(3)
    expect(minFingers('teams', 3)).toBe(3)
  })
  it('limita la cantidad a 2–4', () => {
    expect(clampCount(1)).toBe(2)
    expect(clampCount(9)).toBe(4)
  })
})

describe('sorteo', () => {
  const ids = [11, 22, 33, 44, 55]

  it('uno: un solo elegido, de entre los dedos', () => {
    const r = decide(ids, 'one', 2, seeded())
    expect(r.kind).toBe('winners')
    if (r.kind !== 'winners') return
    expect(r.winners).toHaveLength(1)
    expect(ids).toContain(r.winners[0])
  })

  it('varios: tantos elegidos como se pidan, sin repetir', () => {
    const r = decide(ids, 'many', 3, seeded())
    if (r.kind !== 'winners') throw new Error('esperaba elegidos')
    expect(r.winners).toHaveLength(3)
    expect(new Set(r.winners).size).toBe(3)
  })

  it('varios: siempre deja al menos a uno fuera', () => {
    const r = decide([1, 2], 'many', 4, seeded())
    if (r.kind !== 'winners') throw new Error('esperaba elegidos')
    expect(r.winners).toHaveLength(1)
  })

  it('equipos: todos tienen equipo y quedan equilibrados', () => {
    const r = decide(ids, 'teams', 2, seeded())
    if (r.kind !== 'teams') throw new Error('esperaba equipos')
    const sizes = [0, 0]
    for (const id of ids) sizes[r.teams[id]!]!++
    expect(Object.keys(r.teams)).toHaveLength(5)
    expect(Math.abs(sizes[0]! - sizes[1]!)).toBeLessThanOrEqual(1)
  })

  it('es justo: cada dedo sale elegido con frecuencia parecida', () => {
    const rng = seeded(3)
    const wins: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
    for (let i = 0; i < 8000; i++) {
      const r = decide([1, 2, 3, 4], 'one', 2, rng)
      if (r.kind === 'winners') wins[r.winners[0]!]!++
    }
    for (const n of Object.values(wins)) expect(n).toBeGreaterThan(1800) // ~2000 cada uno
  })
})
