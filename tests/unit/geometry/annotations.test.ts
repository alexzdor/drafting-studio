import { expect, it } from 'vitest'
import { buildShape, rebuildShape } from '../../../src/geometry/shapeGeometry'
import { withMark } from '../../../src/annotations/annotations'
const s = buildShape(
  'angle',
  [
    { x: 1, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 1 },
  ],
  'angle',
)!
it('Ю05 attaches a label, four arcs and a right angle, measures and refreshes geometry', () => {
  let marked = withMark(s, 'label', 'vertex', 0, 'α, Точка A 90°')
  marked = withMark(marked, 'equality_mark', 'angle', 1, 4)
  marked = withMark(marked, 'right_angle', 'angle', 1, null)
  marked = withMark(marked, 'angle', 'angle', 1, 0)
  expect(marked.annotations).toHaveLength(4)
  const updated = rebuildShape(marked, [
    { x: 1, y: 0 },
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ])!
  expect(updated.annotations.map((a) => a.type)).not.toContain('right_angle')
  expect(updated.annotations.find((a) => a.type === 'angle')?.value).toBeCloseTo(45)
})
it('Ю05а rejects inappropriate symbols, targets and counts', () => {
  expect(() => withMark(s, 'label', 'vertex', 0, '∞')).toThrow()
  for (const n of [0, 5]) expect(() => withMark(s, 'equality_mark', 'side', 0, n)).toThrow()
  expect(() => withMark(s, 'right_angle', 'vertex', 1, null)).toThrow()
})
