import type { Annotation, AnnotationType } from '../types/annotation'
import type { Point, Shape } from '../types/geometry'
import { sides } from '../geometry/snap'

export type Anchor = 'vertex' | 'side' | 'angle'
export function angleRays(s: Shape, i: number): [Point, Point, Point] | null {
  const v = s.vertices,
    n = v.length
  if (s.type === 'angle') return i === 1 ? [v[0], v[1], v[2]] : null
  return n >= 3 && i >= 0 && i < n ? [v[(i + n - 1) % n], v[i], v[(i + 1) % n]] : null
}
export function angleValue(s: Shape, i: number) {
  const rays = angleRays(s, i)
  if (!rays) return NaN
  if ('angles' in s.properties) return s.properties.angles[i]
  const [a, c, b] = rays
  const dx = a.x - c.x,
    dy = a.y - c.y,
    ex = b.x - c.x,
    ey = b.y - c.y
  const inner = (Math.atan2(Math.abs(dx * ey - dy * ex), dx * ex + dy * ey) * 180) / Math.PI
  if (s.type === 'polygon') {
    const orientation = s.vertices.reduce((sum, p, j) => {
      const q = s.vertices[(j + 1) % s.vertices.length]
      return sum + p.x * q.y - p.y * q.x
    }, 0)
    if ((dx * ey - dy * ex) * orientation > 0) return 360 - inner
  }
  return inner
}
export function anchorKind(a: Annotation): Anchor {
  return (
    a.anchor ??
    (['angle', 'right_angle'].includes(a.type) ? 'angle' : a.type === 'label' ? 'vertex' : 'side')
  )
}
export function anchorIndex(s: Shape, a: Annotation) {
  return a.index ?? (anchorKind(a) === 'angle' && s.type === 'angle' ? 1 : 0)
}
export function normalizeAnnotation(s: Shape, a: Annotation): Annotation | null {
  const kind = anchorKind(a),
    i = anchorIndex(s, a)
  if (
    a.targetId !== s.id ||
    !Number.isInteger(i) ||
    i < 0 ||
    (a.fontScale !== undefined && !(Number.isFinite(a.fontScale) && a.fontScale > 0))
  )
    return null
  const edge = sides(s)[i]
  if (
    (kind === 'side' && !edge) ||
    (kind === 'angle' && !angleRays(s, i)) ||
    (kind === 'vertex' && !s.vertices[i])
  )
    return null
  switch (a.type) {
    case 'label':
      return typeof a.value === 'string' &&
        a.value.trim() &&
        /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Nd}\p{P} °]+$/u.test(a.value)
        ? a
        : null
    case 'length':
      return kind === 'side' && edge
        ? { ...a, value: Math.hypot(edge[1].x - edge[0].x, edge[1].y - edge[0].y) }
        : null
    case 'angle':
      return kind === 'angle' ? { ...a, value: angleValue(s, i) } : null
    case 'right_angle':
      return kind === 'angle' && a.value === null && Math.abs(angleValue(s, i) - 90) < 1e-6 ? a : null
    case 'parallel_mark':
    case 'equality_mark':
      return (kind === 'side' || (kind === 'angle' && a.type === 'equality_mark')) &&
        Number.isInteger(a.value) &&
        a.value >= 1 &&
        a.value <= 4
        ? a
        : null
    default:
      return null
  }
}
export function withMark(
  s: Shape,
  type: AnnotationType,
  anchor: Anchor,
  index: number,
  value: string | number | null,
): Shape {
  const same = (a: Annotation) =>
    a.type === type && anchorKind(a) === anchor && anchorIndex(s, a) === index
  const id = s.annotations.find(same)?.id ?? crypto.randomUUID()
  const a = normalizeAnnotation(s, {
    ...s.annotations.find(same),
    id,
    type,
    targetId: s.id,
    anchor,
    index,
    value,
  } as Annotation)
  if (!a) throw Error('Обозначение недопустимо для выбранного элемента или значения.')
  return { ...s, annotations: [...s.annotations.filter((v) => !same(v)), a] }
}
