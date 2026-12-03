// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createEmptyProject } from '../../src/state/editorReducer'
import { buildShape } from '../../src/geometry/shapeGeometry'
import { groupShapes, transformShapes } from '../../src/editing/commands'
import { withMark } from '../../src/annotations/annotations'
import { serializeProject } from '../../src/storage/projectSchema'
import { openDrawing, saveDrawing } from '../../src/storage/drawingsRepository'
import { exportSvg } from '../../src/export/exporter'
const tri = () =>
  buildShape(
    'triangle',
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 0, y: 4 },
    ],
    't',
  )!
it('И08 100 shapes → editing → save → restore → export, 101 rejected', () => {
  localStorage.clear()
  const p = createEmptyProject()
  const elements = Array.from({ length: 100 }, (_, i) =>
    buildShape(
      'triangle',
      [
        { x: i, y: 0 },
        { x: i + 3, y: 0 },
        { x: i, y: 4 },
      ],
      't' + i,
    )!,
  )
  elements[0] = withMark(elements[0], 'label', 'vertex', 0, 'Демо')
  const changed = transformShapes(elements, {
    dx: 10,
    dy: 5,
    degrees: 90,
    factor: 2,
    pivot: { x: 0, y: 0 },
  })
  const group = groupShapes({ ...p, elements: changed }, ['t0', 't1'], 'g')
  saveDrawing(localStorage, group)
  const restored = openDrawing(localStorage, p.projectId)
  expect(restored).toEqual(group)
  expect(exportSvg(restored).match(/<polygon/g)).toHaveLength(100)
  expect(exportSvg(restored)).toContain('>Демо</text>')
  expect(() => serializeProject({ ...group, elements: [...changed, tri()] })).toThrow('100')
})
