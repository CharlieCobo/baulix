import { useEffect } from 'react'

interface Sentinel {
  release: () => Promise<void>
}
type WakeLockNav = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } }

/** Mantiene la pantalla encendida mientras el componente está montado (si el navegador lo permite). */
export function useWakeLock(active = true) {
  useEffect(() => {
    if (!active) return
    const nav = navigator as WakeLockNav
    if (!nav.wakeLock) return
    let sentinel: Sentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request('screen')
        if (cancelled) void s.release()
        else sentinel = s
      } catch {
        // Sin permiso, batería baja, pestaña oculta… no pasa nada
      }
    }
    // El navegador lo suelta al ocultar la pestaña: se pide otra vez al volver
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire()
    }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release().catch(() => {})
    }
  }, [active])
}
