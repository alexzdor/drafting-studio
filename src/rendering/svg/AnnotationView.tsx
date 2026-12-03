import { anchorIndex, anchorKind, angleRays } from '../../annotations/annotations'
import { sides } from '../../geometry/snap'
import type { Shape } from '../../types/geometry'
import type { Annotation } from '../../types/annotation'

export function AnnotationView({ s, a, unit }: { s: Shape; a: Annotation; unit: number }) {
  const i = anchorIndex(s, a),
    kind = anchorKind(a)
  const edge = sides(s)[i],
    v = s.vertices[i]
  if (!v) return null
  const p =
    kind === 'side' && edge ? { x: (edge[0].x + edge[1].x) / 2, y: (edge[0].y + edge[1].y) / 2 } : v
  const size = 1 / unit
  if (a.type === 'label' || a.type === 'length' || a.type === 'angle') {
    const text = a.type === 'label' ? a.value : a.value.toFixed(2) + (a.type === 'angle' ? '°' : '')
    const offset = a.type === 'label' ? -6 : 16
    return (
      <text
        transform={`translate(${p.x} ${p.y}) scale(${size} ${-size})`}
        x={5}
        y={offset}
        fill="currentColor"
        fontFamily="sans-serif"
        fontSize={14 * (a.fontScale ?? 1)}
      >
        {text}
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
    if (a.type === 'right_angle')
      return (
        <path
          d={`M${9 * x},${9 * y} l${9 * ex},${9 * ey} l${-9 * x},${-9 * y}`}
          transform={`translate(${c.x} ${c.y}) scale(${size})`}
          fill="none"
          stroke="currentColor"
        />
      )
    const sweep = x * ey - y * ex > 0 ? 1 : 0
    return (
      <g transform={`translate(${c.x} ${c.y}) scale(${size})`} fill="none" stroke="currentColor">
        {Array.from({ length: Number(a.value) }, (_, j) => {
          const r = 9 + 3 * j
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
