import { useState } from 'react'
import { anchorIndex, anchorKind, angleRays, withMark, type Anchor } from '../../annotations/annotations'
import { sides } from '../../geometry/snap'
import type { AnnotationType } from '../../types/annotation'
import type { Shape } from '../../types/geometry'

const names: Record<AnnotationType, string> = {
  label: 'Подпись',
  length: 'Длина',
  angle: 'Градусная мера',
  equality_mark: 'Засечки',
  right_angle: 'Прямой угол',
  parallel_mark: 'Параллельность',
}
export function MarksPanel({ shape, apply }: { shape: Shape; apply: (s: Shape) => void }) {
  const [target, setTarget] = useState('vertex:0')
  const [text, setText] = useState('')
  const [count, setCount] = useState(1)
  const [error, setError] = useState('')
  const [part, index] = target.split(':')
  const kind = part as Anchor,
    i = Number(index)
  function mark(type: AnnotationType, value: string | number | null) {
    try {
      apply(withMark(shape, type, kind, i, value))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <section>
      <h3>Обозначения</h3>
      <label>
        Элемент
        <select
          aria-label="Элемент"
          value={target}
          onChange={(e) => {
            setTarget(e.target.value)
            setError('')
          }}
        >
          {shape.vertices.map((_, j) => (
            <option key={'v' + j} value={'vertex:' + j}>
              Вершина {j + 1}
            </option>
          ))}
          {sides(shape).map((_, j) => (
            <option key={'s' + j} value={'side:' + j}>
              Сторона {j + 1}
            </option>
          ))}
          {shape.vertices.map(
            (_, j) =>
              angleRays(shape, j) && (
                <option key={'a' + j} value={'angle:' + j}>
                  Угол {j + 1}
                </option>
              ),
          )}
        </select>
      </label>
      <label>
        Текст подписи
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button onClick={() => mark('label', text)}>Записать подпись</button>
      {kind !== 'vertex' && (
        <>
          <label>
            Число засечек
            <input
              type="number"
              min={1}
              max={4}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </label>
          <button onClick={() => mark('equality_mark', count)}>Установить засечки</button>
          {kind === 'angle' && (
            <button onClick={() => mark('right_angle', null)}>Отметить прямой угол</button>
          )}
          {kind === 'side' && (
            <button onClick={() => mark('parallel_mark', count)}>Отметить параллельность</button>
          )}
          <button onClick={() => mark(kind === 'side' ? 'length' : 'angle', 0)}>
            Показать значение
          </button>
        </>
      )}
      <ul className="marks">
        {shape.annotations.map((a) => (
          <li key={a.id}>
            {names[a.type]} ·{' '}
            {anchorKind(a) === 'vertex' ? 'вершина' : anchorKind(a) === 'side' ? 'сторона' : 'угол'}{' '}
            {anchorIndex(shape, a) + 1} {a.value}
            {a.type === 'label' && (
              <button
                onClick={() => {
                  setTarget(anchorKind(a) + ':' + anchorIndex(shape, a))
                  setText(a.value)
                }}
              >
                Изменить подпись
              </button>
            )}
            <button
              aria-label={'Удалить обозначение ' + names[a.type]}
              onClick={() =>
                apply({ ...shape, annotations: shape.annotations.filter((mark) => mark.id !== a.id) })
              }
            >
              Удалить
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
