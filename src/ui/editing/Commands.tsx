import { useEffect, useRef, useState } from 'react'
import { useEditor } from '../../state/useEditor'
import { deleteShapes, groupShapes, transformShapes, type Clipboard } from '../../editing/commands'
import type { SnapSettings } from '../../types/editor'
import type { Project } from '../../types/project'

export function Commands({
  box,
  setBox,
  startPaste,
}: {
  box: boolean
  setBox: (value: boolean) => void
  startPaste: (contents: Clipboard) => void
}) {
  const { state, dispatch } = useEditor()
  const { project } = state
  const ids = state.selection.elementIds
  const selected = project.elements.filter((s) => ids.includes(s.id))
  const [clipboard, setClipboard] = useState<Clipboard>()
  const [message, setMessage] = useState('')
  const settings =
    selected.length === 1
      ? (selected[0].snapping ?? project.settings.snapping)
      : project.settings.snapping
  function commit(next: Project, selection?: string[]) {
    dispatch({
      type: 'COMMIT',
      project: { ...next, updatedAt: new Date().toISOString() },
      ids: selection,
    })
    setMessage('')
  }
  function snap(patch: Partial<SnapSettings>) {
    const snapping = { ...settings, ...patch }
    if (selected.length === 1)
      commit({
        ...project,
        elements: project.elements.map((s) => (s.id === selected[0].id ? { ...s, snapping } : s)),
      })
    else commit({ ...project, settings: { ...project.settings, snapping } })
  }
  const action = (work: () => void) => {
    try {
      setMessage('')
      work()
    } catch (e) {
      setMessage((e as Error).message)
    }
  }
  const groups = project.groups.filter((g) => g.elementIds.every((id) => ids.includes(id)))
  const deletion = useRef<HTMLDialogElement>(null)
  function requestDeletion() {
    if (selected.length) deletion.current?.showModal()
  }
  function copySelection() {
    if (selected.length) setClipboard({ shapes: selected, groups })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]'))
      )
        return
      if (e.key === 'Delete' && selected.length) {
        e.preventDefault()
        requestDeletion()
        return
      }
      if (!e.ctrlKey && !e.metaKey) return
      switch (e.code) {
        case 'KeyZ':
          e.preventDefault()
          dispatch({ type: e.shiftKey ? 'REDO' : 'UNDO' })
          break
        case 'KeyY':
          e.preventDefault()
          dispatch({ type: 'REDO' })
          break
        case 'KeyC':
          if (selected.length) {
            e.preventDefault()
            copySelection()
          }
          break
        case 'KeyV':
          if (clipboard) {
            e.preventDefault()
            startPaste(clipboard)
          }
          break
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <section className="command-panel">
      <dialog ref={deletion}>
        <h3>Удаление фигур</h3>
        <p>Удалить выбранные фигуры ({selected.length})?</p>
        <button
          onClick={() => {
            deletion.current?.close()
            commit(deleteShapes(project, ids), [])
          }}
        >
          Подтвердить удаление
        </button>
        <button onClick={() => deletion.current?.close()}>Отмена</button>
      </dialog>
      <h3>Редактирование</h3>
      <div className="tools">
        <button aria-pressed={box} onClick={() => setBox(!box)}>
          Рамка
        </button>
        <button
          disabled={selected.length < 2}
          onClick={() => commit(groupShapes(project, ids, crypto.randomUUID()))}
        >
          Группировать
        </button>
        <button
          disabled={!groups.length}
          onClick={() =>
            commit({ ...project, groups: project.groups.filter((g) => !groups.includes(g)) })
          }
        >
          Разгруппировать
        </button>
        <button disabled={!selected.length} onClick={copySelection}>
          Копировать
        </button>
        <button disabled={!clipboard} onClick={() => clipboard && startPaste(clipboard)}>
          Вставить
        </button>
        <button disabled={!selected.length} onClick={requestDeletion}>
          Удалить фигуры
        </button>
        <button disabled={!state.history.length} onClick={() => dispatch({ type: 'UNDO' })}>
          Отменить действие
        </button>
        <button disabled={!state.future.length} onClick={() => dispatch({ type: 'REDO' })}>
          Повторить действие
        </button>
      </div>
      <details>
        <summary>Преобразование</summary>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const n = (key: string) => Number(data.get(key))
            action(() => {
              const x = data.get('px')
              const y = data.get('py')
              if ((x === '') !== (y === '')) throw Error('Укажите обе координаты центра.')
              const factor = String(data.get('factor') ?? '').trim().replace(',', '.')
              if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(factor))
                throw Error('Введите положительный коэффициент масштабирования.')
              const values = transformShapes(selected, {
                dx: n('dx'),
                dy: n('dy'),
                degrees: n('angle'),
                factor: Number(factor),
                pivot: x === '' ? undefined : { x: n('px'), y: n('py') },
              })
              commit({
                ...project,
                elements: project.elements.map((s) => values.find((v) => v.id === s.id) ?? s),
              })
            })
          }}
        >
          {Object.entries({
            dx: 'Сдвиг X',
            dy: 'Сдвиг Y',
            angle: 'Поворот, °',
            factor: 'Коэффициент',
            px: 'Центр X',
            py: 'Центр Y',
          }).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                required={name !== 'px' && name !== 'py'}
                type={name === 'factor' ? 'text' : 'number'}
                inputMode="decimal"
                step={name === 'factor' ? undefined : 'any'}
                name={name}
                placeholder={name === 'px' || name === 'py' ? 'Авто' : undefined}
                defaultValue={name === 'factor' ? 1 : name === 'px' || name === 'py' ? '' : 0}
              />
            </label>
          ))}
          <button disabled={!selected.length}>Преобразовать</button>
        </form>
      </details>
      <details>
        <summary>Привязка и сетка</summary>
        <p>{selected.length === 1 ? 'Для выбранной фигуры' : 'Для чертежа'}</p>
        {(
          [
            ['enabled', 'Включить привязку'],
            ['snapToGrid', 'К сетке'],
            ['snapToVertices', 'К вершинам'],
            ['snapToEdges', 'К сторонам'],
            ['snapToMidpoints', 'К серединам'],
          ] as const
        ).map(([key, title]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(e) => snap({ [key]: e.target.checked })}
            />
            {title}
          </label>
        ))}
        {(
          [
            ['gridStep', 'Шаг сетки'],
            ['snapDistance', 'Радиус захвата'],
          ] as const
        ).map(([key, title]) => (
          <label key={key}>
            {title}
            <input
              type="number"
              step="any"
              min="0.001"
              value={settings[key]}
              onChange={(e) => {
                if (e.target.valueAsNumber > 0) snap({ [key]: e.target.valueAsNumber })
              }}
            />
          </label>
        ))}
        <label>
          <input
            type="checkbox"
            checked={project.settings.gridEnabled}
            onChange={(e) =>
              commit({ ...project, settings: { ...project.settings, gridEnabled: e.target.checked } })
            }
          />
          Показывать сетку
        </label>
      </details>
      {message && <p role="alert">{message}</p>}
    </section>
  )
}
