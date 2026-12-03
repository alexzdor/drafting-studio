import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AnnotationView } from '../../src/rendering/svg/AnnotationView'
import { expect, it } from 'vitest'
import { buildShape, rebuildShape } from '../../src/geometry/shapeGeometry'
import { withMark } from '../../src/annotations/annotations'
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
it('И05 angles → annotations → vector serialization', () => {
  const t = withMark(tri(), 'right_angle', 'angle', 0, null)
  expect(
    renderToStaticMarkup(createElement(AnnotationView, { s: t, a: t.annotations[0], unit: 2.5 })),
  ).toContain('<path')
  const changed = rebuildShape(t, [
    { x: 0, y: 0 },
    { x: 3, y: 1 },
    { x: 0, y: 4 },
  ])!
  expect(changed.annotations).toHaveLength(0)
})
