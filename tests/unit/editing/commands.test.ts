import { it, expect } from 'vitest'
import { buildShape } from '../../../src/geometry/shapeGeometry'
import { findSnapPoint } from '../../../src/geometry/snap'
import { groupShapes, expandSelection, paste, transformShapes } from '../../../src/editing/commands'
import { editorReducer, createEditorState, createEmptyProject } from '../../../src/state/editorReducer'
const a = buildShape(
  'segment',
  [
    { x: 10, y: 10 },
    { x: 30, y: 10 },
  ],
  'a',
)!
const b = buildShape('point', [{ x: 2, y: 0 }], 'b')!
const project = { ...createEmptyProject(), elements: [a, b] }
const settings = {
  ...project.settings.snapping,
  snapDistance: 4,
  snapToVertices: false,
  snapToGrid: false,
}
it.each([
  ['snapToGrid', 19, 21, 20, 20],
  ['snapToVertices', 12, 11, 10, 10],
  ['snapToEdges', 18, 12, 18, 10],
  ['snapToMidpoints', 21, 12, 20, 10],
  ['snapToEdges', 18, 15, 18, 15],
] as const)('Ю04 %s at (%s,%s)', (key, x, y, tx, ty) => {
  const options = { ...settings, [key]: true }
  expect(findSnapPoint({ x, y }, options, [a])).toEqual({ x: tx, y: ty })
  expect(findSnapPoint({ x, y }, { ...options, enabled: false }, [a])).toEqual({ x, y })
  if (key !== 'snapToGrid') expect(findSnapPoint({ x, y }, options, [a], 'a')).toEqual({ x, y })
})
it('Ю04б rotates and scales relative to the given pivot', () => {
  const p = transformShapes([b], { dx: 0, dy: 0, factor: 2, degrees: 90, pivot: { x: 0, y: 0 } })[0]
    .vertices[0]
  expect(p.x).toBeCloseTo(0)
  expect(p.y).toBeCloseTo(4)
})
it('groups, expands and copies with fresh references, rejects overflow', () => {
  const grouped = groupShapes(project, ['a', 'b'], 'g')
  expect(expandSelection(grouped, ['a'])).toEqual(['a', 'b'])
  const contents = { shapes: [a, b], groups: grouped.groups }
  const next = paste(grouped, contents, { x: 5, y: -5 })
  expect(next.project.groups[1].elementIds).toEqual(next.ids)
  expect(next.ids).not.toContain('a')
  expect(() => paste({ ...project, elements: Array(99).fill(a) }, contents, { x: 0, y: 0 })).toThrow()
})
it('Ю04в retains 20 undo operations and invalidates redo after a new edit', () => {
  let s = createEditorState(project)
  for (let i = 1; i <= 21; i++)
    s = editorReducer(s, { type: 'COMMIT', project: { ...project, projectName: String(i) } })
  for (let i = 0; i < 21; i++) s = editorReducer(s, { type: 'UNDO' })
  expect(s.project.projectName).toBe('1')
  expect(editorReducer(s, { type: 'REDO' }).project.projectName).toBe('2')
  expect(editorReducer(s, { type: 'COMMIT', project }).future).toHaveLength(0)
})
