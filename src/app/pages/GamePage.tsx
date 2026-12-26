import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { Shell } from '../components/Shell'
import { findGame, type Game } from '@games'
import { findTool, type Tool } from '@tools'
import { NotFound } from './NotFound'
import styles from './GamePage.module.css'

/** Pantalla de un juego o de una herramienta: misma cabecera y carga bajo demanda. */
export function GamePage({ kind }: { kind: 'game' | 'tool' }) {
  const { id } = useParams()
  const module = kind === 'game' ? findGame(id) : findTool(id)
  return module ? <GameView module={module} kind={kind} backTo={kind === 'tool' ? '/?seccion=herramientas' : '/'} /> : <NotFound />
}

function GameView({ module: { id, Component }, kind, backTo }: { module: Game | Tool; kind: 'game' | 'tool'; backTo: string }) {
  const { t } = useTranslation(['common', id])

  return (
    <Shell size={kind}>
      <div className={styles.top}>
        <Link to={backTo} className={styles.back} aria-label={t('game.back')}>
          ←
        </Link>
        <h1 className={styles.title}>{t('meta.title', { ns: id })}</h1>
        <LanguageSwitcher />
      </div>
      <Suspense fallback={<div className={styles.loading}>{t('game.loading')}</div>}>
        <Component />
      </Suspense>
    </Shell>
  )
}
