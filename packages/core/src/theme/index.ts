/**
 * Temas de Baulix como datos: la web los aplica con variables CSS (global.css)
 * y la app móvil con un contexto de tema. Si cambias un color aquí, cámbialo
 * también en apps/web/src/core/styles/global.css.
 */

export type FontId = 'space-grotesk' | 'vt323' | 'fredoka' | 'chakra-petch'

export interface Palette {
  scheme: 'dark' | 'light'
  bg: string
  panel: string
  cell: string
  cellActive: string
  cellWin: string
  /** Colores de los jugadores */
  x: string
  o: string
  text: string
  muted: string
  radius: { sm: number; md: number; lg: number }
  font: FontId
}

const base = { radius: { sm: 9, md: 12, lg: 16 }, font: 'space-grotesk' } as const

export const PALETTES = {
  arcade: {
    ...base,
    scheme: 'dark',
    bg: '#0f1020',
    panel: '#1a1b33',
    cell: '#23244a',
    cellActive: '#2c2e5c',
    cellWin: '#34366e',
    x: '#ff5d8f',
    o: '#4cc9f0',
    text: '#eef0ff',
    muted: '#8b8fb8',
  },
  retro: {
    scheme: 'dark',
    bg: '#000000',
    panel: '#141414',
    cell: '#222222',
    cellActive: '#2e2e2e',
    cellWin: '#3a3a3a',
    x: '#ff55ff',
    o: '#55ffff',
    text: '#ffffff',
    muted: '#aaaaaa',
    radius: { sm: 0, md: 0, lg: 0 },
    font: 'vt323',
  },
  light: {
    ...base,
    scheme: 'light',
    bg: '#f3f4fa',
    panel: '#ffffff',
    cell: '#e6e8f4',
    cellActive: '#d9dcef',
    cellWin: '#cbd0ea',
    x: '#e23d73',
    o: '#1597c9',
    text: '#191a33',
    muted: '#6a6e93',
  },
  kawaii: {
    scheme: 'light',
    bg: '#fff0f6',
    panel: '#ffffff',
    cell: '#ffe0ee',
    cellActive: '#ffd0e4',
    cellWin: '#ffc0da',
    x: '#ff5fa2',
    o: '#7b8cff',
    text: '#6a2f55',
    muted: '#b07b9b',
    radius: { sm: 14, md: 18, lg: 26 },
    font: 'fredoka',
  },
  neon: {
    scheme: 'dark',
    bg: '#0a0614',
    panel: '#160d26',
    cell: '#241540',
    cellActive: '#301c55',
    cellWin: '#3d2468',
    x: '#ff2a6d',
    o: '#05d9e8',
    text: '#f5f3ff',
    muted: '#9a8fc0',
    radius: { sm: 3, md: 4, lg: 6 },
    font: 'chakra-petch',
  },
  forest: {
    ...base,
    scheme: 'dark',
    bg: '#0e1913',
    panel: '#15251c',
    cell: '#1e3427',
    cellActive: '#264232',
    cellWin: '#2f503d',
    x: '#ff8a5b',
    o: '#79e0a6',
    text: '#ecf6ef',
    muted: '#8eab9b',
  },
} as const satisfies Record<string, Palette>

export type ThemeId = keyof typeof PALETTES

/** Lista para el selector (orden de aparición). */
export const THEMES = (Object.keys(PALETTES) as ThemeId[]).map((id) => ({
  id,
  scheme: PALETTES[id].scheme,
  bg: PALETTES[id].bg,
  panel: PALETTES[id].panel,
  x: PALETTES[id].x,
  o: PALETTES[id].o,
}))

export const DEFAULT_THEME: ThemeId = 'arcade'
export const THEME_STORAGE_KEY = 'arcade:theme'

/** Ids antiguos que se renombraron. */
export const LEGACY_THEMES: Record<string, ThemeId> = { cyberpunk: 'neon' }

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.hasOwn(PALETTES, value)
}
