import { lazy } from 'react'
import { defineGame } from '@core/game'
import { OrbitalBattleIcon } from './Icon'
import { locales } from './locales'
import { GAME_ID } from './meta'

export default defineGame({
  id: GAME_ID,
  accent: '#7b5cff',
  Icon: OrbitalBattleIcon,
  Component: lazy(() => import('./OrbitalBattle')),
  locales,
})
