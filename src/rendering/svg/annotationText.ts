import { anchorIndex, anchorKind } from '../../annotations/annotations'
import { sides } from '../../geometry/snap'
import type { Point, Shape } from '../../types/geometry'
import { pixelsPerUnit, screenToWorld, worldToScreen, type Viewport } from '../viewport/viewport'

type Box = { left: number; top: number; right: number; bottom: number }
type DrawingSize = { width: number; height: number }
export type AnnotationText = { position: Point; text: string; fontSize: number }

const directions = Array.from({ length: 8 }, (_, i) => ({
  x: Math.cos(i * Math.PI / 4),
  y: Math.sin(i * Math.PI / 4),
}))
const gaps = [9, 17, 29, 47, 76, 120]

function overlaps(a: Box, b: Box) {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top
}

function contains(box: Box, p: Point) {
  return p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom
}

function crossesBox(box: Box, a: Point, b: Point) {
  if (a.x === b.x)
    return a.x >= box.left && a.x <= box.right && Math.min(a.y, b.y) <= box.bottom && Math.max(a.y, b.y) >= box.top
  const t1 = (box.left - a.x) / (b.x - a.x)
  const t2 = (box.right - a.x) / (b.x - a.x)
  const start = Math.max(0, Math.min(t1, t2))
  const end = Math.min(1, Math.max(t1, t2))
  if (start > end) return false
  const y1 = a.y + start * (b.y - a.y)
  const y2 = a.y + end * (b.y - a.y)
  return Math.min(y1, y2) <= box.bottom && Math.max(y1, y2) >= box.top
}

function insidePolygon(p: Point, edges: [Point, Point][]) {
  let inside = false
  for (const [a, b] of edges) {
    if ((a.y > p.y) !== (b.y > p.y) && p.x < a.x + (b.x - a.x) * (p.y - a.y) / (b.y - a.y))
      inside = !inside
  }
  return inside
}

function circleCrossesBox(box: Box, center: Point, radius: number) {
  const nearest = Math.hypot(
    Math.max(box.left - center.x, center.x - box.right, 0),
    Math.max(box.top - center.y, center.y - box.bottom, 0),
  )
  const farthest = Math.hypot(
    Math.max(Math.abs(box.left - center.x), Math.abs(box.right - center.x)),
    Math.max(Math.abs(box.top - center.y), Math.abs(box.bottom - center.y)),
  )
  return nearest <= radius && farthest >= radius
}

let textContext: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, fontSize: number) {
  if (typeof CanvasRenderingContext2D !== 'undefined') {
    textContext ??= document.createElement('canvas').getContext('2d')
    if (textContext) {
      textContext.font = `${fontSize}px sans-serif`
      const metrics = textContext.measureText(text)
      return Math.max(metrics.width, metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight)
    }
  }
  // The SVG can also be generated without a browser canvas.
  return Array.from(text).length * fontSize * 1.1
}

export function layoutAnnotationText(elements: Shape[], viewport: Viewport, size?: DrawingSize) {
  const layouts = new Map<string, AnnotationText>()
  if (!elements.some(shape => shape.annotations.length)) return layouts

  const unit = pixelsPerUnit(viewport.scale)
  const project = (point: Point) => worldToScreen(point, viewport)
  const geometry = elements.map(shape => {
    const vertices = shape.vertices.map(project)
    const edges = sides(shape).map(([a, b]): [Point, Point] => [project(a), project(b)])
    const radius = shape.type === 'circle' ? shape.properties.radius * unit : 0
    const signedArea = edges.reduce((sum, [a, b]) => sum + a.x * b.y - a.y * b.x, 0)
    return { shape, vertices, edges, radius, signedArea, closed: edges.length >= 3 && edges.length === vertices.length }
  })
  const occupied: Box[] = []

  for (const item of geometry) {
    const { shape, vertices, edges, radius, signedArea, closed } = item
    for (const annotation of shape.annotations) {
      const { type, value } = annotation
      if (type !== 'label' && type !== 'length' && type !== 'angle') continue
      const index = anchorIndex(shape, annotation)
      const kind = anchorKind(annotation)
      const vertex = vertices[index]
      const edge = kind === 'side' ? edges[index] : undefined
      if (!vertex) continue
      const anchor = edge
        ? { x: (edge[0].x + edge[1].x) / 2, y: (edge[0].y + edge[1].y) / 2 }
        : vertex

      let preference = { x: 1, y: -1 }
      if (edge) {
        const [a, b] = edge
        const flip = closed ? Math.sign(signedArea) : b.x >= a.x ? 1 : -1
        preference = { x: (b.y - a.y) * flip, y: (a.x - b.x) * flip }
      } else if (vertices.length > 1) {
        const previous = vertices[index - 1] ?? (closed ? vertices[vertices.length - 1] : undefined)
        const next = vertices[index + 1] ?? (closed ? vertices[0] : undefined)
        preference = { x: 0, y: 0 }
        for (const neighbor of [previous, next]) {
          if (!neighbor) continue
          const length = Math.hypot(anchor.x - neighbor.x, anchor.y - neighbor.y)
          if (length) {
            preference.x += (anchor.x - neighbor.x) / length
            preference.y += (anchor.y - neighbor.y) / length
          }
        }
      }

      const text = type === 'label' ? value : value.toFixed(2) + (type === 'angle' ? '°' : '')
      const fontSize = 14 * (annotation.fontScale ?? 1)
      const halfWidth = textWidth(text, fontSize) / 2 + 5
      const halfHeight = fontSize / 2 + 4
      const preferredDirections = [...directions].sort((a, b) =>
        (b.x - a.x) * preference.x + (b.y - a.y) * preference.y,
      )
      let best: { center: Point; box: Box; score: number } | undefined
      const offsets = radius ? [...gaps.map(gap => radius + gap), ...gaps] : gaps
      search: for (const gap of offsets) {
        for (const direction of preferredDirections) {
          const distance = gap + Math.abs(direction.x) * halfWidth + Math.abs(direction.y) * halfHeight
          const center = { x: anchor.x + direction.x * distance, y: anchor.y + direction.y * distance }
          const box = {
            left: center.x - halfWidth, right: center.x + halfWidth,
            top: center.y - halfHeight, bottom: center.y + halfHeight,
          }
          const outside = size && size.width > 0 && size.height > 0
            ? Math.max(0, -box.left, -box.top, box.right - size.width, box.bottom - size.height)
            : 0
          const onDrawing = geometry.some(other =>
            other.vertices.some(p => contains(box, p)) ||
            other.edges.some(([a, b]) => crossesBox(box, a, b)) ||
            (other.radius > 0 && circleCrossesBox(box, other.vertices[0], other.radius)),
          )
          const onLabel = occupied.some(other => overlaps(box, other))
          const inside = closed && insidePolygon(center, edges)
          const score = outside + 500 * Number(onDrawing) + 250 * Number(onLabel) + 60 * Number(inside)
          if (!best || score < best.score) best = { center, box, score }
          if (score === 0) break search
        }
      }
      if (best) {
        occupied.push(best.box)
        layouts.set(annotation.id, { position: screenToWorld(best.center, viewport), text, fontSize })
      }
    }
  }
  return layouts
}
