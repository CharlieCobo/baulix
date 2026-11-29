/**
 * Lógica pura del selector de dedos: colores, mínimo de dedos y sorteo.
 * Sin React. La aleatoriedad (`rng`) se inyecta para testear.
 */

export type Mode = 'one' | 'many' | 'teams'
export type Rng = () => number

/** Colores de los dedos: la paleta de la app, bien distintos entre sí. */
export const FINGER_COLORS = [
  '#ff5d8f',
  '#4cc9f0',
  '#b8e04a',
  '#a35cf0',
  '#f7b538',
  '#ff8a5b',
  '#5ee6b8',
  '#3b6ff0',
  '#f0505a',
  '#e7e9ff',
] as const

/** Colores de los equipos (el 1 rosa, el 2 cian…). */
export const TEAM_COLORS = ['#ff5d8f', '#4cc9f0', '#b8e04a', '#f7b538'] as const

export const MIN_COUNT = 2
export const MAX_COUNT = 4

export type Result = { kind: 'winners'; winners: number[] } | { kind: 'teams'; teams: Record<number, number> }

/** Un color que nadie tenga; si ya están todos, uno al azar. */
export function pickColor(used: readonly string[], rng: Rng = Math.random): string {
  const free = FINGER_COLORS.filter((c) => !used.includes(c))
  const pool = free.length ? free : FINGER_COLORS
  return pool[Math.floor(rng() * pool.length)] ?? FINGER_COLORS[0]
}

/** Fisher-Yates sobre una copia. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export const clampCount = (n: number) => Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.round(n)))

/**
 * Dedos necesarios para sortear:
 * - uno: al menos 2
 * - varios: más dedos que elegidos (si no, no hay sorteo)
 * - equipos: al menos un dedo por equipo
 */
export function minFingers(mode: Mode, count: number): number {
  const n = clampCount(count)
  if (mode === 'many') return n + 1
  if (mode === 'teams') return n
  return 2
}

/** Sortea entre los ids de los dedos. */
export function decide(ids: readonly number[], mode: Mode, count: number, rng: Rng = Math.random): Result {
  const order = shuffle(ids, rng)
  if (mode === 'teams') {
    const n = clampCount(count)
    const teams: Record<number, number> = {}
    order.forEach((id, i) => (teams[id] = i % n))
    return { kind: 'teams', teams }
  }
  const winners = mode === 'many' ? Math.min(clampCount(count), Math.max(1, ids.length - 1)) : 1
  return { kind: 'winners', winners: order.slice(0, winners) }
}
