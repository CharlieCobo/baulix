import { describe, expect, it } from 'vitest'
import { addDie, addModifier, hasSingleD20, modifierOf } from './pool'

describe('edición de la fórmula con botones', () => {
  it('añade y agrupa dados', () => {
    let f = addDie('', 6)
    expect(f).toBe('1d6')
    f = addDie(f, 6)
    expect(f).toBe('2d6')
    f = addDie(f, 20)
    expect(f).toBe('2d6+1d20')
  })
  it('cambia el modificador y conserva los dados', () => {
    let f = addModifier('2d6', 1)
    expect(f).toBe('2d6+1')
    f = addModifier(f, -3)
    expect(f).toBe('2d6-2')
    expect(modifierOf(f)).toBe(-2)
  })
  it('no agrupa con términos que restan o se quedan con algunos', () => {
    expect(addDie('4d6kh3', 6)).toBe('4d6kh3+1d6')
  })
  it('detecta un d20 suelto para ventaja', () => {
    expect(hasSingleD20('1d20+5')).toBe(true)
    expect(hasSingleD20('2d20')).toBe(false)
    expect(hasSingleD20('2d6')).toBe(false)
  })
  it('sobre texto inválido empieza de cero', () => {
    expect(addDie('hola', 8)).toBe('1d8')
  })
})
