import { anchorIndex, anchorKind, angleRays } from '../../annotations/annotations'
import { sides } from '../../geometry/snap'
import type { Shape } from '../../types/geometry'
import type { Annotation } from '../../types/annotation'
import type { AnnotationText } from './annotationText'

export function AnnotationView({ s, a, unit, text }: {
  s: Shape; a: Annotation; unit: number; text?: AnnotationText
}) {
  const i = anchorIndex(s, a),
    kind = anchorKind(a)
  const edge = sides(s)[i],
    v = s.vertices[i]
  if (!v) return null
  const p =
    kind === 'side' && edge ? { x: (edge[0].x + edge[1].x) / 2, y: (edge[0].y + edge[1].y) / 2 } : v
  const size = 1 / unit
  if (a.type === 'label' || a.type === 'length' || a.type === 'angle') {
    if (!text) return null
    return (
      <text
        transform={`translate(${text.position.x} ${text.position.y}) scale(${size} ${-size})`}
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontFamily="sans-serif"
        fontSize={text.fontSize}
      >
        {text.text}
      </text>
    )
  }
  if (kind === 'angle') {
    const rays = angleRays(s, i)
    if (!rays) return null
    const [u, c, w] = rays
    const start = Math.atan2(u.y - c.y, u.x - c.x),
      end = Math.atan2(w.y - c.y, w.x - c.x)
    const x = Math.cos(start),
      y = Math.sin(start),
      ex = Math.cos(end),
      ey = Math.sin(end)
    const rayLength = Math.min(Math.hypot(u.x - c.x, u.y - c.y), Math.hypot(w.x - c.x, w.y - c.y)) * unit
    if (a.type === 'right_angle') {
      const side = Math.min(14, rayLength * 0.8)
      return (
        <path
          d={`M${side * x},${side * y} l${side * ex},${side * ey} l${-side * x},${-side * y}`}
          transform={`translate(${c.x} ${c.y}) scale(${size})`}
          fill="none"
          stroke="currentColor"
        />
      )
    }
    const count = Number(a.value)
    const markScale = Math.min(1, rayLength / (16 + 5 * (count - 1) + 2))
    const sweep = x * ey - y * ex > 0 ? 1 : 0
    return (
      <g transform={`translate(${c.x} ${c.y}) scale(${size})`} fill="none" stroke="currentColor">
        {Array.from({ length: count }, (_, j) => {
          const r = (16 + 5 * j) * markScale
          return <path key={j} d={`M${r * x},${r * y} A${r},${r} 0 0 ${sweep} ${r * ex},${r * ey}`} />
        })}
      </g>
    )
  }
  if (!edge) return null
  const direction = (Math.atan2(edge[1].y - edge[0].y, edge[1].x - edge[0].x) * 180) / Math.PI
  return (
    <g
      transform={`translate(${p.x} ${p.y}) rotate(${direction}) scale(${size})`}
      stroke="currentColor"
      fill="none"
    >
      {Array.from({ length: Number(a.value) }, (_, j) => {
        const offset = 4 * (j - (Number(a.value) - 1) / 2)
        return (
          <path
            key={j}
            transform={`translate(${offset} 0)`}
            d={a.type === 'parallel_mark' ? 'M-3 -4 L1 0 L-3 4' : 'M-2 -5 L2 5'}
          />
        )
      })}
    </g>
  )
}
