import { renderToStaticMarkup } from 'react-dom/server'
import { ShapeView } from '../rendering/svg/ShapeView'
import { AnnotationView } from '../rendering/svg/AnnotationView'
import { layoutAnnotationText } from '../rendering/svg/annotationText'
import type { Project } from '../types/project'
import { pixelsPerUnit } from '../rendering/viewport/viewport'

export const PNG_SIZE = { width: 1920, height: 1080 } as const
export function exportSvg(p: Project): string {
  const { width, height } = PNG_SIZE
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  let pad = 32
  for (const shape of p.elements) {
    const r = shape.type === 'circle' ? shape.properties.radius : 0
    for (const v of shape.vertices) {
      left = Math.min(left, v.x - r)
      right = Math.max(right, v.x + r)
      bottom = Math.min(bottom, v.y - r)
      top = Math.max(top, v.y + r)
    }
    for (const a of shape.annotations)
      if (a.type === 'label') pad = Math.max(pad, 20 + a.value.length * 14 * (a.fontScale ?? 1))
  }
  if (!p.elements.length) {
    left = right = top = bottom = 0
  }
  const margin = Math.min(pad, width * 0.4, height * 0.4)
  const unit = Math.min(
    (width - 2 * margin) / Math.max(1, right - left),
    (height - 2 * margin) / Math.max(1, top - bottom),
    pixelsPerUnit(500),
  )
  const scale = (unit * 100) / pixelsPerUnit(100)
  const x = width / 2 - ((right + left) * unit) / 2,
    y = height / 2 + ((top + bottom) * unit) / 2
  const text = layoutAnnotationText(p.elements, { scale, origin: { x, y } }, PNG_SIZE)
  return renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      color="#17233a"
    >
      <rect width={width} height={height} fill="white" />
      <g transform={`translate(${x} ${y}) scale(${unit} ${-unit})`}>
        {p.elements.map((s) => (
          <g key={s.id}>
            <ShapeView shape={s} scale={scale} />
            {s.annotations.map((a) => (
              <AnnotationView key={a.id} s={s} a={a} unit={unit} text={text.get(a.id)} />
            ))}
          </g>
        ))}
      </g>
    </svg>,
  )
}
export async function exportPng(p: Project): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([exportSvg(p)], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = PNG_SIZE.width
    canvas.height = PNG_SIZE.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Браузер не предоставляет Canvas 2D.')
    ctx.drawImage(img, 0, 0)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Не удалось создать PNG.'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
