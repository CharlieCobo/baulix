import type { Player } from './logic'

/** Sector espacial: fondo casi negro con rejilla azulada. */
export const SPACE = '#0a0e27'
export const GRID = 'rgb(140 160 255 / 0.16)'
export const SHIP = '#8fa3ff'
export const HIT = '#ff7a3d'
export const MISS = '#6c74a8'
/** Color de cada jugador en 2 jugadores */
export const PLAYER_COLORS: Record<Player, string> = { 1: '#4cc9f0', 2: '#ff5d8f' }
