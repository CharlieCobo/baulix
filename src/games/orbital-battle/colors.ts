import type { Player } from './logic'

/** Sector espacial cyberpunk: negro violeta, rejilla y naves de neón. */
export const SPACE = '#07061a'
export const GRID = 'rgb(0 240 255 / 0.13)'
export const SHIP = '#00f0ff'
/** Segundo neón: aletas, quilla y motores */
export const NEON2 = '#ff2bd6'
export const HIT = '#ffd319'
export const MISS = '#4b6c9a'
/** Color de cada jugador en 2 jugadores */
export const PLAYER_COLORS: Record<Player, string> = { 1: '#4cc9f0', 2: '#ff5d8f' }
