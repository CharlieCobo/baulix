import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useState } from 'react'

/** Lee un valor guardado (JSON). Si no existe o falla, devuelve `fallback`. */
export async function readStored<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw == null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeStored(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {
    // Sin almacenamiento: la app sigue funcionando en memoria
  })
}

/** Estado persistido en el dispositivo (equivalente al useLocalStorage de la web). */
export function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  useEffect(() => {
    let alive = true
    void readStored(key, initial).then((v) => alive && setValue(v))
    return () => {
      alive = false
    }
    // El valor inicial solo importa la primera vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const set = useCallback(
    (next: T | ((prev: T) => T)) =>
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        writeStored(key, v)
        return v
      }),
    [key],
  )
  return [value, set] as const
}
