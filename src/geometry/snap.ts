import type { SnapSettings } from '../types/editor'
import type { Point, Shape } from '../types/geometry'

export function sides(shape: Shape): [Point, Point][] {
  if (shape.type === 'point' || shape.type === 'circle') return []
  const vertices = shape.vertices
  const count = ['segment', 'angle'].includes(shape.type) ? vertices.length - 1 : vertices.length
  return vertices.slice(0, count).map((a, i) => [a, vertices[(i + 1) % vertices.length]])
}

export function findSnapPoint(
  point: Point,
  settings: SnapSettings,
  shapes: Shape[],
  exclude?: string,
): Point {
  if (!settings.enabled) return point
  let best = point
  let distance = Infinity
  function consider(candidate: Point) {
    const d = Math.hypot(candidate.x - point.x, candidate.y - point.y)
    if (d <= settings.snapDistance && d < distance) {
      best = candidate
      distance = d
    }
  }
  for (const shape of shapes) {
    if (shape.id === exclude) continue
    if (settings.snapToVertices) shape.vertices.forEach(consider)
    for (const [a, b] of sides(shape)) {
      if (settings.snapToMidpoints) consider({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
      if (settings.snapToEdges) {
        const dx = b.x - a.x,
          dy = b.y - a.y
        const t = Math.max(
          0,
          Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)),
        )
        consider({ x: a.x + t * dx, y: a.y + t * dy })
      }
    }
  }
  const step = settings.gridStep
  if (settings.snapToGrid && step > 0)
    consider({ x: Math.round(point.x / step) * step, y: Math.round(point.y / step) * step })
  return best
}
