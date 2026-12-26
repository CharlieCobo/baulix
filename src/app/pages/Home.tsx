import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useDebouncedValue } from '@core/lib/useDebouncedValue'
import { GameCard } from '../components/GameCard'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { SearchInput } from '../components/SearchInput'
import { Shell } from '../components/Shell'
import { ThemePicker } from '../components/ThemePicker'
import { matchesQuery } from '../lib/search'
import { games } from '@games'
import { tools } from '@tools'
import styles from './Home.module.css'

/** Espera desde la última tecla antes de filtrar. */
export const SEARCH_DEBOUNCE_MS = 3000

export function Home() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const debounced = useDebouncedValue(query, SEARCH_DEBOUNCE_MS)
  // Borrar la búsqueda se aplica al momento; escribir espera al debounce
  const applied = query === '' ? '' : debounced
  const pending = query.trim() !== applied.trim()

  // Pestaña activa en la URL, para que "volver" regrese a la misma sección
  const [params, setParams] = useSearchParams()
  const section = params.get('seccion') === 'herramientas' ? 'tools' : 'games'
  const setSection = (s: 'games' | 'tools') => setParams(s === 'tools' ? { seccion: 'herramientas' } : {}, { replace: true })

  // Se filtra por el nombre en el idioma actual
  const list = section === 'games' ? games : tools
  const base = section === 'games' ? '/juegos' : '/herramientas'
  const visible = list.filter((m) => matchesQuery(t('meta.title', { ns: m.id }), applied))
  const filtering = applied.trim() !== ''

  return (
    <Shell size="home">
      {/* Cabecera fija: el buscador queda a mano aunque se haga scroll */}
      <div className={styles.top}>
        <header className={styles.header}>
          <div>
            <h1>{t('home.title')}</h1>
            <p>{t('home.subtitle')}</p>
          </div>
          <div className={styles.tools}>
            <ThemePicker />
            <LanguageSwitcher />
          </div>
        </header>

        <div className={styles.bar}>
          <div className={styles.tabs} role="tablist" aria-label={t('home.tabs.label')}>
            {(['games', 'tools'] as const).map((s) => (
              <button key={s} role="tab" aria-selected={section === s} onClick={() => setSection(s)}>
                {t(`home.tabs.${s}`)}
              </button>
            ))}
          </div>
          <div className={styles.search}>
            <SearchInput value={query} onChange={setQuery} pending={pending} />
          </div>
        </div>
      </div>

      {visible.length > 0 ? (
        <ul className={styles.list}>
          {visible.map((m) => (
            <li key={m.id}>
              <GameCard {...m} to={`${base}/${m.id}`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty} role="status">
          {t(section === 'games' ? 'home.noResults' : 'home.noResultsTools', { query: applied.trim() })}
        </p>
      )}

      {!filtering && <div className={styles.soon}>{t(section === 'games' ? 'home.comingSoon' : 'home.toolsSoon')}</div>}
    </Shell>
  )
}
