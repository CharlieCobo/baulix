import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Sheet } from '@baulix/core/tools/character-sheets'

interface SheetsState {
  sheets: Sheet[]
  add: (sheet: Sheet) => void
  replace: (sheet: Sheet) => void
  remove: (id: string) => void
}

/** Personajes guardados en el navegador. */
export const useSheetsStore = create<SheetsState>()(
  persist(
    (set) => ({
      sheets: [],
      add: (sheet) => set((s) => ({ sheets: [sheet, ...s.sheets] })),
      replace: (sheet) => set((s) => ({ sheets: s.sheets.map((x) => (x.id === sheet.id ? sheet : x)) })),
      remove: (id) => set((s) => ({ sheets: s.sheets.filter((x) => x.id !== id) })),
    }),
    { name: 'baulix:sheets', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
)
