import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PALETTES, THEMES, isThemeId } from './index'

describe('temas', () => {
  it('ids únicos y validación', () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
    expect(isThemeId('kawaii')).toBe(true)
    expect(isThemeId('nope')).toBe(false)
    expect(isThemeId('toString')).toBe(false)
  })

  it('las paletas coinciden con las variables CSS de la web', () => {
    // Evita que web y móvil se desincronicen al retocar un color
    const css = readFileSync(new URL('../../../../apps/web/src/core/styles/global.css', import.meta.url), 'utf8')
    for (const [id, p] of Object.entries(PALETTES)) {
      const block = id === 'arcade' ? css.slice(0, css.indexOf('}')) : css.slice(css.indexOf(`[data-theme='${id}'] {`))
      const value = (name: string) => block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim()
      expect(value('bg'), `${id} bg`).toBe(p.bg)
      expect(value('panel'), `${id} panel`).toBe(p.panel)
      expect(value('x'), `${id} x`).toBe(p.x)
      expect(value('o'), `${id} o`).toBe(p.o)
      expect(value('text'), `${id} text`).toBe(p.text)
      expect(value('muted'), `${id} muted`).toBe(p.muted)
    }
  })
})
