import { expect, it } from 'vitest'
import { createEditorState, createEmptyProject, editorReducer } from '../../src/state/editorReducer'
import { buildShape, rebuildShape } from '../../src/geometry/shapeGeometry'
import { worldToScreen, screenToWorld } from '../../src/rendering/viewport/viewport'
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
it('И03 editor state → viewport → geometry', () => {
  const view = { scale: 100, origin: { x: 25, y: 200 } }
  const state = editorReducer(createEditorState(createEmptyProject()), {
    type: 'ADD_SHAPE',
    shape: tri(),
    updatedAt: '2026-12-03T00:00:00Z',
  })
  const shape = state.project.elements[0]
  expect(worldToScreen(shape.vertices[2], view)).toEqual({ x: 25, y: 190 })
  const moved = rebuildShape(shape, [
    ...shape.vertices.slice(0, 2),
    screenToWorld({ x: 25, y: 180 }, view),
  ])!
  expect(moved.properties).toMatchObject({ area: 12 })
})
