import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { SRD_ATTRIBUTION, createSheet, importSheet, levelOf, type TemplateId } from '@baulix/core/tools/character-sheets'
import { useSheetsStore } from './store'
import { SheetView } from './SheetView'
import styles from './CharacterSheets.module.css'

/** Lista de personajes y, con ?hoja=<id>, la hoja abierta (así "atrás" vuelve a la lista). */
export default function CharacterSheets() {
  const { t, i18n } = useTranslation('character-sheets')
  const [params, setParams] = useSearchParams()
  const sheets = useSheetsStore((s) => s.sheets)
  const add = useSheetsStore((s) => s.add)
  const remove = useSheetsStore((s) => s.remove)
  /** Tarjeta que está pidiendo confirmación para borrarse. */
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [template, setTemplate] = useState<TemplateId>('5e')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const openId = params.get('hoja')
  const open = sheets.find((s) => s.id === openId)
  const openSheet = (id: string) => setParams({ hoja: id })

  if (open) return <SheetView sheet={open} onBack={() => setParams({})} />

  const create = () => {
    const sheet = createSheet(template, name.trim() || t('create.unnamed'), (key, opts) => String(t(key as never, opts as never)))
    add(sheet)
    setCreating(false)
    setName('')
    openSheet(sheet.id)
  }

  const onImport = async (file: File | undefined) => {
    setError('')
    if (!file) return
    const sheet = importSheet(await file.text())
    if (!sheet) return setError(t('list.importError'))
    add(sheet)
    openSheet(sheet.id)
  }

  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.resolvedLanguage, { day: 'numeric', month: 'short' })

  return (
    <div className={styles.tool}>
      {creating ? (
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>{t('create.title')}</h2>
          <label className={styles.label}>
            {t('create.name')}
            <input
              className={styles.input}
              value={name}
              placeholder={t('create.namePlaceholder')}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && create()}
            />
          </label>
          <div className={styles.label} role="radiogroup" aria-label={t('create.template')}>
            {t('create.template')}
            {(['5e', 'blank'] as const).map((id) => (
              <button key={id} role="radio" aria-checked={template === id} className={styles.option} onClick={() => setTemplate(id)}>
                <strong>{t(id === '5e' ? 'create.t5e' : 'create.blank')}</strong>
                <span>{t(id === '5e' ? 'create.t5eHint' : 'create.blankHint')}</span>
              </button>
            ))}
          </div>
          {template === '5e' && <p className={styles.attribution}>{SRD_ATTRIBUTION}</p>}
          <div className={styles.row}>
            <button className={styles.ghost} onClick={() => setCreating(false)}>
              {t('create.cancel')}
            </button>
            <button className={styles.primary} onClick={create}>
              {t('create.create')}
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          <button className={styles.primary} onClick={() => setCreating(true)}>
            + {t('list.new')}
          </button>
          <button className={styles.ghost} onClick={() => fileRef.current?.click()}>
            {t('list.import')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void onImport(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {sheets.length === 0 && !creating ? (
        <p className={styles.empty}>{t('list.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {sheets.map((s) => (
            <li key={s.id} className={styles.cardItem}>
              <button className={styles.card} onClick={() => openSheet(s.id)}>
                <span className={styles.cardName}>{s.name}</span>
                <span className={styles.cardMeta}>
                  <span className={styles.chip}>{t(`list.templates.${s.template}`)}</span>
                  {s.template === '5e' && <span>{t('t5e.fields.level')} {levelOf(s)}</span>}
                  <span>{t('list.updated', { date: date(s.updatedAt) })}</span>
                </span>
              </button>
              {confirmId === s.id ? (
                <span className={styles.confirm}>
                  <button className={styles.ghost} onClick={() => setConfirmId(null)}>
                    {t('create.cancel')}
                  </button>
                  <button
                    className={`${styles.ghost} ${styles.danger}`}
                    autoFocus
                    onClick={() => {
                      remove(s.id)
                      setConfirmId(null)
                    }}
                  >
                    {t('sheet.delete')}
                  </button>
                </span>
              ) : (
                <button className={styles.trash} aria-label={t('list.deleteNamed', { name: s.name })} title={t('sheet.delete')} onClick={() => setConfirmId(s.id)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
