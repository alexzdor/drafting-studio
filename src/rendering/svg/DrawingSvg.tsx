import { AnnotationView } from './AnnotationView'
import { layoutAnnotationText } from './annotationText'
import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { Shape } from '../../types/geometry'
import { pixelsPerUnit, type Viewport } from '../viewport/viewport'
import { GridLayer } from './GridLayer'
import { ShapeView } from './ShapeView'

export function DrawingSvg({
  viewport,
  elements,
  grid,
  size,
  overlay, selectedIds = [],
  ...svgProps
}: ComponentPropsWithRef<'svg'> & {
  viewport: Viewport
  elements: Shape[]
  size?: { width: number; height: number }
  grid?: { step: number; width: number; height: number }
  selectedIds?: string[]
  overlay?: ReactNode
}) {
  const factor = pixelsPerUnit(viewport.scale)
  const text = layoutAnnotationText(elements, viewport, size)
  return (
    <svg {...svgProps}>
      {grid && <GridLayer {...grid} viewport={viewport} />}
      <g transform={`translate(${viewport.origin.x} ${viewport.origin.y}) scale(${factor} ${-factor})`}>
        {elements.map((element) => (
          <g key={element.id} data-element-id={element.id} color={selectedIds.includes(element.id) ? "#245cd0" : undefined}>
            <ShapeView shape={element} scale={viewport.scale} />
            {element.type !== 'point' && element.vertices.map((vertex, index) => (
              <circle key={index} cx={vertex.x} cy={vertex.y} r={3 / factor} fill="currentColor" />
            ))}
            {element.annotations.map(a => (
              <AnnotationView key={a.id} s={element} a={a} unit={factor} text={text.get(a.id)} />
            ))}
          </g>
        ))}
      </g>
      {overlay}
    </svg>
  )
}
