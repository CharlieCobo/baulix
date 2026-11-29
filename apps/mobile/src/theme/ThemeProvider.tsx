import { DEFAULT_THEME, LEGACY_THEMES, PALETTES, THEME_STORAGE_KEY, isThemeId, type Palette, type ThemeId } from '@baulix/core/theme'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { readStored, writeStored } from '@/lib/storage'

interface ThemeValue {
  id: ThemeId
  palette: Palette
  setTheme: (id: ThemeId) => void
}

const ThemeContext = createContext<ThemeValue>({ id: DEFAULT_THEME, palette: PALETTES[DEFAULT_THEME], setTheme: () => {} })

/** Mismos temas que la web (paletas de @baulix/core), guardados en el dispositivo. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<ThemeId>(DEFAULT_THEME)

  useEffect(() => {
    void readStored<string>(THEME_STORAGE_KEY, DEFAULT_THEME).then((raw) => {
      const value = LEGACY_THEMES[raw] ?? raw
      if (isThemeId(value)) setId(value)
    })
  }, [])

  const setTheme = (next: ThemeId) => {
    setId(next)
    writeStored(THEME_STORAGE_KEY, next)
  }

  return <ThemeContext.Provider value={{ id, palette: PALETTES[id], setTheme }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
