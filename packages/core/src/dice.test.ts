import { describe, expect, it } from 'vitest'
import { compactFormula, d20Check, formatFormula, parseFormula, roll, rollDie, withAdvantage } from './dice'

/** rng que devuelve los valores dados en orden (0 ≤ v < 1). */
const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]!
}
/** Valor de rng que produce la cara `face` en un dado de `sides` caras. */
const face = (f: number, sides: number) => (f - 0.5) / sides

describe('parseFormula', () => {
  it('lee fórmulas habituales', () => {
    expect(parseFormula('d20')).toEqual({ terms: [{ count: 1, sides: 20, sign: 1 }], modifier: 0 })
    expect(parseFormula('2d6+3')).toEqual({ terms: [{ count: 2, sides: 6, sign: 1 }], modifier: 3 })
    expect(parseFormula(' 1D8 + 1d6 - 1 ')).toEqual({
      terms: [
        { count: 1, sides: 8, sign: 1 },
        { count: 1, sides: 6, sign: 1 },
      ],
      modifier: -1,
    })
    expect(parseFormula('d%')?.terms[0]?.sides).toBe(100)
    expect(parseFormula('4d6kh3')?.terms[0]?.keep).toEqual({ mode: 'high', n: 3 })
    expect(parseFormula('2d20kl1')?.terms[0]?.keep).toEqual({ mode: 'low', n: 1 })
  })
  it('rechaza lo que no es una fórmula', () => {
    for (const bad of ['', 'hola', '3', '2d', 'd1', '2d6+', '2d6 3', '0d6', '101d6', 'd1001', '4d6kh5', '2d6++1']) {
      expect(parseFormula(bad), bad).toBeNull()
    }
  })
  it('formatea y compacta', () => {
    const f = parseFormula('2d6+1d8-1')!
    expect(formatFormula(f)).toBe('2d6 + 1d8 − 1')
    expect(compactFormula(f)).toBe('2d6+1d8-1')
    expect(compactFormula(parseFormula('4d6kh3')!)).toBe('4d6kh3')
  })
})

describe('roll', () => {
  it('rollDie cubre de 1 a N', () => {
    expect(rollDie(6, () => 0)).toBe(1)
    expect(rollDie(6, () => 0.9999)).toBe(6)
  })
  it('suma dados y modificador', () => {
    const r = roll(parseFormula('2d6+3')!, seq(face(4, 6), face(5, 6)))
    expect(r.terms[0]!.rolls).toEqual([4, 5])
    expect(r.total).toBe(12)
  })
  it('resta términos con signo negativo', () => {
    const r = roll(parseFormula('1d10-1d4')!, seq(face(7, 10), face(3, 4)))
    expect(r.total).toBe(4)
  })
  it('se queda con los más altos (4d6kh3)', () => {
    const r = roll(parseFormula('4d6kh3')!, seq(face(1, 6), face(6, 6), face(3, 6), face(5, 6)))
    expect(r.terms[0]!.kept).toEqual([false, true, true, true])
    expect(r.total).toBe(14)
  })
  it('detecta críticos en un d20', () => {
    expect(roll(parseFormula('d20+5')!, () => face(20, 20)).critical).toBe('success')
    expect(roll(parseFormula('d20')!, () => face(1, 20)).critical).toBe('failure')
    expect(roll(parseFormula('d20')!, () => face(12, 20)).critical).toBeNull()
    expect(roll(parseFormula('2d20')!, () => face(20, 20)).critical).toBeNull() // dos d20 que cuentan: no es crítico
  })
  it('todas las caras salen con frecuencia parecida', () => {
    let s = 7
    const rng = () => {
      s = (s * 1664525 + 1013904223) % 2 ** 32
      return s / 2 ** 32
    }
    const counts = Array(7).fill(0) as number[]
    for (let i = 0; i < 6000; i++) counts[rollDie(6, rng)]!++
    for (let f = 1; f <= 6; f++) expect(counts[f]).toBeGreaterThan(850) // ~1000 cada una
  })
})

describe('ventaja y desventaja', () => {
  it('convierte 1d20 en 2d20 quedándose con el mayor o el menor', () => {
    const f = parseFormula('d20+2')!
    expect(withAdvantage(f, 'advantage').terms[0]).toMatchObject({ count: 2, keep: { mode: 'high', n: 1 } })
    expect(withAdvantage(f, 'disadvantage').terms[0]).toMatchObject({ count: 2, keep: { mode: 'low', n: 1 } })
    expect(withAdvantage(f, 'normal')).toBe(f)
  })
  it('d20Check: ventaja usa el más alto y mantiene el crítico', () => {
    const r = d20Check(3, 'advantage', seq(face(8, 20), face(20, 20)))
    expect(r.total).toBe(23)
    expect(r.critical).toBe('success')
    const low = d20Check(3, 'disadvantage', seq(face(8, 20), face(20, 20)))
    expect(low.total).toBe(11)
    expect(low.critical).toBeNull()
  })
})
