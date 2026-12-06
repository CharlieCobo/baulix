import { lazy } from 'react'
import { defineGame } from '@core/game'
import { ReversiIcon } from './Icon'
import { locales } from './locales'
import { GAME_ID } from './meta'

export default defineGame({
  id: GAME_ID,
  accent: '#1f8a5b',
  Icon: ReversiIcon,
  Component: lazy(() => import('./Reversi')),
  locales,
})
