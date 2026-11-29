import type { Href } from 'expo-router'

/** Herramientas de la app móvil. Las que aún no están portadas se muestran como "Próximamente". */
export const TOOLS = [
  { id: 'chosen-finger', accent: '#f7b538', emoji: '☝️', href: '/tools/chosen-finger' },
  { id: 'dice', accent: '#ff5d8f', emoji: '🎲', href: '/tools/dice' },
  { id: 'character-sheets', accent: '#a35cf0', emoji: '📜', href: null },
] as const satisfies readonly { id: string; accent: string; emoji: string; href: Href | null }[]

export const WEB_URL = 'https://charliecobo.github.io/baulix/'
