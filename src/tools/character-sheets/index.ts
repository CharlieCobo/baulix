import { lazy } from 'react'
import { defineTool } from '@core/game'
import { CharacterSheetsIcon } from './Icon'
import { locales } from './locales'
import { TOOL_ID } from './meta'

export default defineTool({
  id: TOOL_ID,
  accent: '#a35cf0',
  Icon: CharacterSheetsIcon,
  Component: lazy(() => import('./CharacterSheets')),
  locales,
})
