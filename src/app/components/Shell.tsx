import type { ReactNode } from 'react'
import styles from './Shell.module.css'

/**
 * Columna principal. En móvil siempre es estrecha; en tablet y escritorio crece
 * según lo que contenga: la portada usa todo el ancho, las herramientas bastante
 * y los juegos algo menos (sus tableros se limitan también por la altura).
 */
export function Shell({ children, size = 'game' }: { children: ReactNode; size?: 'home' | 'tool' | 'game' }) {
  return <main className={`${styles.shell} ${styles[size]}`}>{children}</main>
}
