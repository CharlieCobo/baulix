/**
 * Lógica pura de Batalla Orbital (hundir la flota con naves espaciales).
 * Cada jugador esconde su flota en un sector de 10 × 10 y dispara por turnos
 * al sector rival. Si impactas, repites; gana quien destruya toda la flota enemiga.
 * Incluye la CPU (caza y remate; en Difícil, mapa de probabilidades).
 */

export type Player = 1 | 2
export type Level = 'easy' | 'normal' | 'hard'
export type Orientation = 'h' | 'v'
export type Rng = () => number
/** Lo que se sabe de cada casilla del sector: 0 sin disparar, 1 vacío, 2 impacto */
export type Shot = 0 | 1 | 2
export type ShotResult = 'miss' | 'hit' | 'sunk'

export const SIZE = 10
export const CELLS = SIZE * SIZE

export const idx = (row: number, col: number) => row * SIZE + col
export const rowOf = (i: number) => Math.floor(i / SIZE)
export const colOf = (i: number) => i % SIZE
export const other = (p: Player): Player => (p === 1 ? 2 : 1)

/** La flota, de mayor a menor. El id es también la clave de traducción. */
export const FLEET = [
  { id: 'mothership', size: 5 },
  { id: 'cruiser', size: 4 },
  { id: 'destroyer', size: 3 },
  { id: 'frigate', size: 3 },
  { id: 'fighter', size: 2 },
] as const

export type ShipId = (typeof FLEET)[number]['id']

export interface Ship {
  id: ShipId
  /** Casillas de proa a popa */
  cells: number[]
  orientation: Orientation
}

/** El sector de un jugador: su flota y los disparos que ha recibido. */
export interface Sector {
  ships: Ship[]
  shots: Shot[]
}

export interface BattleState {
  sectors: Record<Player, Sector>
  /** Quien dispara ahora */
  turn: Player
  winner: Player | null
  /** Último disparo recibido por cada sector (para resaltarlo) */
  lastShot: Record<Player, number | null>
  lastResult: { by: Player; result: ShotResult; ship: ShipId | null } | null
  /** Disparos y aciertos de cada jugador */
  stats: Record<Player, { shots: number; hits: number }>
}

// ─── Colocación ──────────────────────────────────────────────────────────────

/** Casillas que ocuparía una nave, o null si se sale del sector. */
export function shipCells(origin: number, size: number, orientation: Orientation): number[] | null {
  const r = rowOf(origin)
  const c = colOf(origin)
  if (origin < 0 || origin >= CELLS) return null
  if (orientation === 'h' ? c + size > SIZE : r + size > SIZE) return null
  return Array.from({ length: size }, (_, k) => (orientation === 'h' ? idx(r, c + k) : idx(r + k, c)))
}

/** Casillas ocupadas por la flota. */
export const occupied = (ships: readonly Ship[]) => new Set(ships.flatMap((s) => s.cells))

/**
 * Coloca una nave tocando una casilla. Si no cabe desde ahí, la desplaza hacia
 * dentro del sector. Devuelve null si choca con otra nave.
 */
export function placeShip(ships: readonly Ship[], id: ShipId, tapped: number, orientation: Orientation): Ship[] | null {
  const size = FLEET.find((f) => f.id === id)!.size
  let r = rowOf(tapped)
  let c = colOf(tapped)
  if (orientation === 'h') c = Math.min(c, SIZE - size)
  else r = Math.min(r, SIZE - size)
  const cells = shipCells(idx(r, c), size, orientation)
  if (!cells) return null
  const taken = occupied(ships.filter((s) => s.id !== id))
  if (cells.some((i) => taken.has(i))) return null
  return [...ships.filter((s) => s.id !== id), { id, cells, orientation }]
}

/** Siguiente nave por colocar, o null si la flota está completa. */
export const nextToPlace = (ships: readonly Ship[]): ShipId | null => FLEET.find((f) => !ships.some((s) => s.id === f.id))?.id ?? null

