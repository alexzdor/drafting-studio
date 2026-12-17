import { expect, it } from 'vitest'
import { createEditorState, createEmptyProject, editorReducer } from '../../src/state/editorReducer'
import { buildShape } from '../../src/geometry/shapeGeometry'
import { groupShapes, transformShapes } from '../../src/editing/commands'
import { findSnapPoint } from '../../src/geometry/snap'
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
it('И04 snap → transform → group → history', () => {
  const p = createEmptyProject()
  const segment = buildShape(
    'segment',
    [
      { x: 10, y: 10 },
      { x: 30, y: 10 },
    ],
    's',
  )!
  const target = findSnapPoint(
    { x: 18, y: 12 },
    { ...p.settings.snapping, snapToGrid: false, snapToEdges: true },
    [segment],
  )
  expect(target).toEqual({ x: 18, y: 10 })
  const group = groupShapes({ ...p, elements: [tri(), segment] }, ['t', 's'], 'g')
  const elements = transformShapes(group.elements, {
    dx: target.x,
    dy: target.y,
    degrees: 90,
    factor: 2,
    pivot: { x: 0, y: 0 },
  })
  const edited = editorReducer(createEditorState(group), {
    type: 'COMMIT',
    project: { ...group, elements },
  })
  expect(edited.project.elements[1].properties).toMatchObject({ length: 40 })
  expect(editorReducer(edited, { type: 'UNDO' }).project).toEqual(group)
})
