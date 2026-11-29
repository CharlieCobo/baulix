import { lazy } from 'react'
import { defineTool } from '@core/game'
import { DiceIcon } from './Icon'
import { locales } from './locales'
import { TOOL_ID } from './meta'

export default defineTool({
  id: TOOL_ID,
  accent: '#ff5d8f',
  Icon: DiceIcon,
  Component: lazy(() => import('./Dice')),
  locales,
})