/** Flota completa colocada al azar (sin naves pegadas, si se puede). */
export function randomFleet(rng: Rng = Math.random): Ship[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const ships: Ship[] = []
    const blocked = new Set<number>()
    // Las 50 primeras veces exige un hueco alrededor de cada nave; luego basta con no solaparse
    const spaced = attempt < 50
    let ok = true
    for (const f of FLEET) {
      let placed = false
      for (let tries = 0; tries < 300 && !placed; tries++) {
        const orientation: Orientation = rng() < 0.5 ? 'h' : 'v'
        const cells = shipCells(Math.floor(rng() * CELLS), f.size, orientation)
        if (!cells || cells.some((i) => blocked.has(i))) continue
        ships.push({ id: f.id, cells, orientation })
        for (const i of cells) for (const n of spaced ? [i, ...neighbors8(i)] : [i]) blocked.add(n)
        placed = true
      }
      if (!placed) {
        ok = false
        break
      }
    }
    if (ok) return ships
  }
  throw new Error('No se pudo colocar la flota')
}

const neighbors4 = (i: number): number[] => {
  const r = rowOf(i)
  const c = colOf(i)
  const out: number[] = []
  if (r > 0) out.push(i - SIZE)
  if (r < SIZE - 1) out.push(i + SIZE)
  if (c > 0) out.push(i - 1)
  if (c < SIZE - 1) out.push(i + 1)
  return out
}

function neighbors8(i: number): number[] {
  const r = rowOf(i)
  const c = colOf(i)
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr
      const cc = c + dc
      if ((dr || dc) && rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) out.push(idx(rr, cc))
    }
  return out
}

// ─── Batalla ─────────────────────────────────────────────────────────────────

export const emptyShots = (): Shot[] => Array<Shot>(CELLS).fill(0)

export function createBattle(fleets: Record<Player, Ship[]>, starter: Player = 1): BattleState {
  return {
    sectors: { 1: { ships: fleets[1], shots: emptyShots() }, 2: { ships: fleets[2], shots: emptyShots() } },
    turn: starter,
    winner: null,
    lastShot: { 1: null, 2: null },
    lastResult: null,
    stats: { 1: { shots: 0, hits: 0 }, 2: { shots: 0, hits: 0 } },
  }
}

export const isSunk = (ship: Ship, shots: readonly Shot[]) => ship.cells.every((i) => shots[i] === 2)
export const sunkShips = (sector: Sector) => sector.ships.filter((s) => isSunk(s, sector.shots))
export const fleetDestroyed = (sector: Sector) => sector.ships.every((s) => isSunk(s, sector.shots))

/** El jugador en turno dispara a la casilla `i` del sector rival. Null si no se puede. */
export function fire(s: BattleState, i: number): BattleState | null {
  if (s.winner !== null || i < 0 || i >= CELLS) return null
  const target = other(s.turn)
  const sector = s.sectors[target]
  if (sector.shots[i] !== 0) return null

  const ship = sector.ships.find((sh) => sh.cells.includes(i)) ?? null
  const shots = [...sector.shots]
  shots[i] = ship ? 2 : 1
  const nextSector = { ...sector, shots }
  const result: ShotResult = !ship ? 'miss' : isSunk(ship, shots) ? 'sunk' : 'hit'
  const won = result === 'sunk' && fleetDestroyed(nextSector)
  const stats = { ...s.stats, [s.turn]: { shots: s.stats[s.turn].shots + 1, hits: s.stats[s.turn].hits + (ship ? 1 : 0) } }

  return {
    sectors: { ...s.sectors, [target]: nextSector },
    // Impactar da otro disparo; fallar pasa el turno
    turn: ship ? s.turn : target,
    winner: won ? s.turn : null,
    lastShot: { ...s.lastShot, [target]: i },
    lastResult: { by: s.turn, result, ship: ship?.id ?? null },
    stats,
  }
}

// ─── CPU ─────────────────────────────────────────────────────────────────────

