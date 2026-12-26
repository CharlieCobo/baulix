import chosenFinger from './chosen-finger'
import characterSheets from './character-sheets'
import dice from './dice'
import scorekeeper from './scorekeeper'

/**
 * Herramientas para jugar (no son juegos): selector, dados, hojas de personaje…
 * Mismo contrato y mismas reglas que los juegos: cada una es un módulo aislado
 * en src/tools/<id>/ que solo puede importar de @core.
 */
export const tools = [chosenFinger, dice, characterSheets, scorekeeper] as const

export type Tool = (typeof tools)[number]
export type ToolId = Tool['id']

export const findTool = (id: string | undefined): Tool | undefined => tools.find((t) => t.id === id)
