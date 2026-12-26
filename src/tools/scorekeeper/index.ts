import { lazy } from 'react'
import { defineTool } from '@core/game'
import { ScorekeeperIcon } from './Icon'
import { locales } from './locales'
import { TOOL_ID } from './meta'

export default defineTool({
  id: TOOL_ID,
  accent: '#f7b538',
  Icon: ScorekeeperIcon,
  Component: lazy(() => import('./Scorekeeper')),
  locales,
})
