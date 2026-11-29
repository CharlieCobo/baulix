import { compactFormula, parseFormula, type Formula } from '@core/lib/dice'

/**
 * Edición de la fórmula a golpe de botón: sumar un dado o cambiar el
 * modificador sobre lo que ya hay escrito. Puro, para poder testearlo.
 */
const EMPTY: Formula = { terms: [], modifier: 0 }

const read = (text: string): Formula => parseFormula(text) ?? EMPTY

const write = (f: Formula) => (f.terms.length ? compactFormula(f) : f.modifier ? String(f.modifier) : '')

/** Añade un dado de `sides` caras (se agrupa con los iguales: 1d6 → 2d6). */
export function addDie(text: string, sides: number): string {
  const f = read(text)
  const i = f.terms.findIndex((t) => t.sides === sides && t.sign === 1 && !t.keep)
  const terms = [...f.terms]
  if (i >= 0) terms[i] = { ...terms[i]!, count: Math.min(100, terms[i]!.count + 1) }
  else terms.push({ count: 1, sides, sign: 1 })
  return write({ ...f, terms })
}

export function addModifier(text: string, delta: number): string {
  const f = read(text)
  return write({ ...f, modifier: f.modifier + delta })
}

export const modifierOf = (text: string) => read(text).modifier

/** ¿Hay un 1d20 al que aplicar ventaja o desventaja? */
export const hasSingleD20 = (text: string) => read(text).terms.some((t) => t.sides === 20 && t.count === 1 && !t.keep)
