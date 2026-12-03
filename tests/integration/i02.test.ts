import { expect, it } from 'vitest'
import { buildShape, rebuildShape } from '../../src/geometry/shapeGeometry'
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
it('И02 factory → rebuild → derived properties; invalid geometry is rejected', () => {
  const original = tri()
  expect(
    rebuildShape(original, [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      { x: 0, y: 4 },
    ])?.properties,
  ).toMatchObject({ area: 12 })
  expect(
    rebuildShape(original, [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]),
  ).toBeNull()
  expect(original.properties).toMatchObject({ area: 6 })
})
