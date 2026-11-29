/**
 * Hojas de personaje: modelo de datos, plantillas y cálculos. Sin React.
 *
 * Una hoja es una lista de secciones con campos. La plantilla "5e" sigue el
 * SRD 5.2.1 (CC-BY-4.0) y calcula modificadores, competencia y habilidades;
 * la plantilla "blank" es libre: el usuario crea sus secciones y campos.
 */

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
export const ABILITIES: readonly Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

/** 0: sin competencia · 1: competente · 2: pericia (doble). */
export type Proficiency = 0 | 1 | 2
export type BarColor = 'x' | 'o' | 'lime' | 'gold' | 'violet'
export type Derived = 'pb' | 'initiative' | 'passivePerception'
export type TemplateId = '5e' | 'blank'

interface Base {
  id: string
  label: string
}
export type Field =
  | (Base & { kind: 'text'; value: string })
  | (Base & { kind: 'longtext'; value: string })
  | (Base & { kind: 'number'; value: number; role?: 'level' })
  | (Base & { kind: 'bar'; value: number; max: number; color: BarColor })
  | (Base & { kind: 'check'; value: boolean })
  | (Base & { kind: 'ability'; ability: Ability; value: number })
  | (Base & { kind: 'save'; ability: Ability; proficiency: Proficiency })
  | (Base & { kind: 'skill'; ability: Ability; proficiency: Proficiency; key: string })
  | (Base & { kind: 'derived'; formula: Derived })

export type FieldKind = Field['kind']
/** Tipos que se pueden añadir a mano (los demás los pone la plantilla). */
export const MANUAL_KINDS = ['text', 'longtext', 'number', 'bar', 'check'] as const
export type ManualKind = (typeof MANUAL_KINDS)[number]

export interface Section {
  id: string
  title: string
  fields: Field[]
}

