import type { Language } from '@core/i18n/languages'
import { games, type Game } from '@games'
import { tools, type Tool } from '@tools'
import { commonLocales as common } from '@baulix/core/i18n'


/** Un namespace por juego y por herramienta, con su mismo id. Se generan a partir de los registros. */
type GameNamespaces = { [G in Game as G['id']]: G['locales']['es'] }
type ToolNamespaces = { [T in Tool as T['id']]: T['locales']['es'] }
type Namespaces = { common: (typeof common)['es'] } & GameNamespaces & ToolNamespaces

function buildLanguage(lng: Language): Namespaces {
  return {
    common: common[lng],
    ...Object.fromEntries([...games, ...tools].map((m) => [m.id, m.locales[lng]])),
  } as Namespaces
}

export const resources = {
  es: buildLanguage('es'),
  en: buildLanguage('en'),
  pt: buildLanguage('pt'),
}

export const defaultNS = 'common'
