// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createEmptyProject } from '../../src/state/editorReducer'
import { buildShape } from '../../src/geometry/shapeGeometry'
import { withMark } from '../../src/annotations/annotations'
import { readRecovery, saveRecovery } from '../../src/storage/autosave'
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
it('И07 recovery → model → SVG', () => {
  localStorage.clear()
  const p = { ...createEmptyProject(), elements: [withMark(tri(), 'label', 'vertex', 0, 'А')] }
  saveRecovery(localStorage, p)
  const restored = readRecovery(localStorage)!
  expect(exportSvg(restored)).toContain('>А</text>')
  expect(restored).toEqual(p)
})
