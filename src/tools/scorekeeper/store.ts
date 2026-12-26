import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Game } from './logic'

interface ScorekeeperState {
  games: Game[]
  add: (game: Game) => void
  replace: (game: Game) => void
  remove: (id: string) => void
}

/** Partidas guardadas en el navegador (las más recientes primero). */
export const useScorekeeperStore = create<ScorekeeperState>()(
  persist(
    (set) => ({
      games: [],
      add: (game) => set((s) => ({ games: [game, ...s.games] })),
      replace: (game) => set((s) => ({ games: s.games.map((g) => (g.id === game.id ? game : g)) })),
      remove: (id) => set((s) => ({ games: s.games.filter((g) => g.id !== id) })),
    }),
    { name: 'baulix:scorekeeper', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
)
