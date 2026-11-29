/**
 * Motor de dados compartido (herramienta Dados y tiradas desde las hojas).
 *
 * Fórmulas admitidas (sin distinguir mayúsculas ni espacios):
 *   d20 · 2d6+3 · 1d8+1d6-1 · 4d6kh3 (quedarse con los 3 más altos) · 2d20kl1 (el más bajo)
 *   d% equivale a d100. Hasta 100 dados por término y 1000 caras.
 */

export type Rng = () => number

export interface DiceTerm {
  count: number
  sides: number
  /** +1 suma, −1 resta */
  sign: 1 | -1
  keep?: { mode: 'high' | 'low'; n: number }
}

export interface Formula {
  terms: DiceTerm[]
  modifier: number
}

export interface TermResult {
  term: DiceTerm
  rolls: number[]
  /** Qué tiradas cuentan (las descartadas por kh/kl quedan en false) */
  kept: boolean[]
  subtotal: number
}

export interface RollResult {
  formula: Formula
  terms: TermResult[]
  total: number
  /** Un único d20 que cuenta y sacó 20 o 1 */
  critical: 'success' | 'failure' | null
}

export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100] as const
export const MAX_COUNT = 100
export const MAX_SIDES = 1000

const TOKEN = /([+-])?(?:(\d*)d(\d+|%)(?:k([hl])(\d+))?|(\d+))/gy

/** Lee una fórmula. Devuelve null si no es válida. */
export function parseFormula(input: string): Formula | null {
  // "2d6 3" no es "2d63": un espacio entre dos números o letras invalida la fórmula
  if (/[0-9a-z%]\s+[0-9a-z%]/i.test(input.trim())) return null
  const src = input.toLowerCase().replace(/\s+/g, '')
  if (!src) return null
  const terms: DiceTerm[] = []
  let modifier = 0
  TOKEN.lastIndex = 0
  let pos = 0
  while (pos < src.length) {
    TOKEN.lastIndex = pos
    const m = TOKEN.exec(src)
    if (!m || m.index !== pos || m[0] === '') return null
    // Tras el primer término hace falta signo
    if (pos > 0 && !m[1]) return null
    const sign: 1 | -1 = m[1] === '-' ? -1 : 1
    if (m[3] !== undefined) {
      const count = m[2] ? Number(m[2]) : 1
      const sides = m[3] === '%' ? 100 : Number(m[3])
      if (count < 1 || count > MAX_COUNT || sides < 2 || sides > MAX_SIDES) return null
      const term: DiceTerm = { count, sides, sign }
      if (m[4]) {
        const n = Number(m[5])
        if (n < 1 || n > count) return null
        term.keep = { mode: m[4] === 'h' ? 'high' : 'low', n }
      }
      terms.push(term)
    } else {
      modifier += sign * Number(m[6])
    }
    pos = TOKEN.lastIndex
  }
  return terms.length ? { terms, modifier } : null
}

const termToString = (t: DiceTerm) => `${t.count}d${t.sides}${t.keep ? `k${t.keep.mode === 'high' ? 'h' : 'l'}${t.keep.n}` : ''}`

/** Fórmula en texto, normalizada: "2d6 + 1d8 − 1". */
export function formatFormula(f: Formula): string {
  let out = ''
  f.terms.forEach((t, i) => {
    out += i === 0 ? (t.sign < 0 ? '−' : '') : t.sign < 0 ? ' − ' : ' + '
    out += termToString(t)
  })
  if (f.modifier) out += f.modifier > 0 ? ` + ${f.modifier}` : ` − ${Math.abs(f.modifier)}`
  return out
}

/** Fórmula compacta para guardar o volver a escribir: "2d6+1d8-1". */
export const compactFormula = (f: Formula) => formatFormula(f).replace(/\s/g, '').replace(/−/g, '-')

export const rollDie = (sides: number, rng: Rng = Math.random) => Math.floor(rng() * sides) + 1

export function roll(formula: Formula, rng: Rng = Math.random): RollResult {
  const terms = formula.terms.map((term): TermResult => {
    const rolls = Array.from({ length: term.count }, () => rollDie(term.sides, rng))
    let kept = rolls.map(() => true)
    if (term.keep) {
      const order = rolls.map((v, i) => ({ v, i })).sort((a, b) => (term.keep!.mode === 'high' ? b.v - a.v : a.v - b.v))
      const keep = new Set(order.slice(0, term.keep.n).map((o) => o.i))
      kept = rolls.map((_, i) => keep.has(i))
    }
    const sum = rolls.reduce((acc, v, i) => acc + (kept[i] ? v : 0), 0)
    return { term, rolls, kept, subtotal: term.sign * sum }
  })
  const total = terms.reduce((acc, t) => acc + t.subtotal, 0) + formula.modifier

  // Crítico: solo si la tirada es "un d20" (con o sin ventaja/desventaja)
  let critical: RollResult['critical'] = null
  const d20 = terms.filter((t) => t.term.sides === 20)
  if (terms.length === 1 && d20.length === 1) {
    const counted = d20[0]!.rolls.filter((_, i) => d20[0]!.kept[i])
    if (counted.length === 1) critical = counted[0] === 20 ? 'success' : counted[0] === 1 ? 'failure' : null
  }
  return { formula, terms, total, critical }
}

export type Advantage = 'normal' | 'advantage' | 'disadvantage'

/** Aplica ventaja o desventaja a los términos de 1d20 (pasan a 2d20kh1 / 2d20kl1). */
export function withAdvantage(f: Formula, mode: Advantage): Formula {
  if (mode === 'normal') return f
  return {
    ...f,
    terms: f.terms.map((t) =>
      t.sides === 20 && t.count === 1 && !t.keep ? { ...t, count: 2, keep: { mode: mode === 'advantage' ? 'high' : 'low', n: 1 } } : t,
    ),
  }
}

/** Atajo: tirar 1d20 + bonificador (lo que usan las hojas). */
export const d20Check = (bonus: number, mode: Advantage = 'normal', rng: Rng = Math.random) =>
  roll(withAdvantage({ terms: [{ count: 1, sides: 20, sign: 1 }], modifier: bonus }, mode), rng)
