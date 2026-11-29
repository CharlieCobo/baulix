import type { InputHTMLAttributes } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'defaultValue'> {
  value: number
  onCommit: (value: number) => void
}

/**
 * Número que se guarda al salir del campo o con Enter, para poder borrar y
 * reescribir sin que salte a 0. Se remonta (key) cuando el valor cambia por fuera.
 */
export function NumInput({ value, onCommit, ...rest }: Props) {
  const commit = (raw: string) => {
    const n = Number(raw.replace(',', '.'))
    if (raw.trim() !== '' && Number.isFinite(n) && n !== value) onCommit(n)
  }
  return (
    <input
      key={value}
      type="text"
      inputMode="numeric"
      defaultValue={value}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      {...rest}
    />
  )
}
