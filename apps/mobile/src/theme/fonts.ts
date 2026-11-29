import { ChakraPetch_400Regular, ChakraPetch_600SemiBold, ChakraPetch_700Bold } from '@expo-google-fonts/chakra-petch'
import { Fredoka_400Regular, Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka'
import { SpaceGrotesk_400Regular, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk'
import { VT323_400Regular } from '@expo-google-fonts/vt323'
import type { FontId } from '@baulix/core/theme'

/** Fuentes a cargar al arrancar (todas OFL, como en la web). */
export const FONT_ASSETS = {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  VT323_400Regular,
  Fredoka_400Regular,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
  ChakraPetch_400Regular,
  ChakraPetch_600SemiBold,
  ChakraPetch_700Bold,
}

export type Weight = 'regular' | 'semibold' | 'bold'

const FAMILIES: Record<FontId, Record<Weight, keyof typeof FONT_ASSETS>> = {
  'space-grotesk': { regular: 'SpaceGrotesk_400Regular', semibold: 'SpaceGrotesk_600SemiBold', bold: 'SpaceGrotesk_700Bold' },
  // VT323 solo tiene un grosor
  vt323: { regular: 'VT323_400Regular', semibold: 'VT323_400Regular', bold: 'VT323_400Regular' },
  fredoka: { regular: 'Fredoka_400Regular', semibold: 'Fredoka_600SemiBold', bold: 'Fredoka_700Bold' },
  'chakra-petch': { regular: 'ChakraPetch_400Regular', semibold: 'ChakraPetch_600SemiBold', bold: 'ChakraPetch_700Bold' },
}

/** En React Native el grosor va en la familia, no en fontWeight. */
export const fontFamily = (font: FontId, weight: Weight = 'regular') => FAMILIES[font][weight]

/** VT323 es más pequeña a igual tamaño: se compensa para que el tema retro se lea bien. */
export const fontScale = (font: FontId) => (font === 'vt323' ? 1.3 : 1)