export interface Sheet {
  id: string
  name: string
  template: TemplateId
  sections: Section[]
  updatedAt: number
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

// ─── Cálculos 5e ─────────────────────────────────────────────────────────────

export const abilityModifier = (score: number) => Math.floor((score - 10) / 2)
export const proficiencyBonus = (level: number) => 2 + Math.floor((Math.min(20, Math.max(1, level)) - 1) / 4)
export const formatBonus = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

const allFields = (sheet: Sheet) => sheet.sections.flatMap((s) => s.fields)

export function levelOf(sheet: Sheet): number {
  const f = allFields(sheet).find((x) => x.kind === 'number' && x.role === 'level')
  return f && f.kind === 'number' ? Math.min(20, Math.max(1, Math.floor(f.value) || 1)) : 1
}

export function scoreOf(sheet: Sheet, ability: Ability): number {
  const f = allFields(sheet).find((x) => x.kind === 'ability' && x.ability === ability)
  return f && f.kind === 'ability' ? f.value : 10
}

export const modOf = (sheet: Sheet, ability: Ability) => abilityModifier(scoreOf(sheet, ability))

/** Bonificador de una salvación o habilidad: modificador + competencia (doble con pericia). */
export function bonusOf(sheet: Sheet, ability: Ability, proficiency: Proficiency): number {
  return modOf(sheet, ability) + proficiency * proficiencyBonus(levelOf(sheet))
}

export function derivedValue(sheet: Sheet, formula: Derived): number {
  if (formula === 'pb') return proficiencyBonus(levelOf(sheet))
  if (formula === 'initiative') return modOf(sheet, 'dex')
  const perception = allFields(sheet).find((f) => f.kind === 'skill' && f.key === 'perception')
  const bonus = perception && perception.kind === 'skill' ? bonusOf(sheet, perception.ability, perception.proficiency) : modOf(sheet, 'wis')
  return 10 + bonus
}

export const nextProficiency = (p: Proficiency): Proficiency => ((p + 1) % 3) as Proficiency

// ─── Plantillas ──────────────────────────────────────────────────────────────

/** Habilidades del SRD 5.2.1 con su característica. */
export const SKILLS: readonly { key: string; ability: Ability }[] = [
  { key: 'acrobatics', ability: 'dex' },
  { key: 'animalHandling', ability: 'wis' },
  { key: 'arcana', ability: 'int' },
  { key: 'athletics', ability: 'str' },
  { key: 'deception', ability: 'cha' },
  { key: 'history', ability: 'int' },
  { key: 'insight', ability: 'wis' },
  { key: 'intimidation', ability: 'cha' },
  { key: 'investigation', ability: 'int' },
  { key: 'medicine', ability: 'wis' },
  { key: 'nature', ability: 'int' },
  { key: 'perception', ability: 'wis' },
  { key: 'performance', ability: 'cha' },
  { key: 'persuasion', ability: 'cha' },
  { key: 'religion', ability: 'int' },
  { key: 'sleightOfHand', ability: 'dex' },
  { key: 'stealth', ability: 'dex' },
  { key: 'survival', ability: 'wis' },
]

/** Traductor de textos de plantilla (el de i18n, inyectado para no depender de React). */
export type Translate = (key: string, options?: Record<string, unknown>) => string

/** Omit que respeta cada variante de la unión (el Omit normal la aplana). */
type NewField = Field extends unknown ? (Field extends infer F ? (F extends Field ? Omit<F, 'id'> : never) : never) : never
const field = (f: NewField): Field => ({ ...f, id: newId() }) as Field
const section = (title: string, fields: Field[]): Section => ({ id: newId(), title, fields })

export function createSheet(template: TemplateId, name: string, t: Translate, now = Date.now()): Sheet {
  return { id: newId(), name, template, updatedAt: now, sections: template === '5e' ? template5e(t) : templateBlank(t) }
}

function templateBlank(t: Translate): Section[] {
  return [
    section(t('blank.general'), [
      field({ kind: 'bar', label: t('blank.health'), value: 10, max: 10, color: 'lime' }),
      field({ kind: 'longtext', label: t('blank.notes'), value: '' }),
    ]),
  ]
}

function template5e(t: Translate): Section[] {
  const k = (key: string) => t(`t5e.${key}`)
  return [
    section(k('sections.character'), [
      field({ kind: 'text', label: k('fields.class'), value: '' }),
      field({ kind: 'number', label: k('fields.level'), value: 1, role: 'level' }),
      field({ kind: 'text', label: k('fields.species'), value: '' }),
      field({ kind: 'text', label: k('fields.background'), value: '' }),
      field({ kind: 'text', label: k('fields.alignment'), value: '' }),
      field({ kind: 'number', label: k('fields.xp'), value: 0 }),
    ]),
    section(
      k('sections.abilities'),
      ABILITIES.map((a) => field({ kind: 'ability', label: k(`abilities.${a}`), ability: a, value: 10 })),
    ),
    section(k('sections.combat'), [
      field({ kind: 'bar', label: k('fields.hp'), value: 10, max: 10, color: 'lime' }),
      field({ kind: 'number', label: k('fields.tempHp'), value: 0 }),
      field({ kind: 'number', label: k('fields.ac'), value: 10 }),
      field({ kind: 'derived', label: k('fields.initiative'), formula: 'initiative' }),
      field({ kind: 'text', label: k('fields.speed'), value: '9 m' }),
      field({ kind: 'derived', label: k('fields.pb'), formula: 'pb' }),
      field({ kind: 'bar', label: k('fields.hitDice'), value: 1, max: 1, color: 'gold' }),
      field({ kind: 'bar', label: k('fields.deathSuccesses'), value: 0, max: 3, color: 'o' }),
      field({ kind: 'bar', label: k('fields.deathFailures'), value: 0, max: 3, color: 'x' }),
    ]),
    section(
      k('sections.saves'),
      ABILITIES.map((a) => field({ kind: 'save', label: k(`abilities.${a}`), ability: a, proficiency: 0 })),
    ),
    section(k('sections.skills'), [
      ...SKILLS.map((s) => field({ kind: 'skill', label: k(`skills.${s.key}`), ability: s.ability, proficiency: 0, key: s.key })),
      field({ kind: 'derived', label: k('fields.passivePerception'), formula: 'passivePerception' }),
    ]),
    section(k('sections.spells'), [
      field({ kind: 'text', label: k('fields.spellAbility'), value: '' }),
      field({ kind: 'number', label: k('fields.spellDc'), value: 0 }),
      field({ kind: 'number', label: k('fields.spellAttack'), value: 0 }),
      ...Array.from({ length: 9 }, (_, i) =>
        field({ kind: 'bar', label: t('t5e.fields.slots', { n: i + 1 }), value: 0, max: 0, color: 'violet' }),
      ),
      field({ kind: 'longtext', label: k('fields.spellList'), value: '' }),
    ]),
    section(k('sections.equipment'), [
      ...['cp', 'sp', 'ep', 'gp', 'pp'].map((c) => field({ kind: 'number', label: k(`coins.${c}`), value: 0 })),
      field({ kind: 'longtext', label: k('fields.equipment'), value: '' }),
    ]),
    section(k('sections.features'), [field({ kind: 'longtext', label: k('fields.features'), value: '' })]),
    section(k('sections.notes'), [field({ kind: 'longtext', label: k('fields.notes'), value: '' })]),
  ]
}

export function createField(kind: ManualKind, label: string): Field {
  switch (kind) {
    case 'text':
    case 'longtext':
      return { id: newId(), kind, label, value: '' }
    case 'number':
      return { id: newId(), kind, label, value: 0 }
    case 'bar':
      return { id: newId(), kind, label, value: 10, max: 10, color: 'o' }
    case 'check':
      return { id: newId(), kind, label, value: false }
  }
}

// ─── Edición (inmutable) ─────────────────────────────────────────────────────

const touch = (sheet: Sheet, sections: Section[]): Sheet => ({ ...sheet, sections, updatedAt: Date.now() })

const moveItem = <T>(list: readonly T[], index: number, delta: number): T[] => {
  const to = index + delta
  if (index < 0 || to < 0 || to >= list.length) return [...list]
  const out = [...list]
  const [item] = out.splice(index, 1)
  out.splice(to, 0, item!)
  return out
}

const mapSection = (sheet: Sheet, sectionId: string, fn: (s: Section) => Section) =>
  touch(
    sheet,
    sheet.sections.map((s) => (s.id === sectionId ? fn(s) : s)),
  )

/** Cambia un campo; las barras se mantienen entre 0 y su máximo. */
export function updateField(sheet: Sheet, sectionId: string, fieldId: string, patch: Partial<Field>): Sheet {
  return mapSection(sheet, sectionId, (s) => ({
    ...s,
    fields: s.fields.map((f) => {
      if (f.id !== fieldId) return f
      const next = { ...f, ...patch } as Field
      if (next.kind === 'bar') {
        const max = Math.max(0, Math.floor(next.max) || 0)
        return { ...next, max, value: Math.min(max, Math.max(0, Math.floor(next.value) || 0)) }
      }
      if (next.kind === 'ability') return { ...next, value: Math.min(30, Math.max(1, Math.floor(next.value) || 1)) }
      return next
    }),
  }))
}

export const addField = (sheet: Sheet, sectionId: string, f: Field) =>
  mapSection(sheet, sectionId, (s) => ({ ...s, fields: [...s.fields, f] }))

export const removeField = (sheet: Sheet, sectionId: string, fieldId: string) =>
  mapSection(sheet, sectionId, (s) => ({ ...s, fields: s.fields.filter((f) => f.id !== fieldId) }))

export const moveField = (sheet: Sheet, sectionId: string, fieldId: string, delta: number) =>
  mapSection(sheet, sectionId, (s) => ({ ...s, fields: moveItem(s.fields, s.fields.findIndex((f) => f.id === fieldId), delta) }))

export const addSection = (sheet: Sheet, title: string) => touch(sheet, [...sheet.sections, section(title, [])])

export const removeSection = (sheet: Sheet, sectionId: string) =>
  touch(
    sheet,
    sheet.sections.filter((s) => s.id !== sectionId),
  )

export const renameSection = (sheet: Sheet, sectionId: string, title: string) => mapSection(sheet, sectionId, (s) => ({ ...s, title }))

export const moveSection = (sheet: Sheet, sectionId: string, delta: number) =>
  touch(sheet, moveItem(sheet.sections, sheet.sections.findIndex((s) => s.id === sectionId), delta))

// ─── Exportar / importar ─────────────────────────────────────────────────────

export const EXPORT_FORMAT = 'baulix-sheet@1'

export function exportSheet(sheet: Sheet): string {
  return JSON.stringify({ format: EXPORT_FORMAT, sheet }, null, 2)
}

const KINDS: readonly FieldKind[] = ['text', 'longtext', 'number', 'bar', 'check', 'ability', 'save', 'skill', 'derived']

const isField = (f: unknown): f is Field =>
  typeof f === 'object' && f !== null && typeof (f as Field).label === 'string' && KINDS.includes((f as Field).kind)

/** Lee una hoja exportada. Devuelve null si el archivo no es válido. Siempre le da ids nuevos. */
export function importSheet(json: string, now = Date.now()): Sheet | null {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return null
  }
  const sheet = (data as { sheet?: unknown })?.sheet ?? data
  if (typeof sheet !== 'object' || sheet === null) return null
  const s = sheet as Partial<Sheet>
  if (typeof s.name !== 'string' || !Array.isArray(s.sections)) return null
  const sections: Section[] = []
  for (const sec of s.sections) {
    if (typeof sec?.title !== 'string' || !Array.isArray(sec.fields) || !sec.fields.every(isField)) return null
    sections.push({ id: newId(), title: sec.title, fields: sec.fields.map((f) => ({ ...f, id: newId() })) })
  }
  return { id: newId(), name: s.name, template: s.template === '5e' ? '5e' : 'blank', sections, updatedAt: now }
}

/** Frase de atribución que exige la licencia CC-BY-4.0 del SRD 5.2.1 (va tal cual, en inglés). */
export const SRD_ATTRIBUTION =
  'This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.'
