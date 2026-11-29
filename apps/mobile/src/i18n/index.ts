import { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, commonLocales, type Language } from '@baulix/core/i18n'
import { locales as characterSheets } from '@baulix/core/tools/character-sheets'
import { locales as chosenFinger } from '@baulix/core/tools/chosen-finger'
import { locales as dice } from '@baulix/core/tools/dice'
import { getLocales } from 'expo-localization'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { readStored, writeStored } from '@/lib/storage'
import { mobileLocales } from './mobile'

export const LANGUAGE_STORAGE_KEY = 'arcade:lang'

const build = (lng: Language) => ({
  common: commonLocales[lng],
  mobile: mobileLocales[lng],
  dice: dice[lng],
  'chosen-finger': chosenFinger[lng],
  'character-sheets': characterSheets[lng],
})

export const resources = { es: build('es'), en: build('en'), pt: build('pt') }

const isSupported = (code: string | null | undefined): code is Language =>
  !!code && (SUPPORTED_LANGUAGES as readonly string[]).includes(code)

/** Idioma guardado o, si no hay, el del sistema (con los mismos textos que la web). */
export async function initI18n() {
  const stored = await readStored<string | null>(LANGUAGE_STORAGE_KEY, null)
  const system = getLocales()[0]?.languageCode
  const lng = isSupported(stored) ? stored : isSupported(system) ? system : FALLBACK_LANGUAGE
  await i18n.use(initReactI18next).init({
    resources,
    lng,
    fallbackLng: FALLBACK_LANGUAGE,
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  })
}

export function changeLanguage(lng: Language) {
  void i18n.changeLanguage(lng)
  writeStored(LANGUAGE_STORAGE_KEY, lng)
}

export default i18n
