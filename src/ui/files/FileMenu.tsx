import { useEffect, useRef, useState } from 'react'
import { useEditor } from '../../state/useEditor'
import { createEmptyProject } from '../../state/editorReducer'
import {
  saveDrawing,
  openDrawing,
  renameDrawing,
  deleteDrawing,
  listDrawings,
} from '../../storage/drawingsRepository'
import { parseProject, serializeProject, projectName } from '../../storage/projectSchema'
import { STORAGE_KEYS } from '../../config/storageKeys'
import { isAuto, writeKeys } from '../../storage/drawingsRepository'
import { download } from '../../storage/download'
import type { DrawingListItem, Project } from '../../types/project'

const LOAD_NOTICE_MS = 3000

export function FileMenu() {
  const { state, dispatch } = useEditor(),
    p = state.project
  const [dialog, setDialog] = useState<'save' | 'list' | 'confirm' | null>(null)
  const [name, setName] = useState(''),
    [notice, setNotice] = useState<{ text: string; expires?: boolean }>(),
    [error, setError] = useState('')
  const [items, setItems] = useState<DrawingListItem[]>([])
  const [rename, setRename] = useState(''),
    [newName, setNewName] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const pending = useRef<(() => void) | null>(null)
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (dialog && !modal.current?.open) modal.current?.showModal()
  }, [dialog])
  useEffect(() => {
    if (!notice?.expires) return
    const timeout = window.setTimeout(() => setNotice(undefined), LOAD_NOTICE_MS)
    return () => window.clearTimeout(timeout)
  }, [notice])
  useEffect(() => {
    if (!state.dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state.dirty])
  function attempt(work: () => void) {
    try {
      setError('')
      work()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function confirm(work: () => void) {
    pending.current = work
    setDialog('confirm')
  }
  function replace(next: Project, loaded = true) {
    const perform = () => {
      if (isAuto(localStorage, p.projectId))
        writeKeys(localStorage, {
          [STORAGE_KEYS.autosave]: null,
          [STORAGE_KEYS.autosaveTimestamp]: null,
        })
      dispatch({ type: 'REPLACE_PROJECT', project: next })
      setDialog(null)
      setNotice(loaded ? { text: 'Чертёж открыт.', expires: true } : undefined)
    }
    if (state.dirty) confirm(perform)
    else perform()
  }
  function showList() {
    setItems(listDrawings(localStorage))
    setRename('')
    setDialog('list')
  }
  async function importFile(f?: File) {
    if (!f) return
    try {
      setError('')
      replace(parseProject(await f.text()))
    } catch (err) {
      setError((err as Error).message)
    }
  }
  return (
    <div className="file-menu">
      <button onClick={() => attempt(() => replace(createEmptyProject(), false))}>Новый</button>
      <button
        onClick={() => {
          setName(p.projectName)
          setError('')
          setDialog('save')
        }}
      >
        Сохранить
      </button>
      <button
        title="Выберите или перетащите файл проекта"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void importFile(e.dataTransfer.files[0])
        }}
        onClick={() => file.current?.click()}
      >
        Открыть JSON
      </button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Файл проекта"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          await importFile(f)
        }}
      />
      <button onClick={() => attempt(showList)}>Мои чертежи</button>
      {notice && <small role="status">{notice.text}</small>}
      {error && !dialog && <span role="alert">{error}</span>}
      {dialog && (
        <dialog ref={modal} onCancel={() => setDialog(null)}>
          <h2>
            {dialog === 'save'
              ? 'Сохранение чертежа'
              : dialog === 'list'
                ? 'Мои чертежи'
                : 'Подтверждение'}
          </h2>
          {dialog === 'save' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                attempt(() => {
                  const next = {
                    ...p,
                    projectName: projectName(name),
                    updatedAt: new Date().toISOString(),
                  }
                  const body = serializeProject(next)
                  saveDrawing(localStorage, next)
                  download(
                    new Blob([body], { type: 'application/json' }),
                    next.projectName + '.chm.json',
                  )
                  dispatch({ type: 'SAVED', project: next })
                  setDialog(null)
                  setNotice({ text: 'Чертёж сохранён.' })
                })
              }}
            >
              <label>
                Название чертежа
                <input
                  autoFocus
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button>Скачать JSON</button>
            </form>
          )}
          {dialog === 'confirm' && (
            <>
              <p>Продолжить? Несохранённые изменения могут быть потеряны.</p>
              <button
                onClick={() =>
                  attempt(() => {
                    setDialog(null)
                    pending.current?.()
                    pending.current = null
                  })
                }
              >
                Продолжить
              </button>
            </>
          )}
          {dialog === 'list' && (
            <>
              {items.length === 0 && <p>Пока нет сохранённых чертежей.</p>}
              {items.map((item) => (
                <article key={item.projectId}>
                  <strong>{item.projectName}</strong>
                  <small>
                    {item.projectId} · {new Date(item.updatedAt).toLocaleString('ru')} · фигур{' '}
                    {item.elementCount}
                  </small>
                  <button
                    onClick={() => attempt(() => replace(openDrawing(localStorage, item.projectId)))}
                  >
                    Открыть
                  </button>
                  <button
                    onClick={() => {
                      setRename(item.projectId)
                      setNewName(item.projectName)
                    }}
                  >
                    Переименовать
                  </button>
                  <button
                    onClick={() =>
                      confirm(() => {
                        deleteDrawing(localStorage, item.projectId)
                        showList()
                      })
                    }
                  >
                    Удалить из списка
                  </button>
                  {rename === item.projectId && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        attempt(() => {
                          const renamed = renameDrawing(localStorage, item.projectId, newName)
                          if (item.projectId === p.projectId) {
                            const project = {
                              ...p,
                              projectName: renamed.projectName,
                              updatedAt: renamed.updatedAt,
                            }
                            dispatch(
                              state.dirty ? { type: 'COMMIT', project } : { type: 'SAVED', project },
                            )
                          }
                          showList()
                        })
                      }}
                    >
                      <label>
                        Новое название
                        <input value={newName} onChange={(e) => setNewName(e.target.value)} />
                      </label>
                      <button>Применить имя</button>
                    </form>
                  )}
                </article>
              ))}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            onClick={() => {
              setError('')
              setDialog(null)
            }}
          >
            Закрыть
          </button>
        </dialog>
      )}
    </div>
  )
}
