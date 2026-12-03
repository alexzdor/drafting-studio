// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createEditorState, createEmptyProject } from '../../src/state/editorReducer'
import { buildShape } from '../../src/geometry/shapeGeometry'
import { parseProject, serializeProject } from '../../src/storage/projectSchema'
import { openDrawing, saveDrawing, listDrawings } from '../../src/storage/drawingsRepository'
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
it('И06 JSON → validation → repository → editor session', () => {
  localStorage.clear()
  const p = { ...createEmptyProject(), elements: [tri()] }
  saveDrawing(localStorage, parseProject(serializeProject(p)))
  expect(listDrawings(localStorage)[0].elementCount).toBe(1)
  expect(createEditorState(openDrawing(localStorage, p.projectId)).project).toEqual(p)
  expect(() => parseProject('{"version":999}')).toThrow()
  expect(openDrawing(localStorage, p.projectId)).toEqual(p)
})
