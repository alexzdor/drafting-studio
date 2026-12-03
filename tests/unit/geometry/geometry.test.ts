import { describe, expect, it } from 'vitest'
import { buildShape, rebuildShape } from '../../../src/geometry/shapeGeometry'
import type { ShapeType } from '../../../src/types/geometry'

const points = (...pairs: number[][]) => pairs.map(([x, y]) => ({ x, y }))
const triangle = points([0, 0], [3, 0], [0, 4])
describe('M02 • geometry', () => {
  it('Ю02 calculates the 3–4–5 triangle and rebuilds without mutation', () => {
    const shape = buildShape('triangle', triangle, 'a')!
    expect(shape.properties).toMatchObject({ area: 6, perimeter: 12, sideLengths: [3, 5, 4] })
    expect(rebuildShape(shape, points([0, 0], [6, 0], [0, 4]))?.properties).toMatchObject({ area: 12 })
    expect(shape.vertices).toEqual(triangle)
  })
  it.each<[ShapeType, number[][]]>([
    ['point', []],
    [
      'segment',
      [
        [0, 0],
        [0, 0],
      ],
    ],
    [
      'circle',
      [
        [1, 1],
        [1, 1],
      ],
    ],
    [
      'angle',
      [
        [0, 0],
        [1, 1],
      ],
    ],
    [
      'triangle',
      [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
    ],
    [
      'quadrilateral',
      [
        [0, 0],
        [2, 2],
        [0, 2],
        [2, 0],
      ],
    ],
    [
      'polygon',
      [
        [1, 2],
        [2, 3],
      ],
    ],
    ['point', [[Infinity, 0]]],
  ])('rejects invalid %s geometry', (type, input) => {
    expect(buildShape(type, points(...input), 'a')).toBeNull()
  })
})
