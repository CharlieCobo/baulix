import { describe, expect, it } from 'vitest'
import es from './locales/es.json'
import {
  SKILLS,
  abilityModifier,
  addField,
  addSection,
  bonusOf,
  createField,
  createSheet,
  derivedValue,
  exportSheet,
  formatBonus,
  importSheet,
  levelOf,
  moveField,
  moveSection,
  nextProficiency,
  proficiencyBonus,
  removeField,
  removeSection,
  updateField,
  type Field,
  type Sheet,
} from './logic'

/** Traductor de prueba con los textos en español (resuelve claves con puntos y {{n}}). */
const t = (key: string, opts?: Record<string, unknown>) => {
  const value = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], es)
  return typeof value === 'string' ? value.replace('{{n}}', String(opts?.n ?? '')) : key
}

const find = (sheet: Sheet, pred: (f: Field) => boolean) => {
  for (const s of sheet.sections) for (const f of s.fields) if (pred(f)) return { section: s, field: f }
  throw new Error('campo no encontrado')
}
const setAbility = (sheet: Sheet, ability: string, value: number) => {
  const { section, field } = find(sheet, (f) => f.kind === 'ability' && f.ability === ability)
  return updateField(sheet, section.id, field.id, { value } as Partial<Field>)
}
const setLevel = (sheet: Sheet, value: number) => {
  const { section, field } = find(sheet, (f) => f.kind === 'number' && f.role === 'level')
  return updateField(sheet, section.id, field.id, { value } as Partial<Field>)
}

describe('cálculos de 5.ª edición', () => {
  it('modificador de característica', () => {
    expect(abilityModifier(10)).toBe(0)
    expect(abilityModifier(11)).toBe(0)
    expect(abilityModifier(8)).toBe(-1)
    expect(abilityModifier(1)).toBe(-5)
    expect(abilityModifier(18)).toBe(4)
    expect(abilityModifier(30)).toBe(10)
  })
  it('bonificador de competencia por nivel', () => {
    expect([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(proficiencyBonus)).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6])
    expect(proficiencyBonus(0)).toBe(2)
    expect(proficiencyBonus(99)).toBe(6)
  })
  it('formato con signo', () => {
    expect(formatBonus(3)).toBe('+3')
    expect(formatBonus(0)).toBe('+0')
    expect(formatBonus(-2)).toBe('−2')
  })
  it('la competencia rota entre nada, competente y pericia', () => {
    expect(nextProficiency(0)).toBe(1)
    expect(nextProficiency(1)).toBe(2)
    expect(nextProficiency(2)).toBe(0)
  })
})

describe('plantilla 5e', () => {
  it('trae 6 características, 6 salvaciones y 18 habilidades', () => {
    const sheet = createSheet('5e', 'Aria', t)
    const fields = sheet.sections.flatMap((s) => s.fields)
    expect(fields.filter((f) => f.kind === 'ability')).toHaveLength(6)
    expect(fields.filter((f) => f.kind === 'save')).toHaveLength(6)
    expect(fields.filter((f) => f.kind === 'skill')).toHaveLength(SKILLS.length)
    expect(SKILLS).toHaveLength(18)
    expect(fields.filter((f) => f.kind === 'bar' && f.color === 'violet')).toHaveLength(9) // espacios 1–9
    expect(sheet.sections[0]?.title).toBe('Personaje')
    expect(fields.every((f) => !f.label.startsWith('t5e.'))).toBe(true) // todo traducido
  })

  it('calcula habilidades, iniciativa, competencia y percepción pasiva', () => {
    let sheet = createSheet('5e', 'Aria', t)
    sheet = setAbility(sheet, 'dex', 16) // +3
    sheet = setAbility(sheet, 'wis', 14) // +2
    sheet = setLevel(sheet, 5) // competencia +3
    expect(levelOf(sheet)).toBe(5)
    expect(derivedValue(sheet, 'pb')).toBe(3)
    expect(derivedValue(sheet, 'initiative')).toBe(3)
    expect(bonusOf(sheet, 'dex', 0)).toBe(3)
    expect(bonusOf(sheet, 'dex', 1)).toBe(6)
    expect(bonusOf(sheet, 'dex', 2)).toBe(9)
    expect(derivedValue(sheet, 'passivePerception')).toBe(12)
    const { section, field } = find(sheet, (f) => f.kind === 'skill' && f.key === 'perception')
    sheet = updateField(sheet, section.id, field.id, { proficiency: 1 } as Partial<Field>)
    expect(derivedValue(sheet, 'passivePerception')).toBe(15)
  })

  it('las características se quedan entre 1 y 30', () => {
    let sheet = createSheet('5e', 'Aria', t)
    sheet = setAbility(sheet, 'str', 99)
    expect(find(sheet, (f) => f.kind === 'ability' && f.ability === 'str').field).toMatchObject({ value: 30 })
    sheet = setAbility(sheet, 'str', -4)
    expect(find(sheet, (f) => f.kind === 'ability' && f.ability === 'str').field).toMatchObject({ value: 1 })
  })
})

