import { lazy } from 'react'
import { defineTool } from '@core/game'
import { ChosenFingerIcon } from './Icon'
import { locales } from './locales'
import { TOOL_ID } from './meta'

export default defineTool({
  id: TOOL_ID,
  accent: '#f7b538',
  Icon: ChosenFingerIcon,
  Component: lazy(() => import('./ChosenFinger')),
  locales,
})
