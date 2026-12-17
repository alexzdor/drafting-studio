import { useEffect, useRef, useState } from 'react'
import { useEditor } from '../../state/useEditor'
import { readRecovery, saveRecovery, startAutosave } from '../../storage/autosave'
import { writeKeys } from '../../storage/drawingsRepository'
import { STORAGE_KEYS } from '../../config/storageKeys'
import { download } from '../../storage/download'
import { exportPng, exportSvg } from '../../export/exporter'
import type { Project } from '../../types/project'

export function RecoveryExport() {
  const { state, dispatch } = useEditor()
  const current = useRef(state)
  current.current = state
  const [backup, setBackup] = useState<Project | null>(null),
    [error, setError] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    try {
      setBackup(readRecovery(localStorage))
    } catch (e) {
      setError('Ошибка восстановления. ' + (e as Error).message)
    }
    return startAutosave(
      () => (current.current.dirty ? current.current.project : null),
      (p) => saveRecovery(localStorage, p),
      (e) => setError((e as Error).message),
    )
  }, [])
  useEffect(() => {
    if (backup && !modal.current?.open) modal.current?.showModal()
  }, [backup])
  async function save(format: 'PNG' | 'SVG') {
    try {
      setError('')
      const p = state.project
      const blob =
        format === 'PNG' ? await exportPng(p) : new Blob([exportSvg(p)], { type: 'image/svg+xml' })
      download(blob, p.projectName + '.' + format.toLowerCase())
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function skip() {
    try {
      writeKeys(localStorage, { [STORAGE_KEYS.autosave]: null, [STORAGE_KEYS.autosaveTimestamp]: null })
      setBackup(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <div className="export-menu">
      <button onClick={() => save('SVG')}>Экспорт SVG</button>
      <button onClick={() => save('PNG')} title="1920 × 1080">
        Экспорт PNG
      </button>
      {error && <span role="alert">{error}</span>}
      {backup && (
        <dialog
          ref={modal}
          onCancel={(e) => {
            e.preventDefault()
            skip()
          }}
        >
          <h2>Восстановить чертёж?</h2>
          <p>
            {backup.projectName} · фигур {backup.elements.length}
          </p>
          <button
            onClick={() => {
              dispatch({ type: 'REPLACE_PROJECT', project: backup, recovered: true })
              setBackup(null)
            }}
          >
            Восстановить
          </button>
          <button onClick={skip}>Пропустить</button>
        </dialog>
      )}
    </div>
  )
}