describe('edición', () => {
  it('las barras se quedan entre 0 y el máximo', () => {
    let sheet = createSheet('blank', 'Libre', t)
    const { section, field } = find(sheet, (f) => f.kind === 'bar')
    sheet = updateField(sheet, section.id, field.id, { value: 50 } as Partial<Field>)
    expect(find(sheet, (f) => f.id === field.id).field).toMatchObject({ value: 10, max: 10 })
    sheet = updateField(sheet, section.id, field.id, { max: 4 } as Partial<Field>)
    expect(find(sheet, (f) => f.id === field.id).field).toMatchObject({ value: 4, max: 4 })
    sheet = updateField(sheet, section.id, field.id, { value: -3 } as Partial<Field>)
    expect(find(sheet, (f) => f.id === field.id).field).toMatchObject({ value: 0 })
  })

  it('añade, mueve y quita campos y secciones', () => {
    let sheet = createSheet('blank', 'Libre', t)
    sheet = addSection(sheet, 'Magia')
    const magic = sheet.sections[1]!
    sheet = addField(sheet, magic.id, createField('number', 'Maná'))
    sheet = addField(sheet, magic.id, createField('check', 'Concentrado'))
    expect(sheet.sections[1]?.fields.map((f) => f.label)).toEqual(['Maná', 'Concentrado'])
    sheet = moveField(sheet, magic.id, sheet.sections[1]!.fields[1]!.id, -1)
    expect(sheet.sections[1]?.fields.map((f) => f.label)).toEqual(['Concentrado', 'Maná'])
    sheet = moveField(sheet, magic.id, sheet.sections[1]!.fields[0]!.id, -1) // ya está arriba: no cambia
    expect(sheet.sections[1]?.fields.map((f) => f.label)).toEqual(['Concentrado', 'Maná'])
    sheet = removeField(sheet, magic.id, sheet.sections[1]!.fields[0]!.id)
    expect(sheet.sections[1]?.fields.map((f) => f.label)).toEqual(['Maná'])
    sheet = moveSection(sheet, magic.id, -1)
    expect(sheet.sections.map((s) => s.title)).toEqual(['Magia', 'General'])
    sheet = removeSection(sheet, magic.id)
    expect(sheet.sections.map((s) => s.title)).toEqual(['General'])
  })

  it('no modifica la hoja original', () => {
    const sheet = createSheet('blank', 'Libre', t)
    const copy = JSON.stringify(sheet)
    addSection(sheet, 'Otra')
    expect(JSON.stringify(sheet)).toBe(copy)
  })
})

describe('exportar e importar', () => {
  it('ida y vuelta con ids nuevos', () => {
    const sheet = createSheet('5e', 'Aria', t)
    const back = importSheet(exportSheet(sheet))
    expect(back).not.toBeNull()
    expect(back!.name).toBe('Aria')
    expect(back!.template).toBe('5e')
    expect(back!.id).not.toBe(sheet.id)
    expect(back!.sections.map((s) => s.title)).toEqual(sheet.sections.map((s) => s.title))
    expect(back!.sections[0]!.fields[0]!.id).not.toBe(sheet.sections[0]!.fields[0]!.id)
  })
  it('rechaza archivos que no son hojas', () => {
    expect(importSheet('no es json')).toBeNull()
    expect(importSheet('{"name": 3}')).toBeNull()
    expect(importSheet('{"name": "x", "sections": [{"title": "a", "fields": [{"kind": "rayo", "label": "x"}]}]}')).toBeNull()
  })
})