/** Lo que la CPU sabe del sector rival: sus disparos y las naves ya destruidas. */
function knowledge(sector: Sector) {
  const sunk = sunkShips(sector)
  const sunkCells = new Set(sunk.flatMap((s) => s.cells))
  const open = sector.shots.flatMap((v, i) => (v === 2 && !sunkCells.has(i) ? [i] : []))
  const remaining = FLEET.filter((f) => !sunk.some((s) => s.id === f.id)).map((f) => f.size)
  const unknown = sector.shots.flatMap((v, i) => (v === 0 ? [i] : []))
  return { sunkCells, open, remaining, unknown }
}

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)]!

/** Casillas candidatas para rematar impactos abiertos (siguiendo la línea si hay dos alineados). */
function targetCandidates(shots: readonly Shot[], open: readonly number[]): number[] {
  const openSet = new Set(open)
  const inLine: number[] = []
  for (const h of open) {
    for (const [dr, dc] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const r = rowOf(h)
      const c = colOf(h)
      // Solo desde el extremo de una línea de impactos abiertos
      if (r - dr >= 0 && c - dc >= 0 && openSet.has(idx(r - dr, c - dc))) continue
      let len = 1
      while (r + dr * len < SIZE && c + dc * len < SIZE && openSet.has(idx(r + dr * len, c + dc * len))) len++
      if (len < 2) continue
      const before = [r - dr, c - dc] as const
      const after = [r + dr * len, c + dc * len] as const
      for (const [rr, cc] of [before, after]) if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE && shots[idx(rr, cc)] === 0) inLine.push(idx(rr, cc))
    }
  }
  if (inLine.length > 0) return inLine
  return [...new Set(open.flatMap(neighbors4))].filter((i) => shots[i] === 0)
}

/** Mapa de probabilidad: cuántas posiciones posibles de las naves restantes cubren cada casilla. */
export function heatMap(sector: Sector): number[] {
  const { sunkCells, open, remaining } = knowledge(sector)
  const heat = Array<number>(CELLS).fill(0)
  const shots = sector.shots
  for (const size of remaining) {
    for (const orientation of ['h', 'v'] as const) {
      for (let origin = 0; origin < CELLS; origin++) {
        const cells = shipCells(origin, size, orientation)
        if (!cells || cells.some((i) => shots[i] === 1 || sunkCells.has(i))) continue
        const covered = cells.filter((i) => shots[i] === 2).length
        // Con impactos abiertos solo cuentan las posiciones que los explican
        if (open.length > 0 && covered === 0) continue
        const weight = open.length > 0 ? 1 + covered * 30 : 1
        for (const i of cells) if (shots[i] === 0) heat[i] = heat[i]! + weight
      }
    }
  }
  return heat
}

/** Casilla a la que dispara la CPU contra `sector`, o -1 si no quedan. */
export function cpuShot(sector: Sector, level: Level, rng: Rng = Math.random): number {
  const { open, unknown } = knowledge(sector)
  if (unknown.length === 0) return -1

  if (level === 'easy') {
    // Remata a veces; si no, dispara a ciegas
    const targets = open.length > 0 ? targetCandidates(sector.shots, open) : []
    if (targets.length > 0 && rng() < 0.5) return pick(targets, rng)
    return pick(unknown, rng)
  }

  if (level === 'normal') {
    const targets = open.length > 0 ? targetCandidates(sector.shots, open) : []
    if (targets.length > 0) return pick(targets, rng)
    // Caza en damero: la nave más pequeña mide 2, así que basta con la mitad de casillas
    const parity = unknown.filter((i) => (rowOf(i) + colOf(i)) % 2 === 0)
    return pick(parity.length > 0 ? parity : unknown, rng)
  }

  const heat = heatMap(sector)
  let best = -1
  let bestCells: number[] = []
  for (const i of unknown) {
    if (heat[i]! > best) {
      best = heat[i]!
      bestCells = [i]
    } else if (heat[i] === best) bestCells.push(i)
  }
  return pick(best > 0 ? bestCells : unknown, rng)
}
