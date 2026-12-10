import { MAX_SHAPES } from '../config/constants'
import { rebuildShape } from '../geometry/shapeGeometry'
import type { Group, Point, Shape } from '../types/geometry'
import type { Project } from '../types/project'

export type Transform = { dx: number; dy: number; degrees: number; factor: number; pivot?: Point }

function selectionCenter(shapes: Shape[]): Point {
  let left = Infinity
  let right = -Infinity
  let bottom = Infinity
  let top = -Infinity
  for (const shape of shapes) {
    const radius = shape.type === 'circle' ? shape.properties.radius : 0
    for (const point of shape.vertices) {
      left = Math.min(left, point.x - radius)
      right = Math.max(right, point.x + radius)
      bottom = Math.min(bottom, point.y - radius)
      top = Math.max(top, point.y + radius)
    }
  }
  return { x: left / 2 + right / 2, y: bottom / 2 + top / 2 }
}

export function transformShapes(shapes: Shape[], t: Transform): Shape[] {
  if (!shapes.length) return []
  const pivot = t.pivot ?? selectionCenter(shapes)
  if (![t.dx, t.dy, t.degrees, t.factor, pivot.x, pivot.y].every(Number.isFinite) || t.factor <= 0)
    throw Error('Введите конечные числа и положительный масштаб.')
  const rad = (t.degrees * Math.PI) / 180
  return shapes.map((shape) => {
    const vertices = shape.vertices.map((p) => {
      const x = (p.x - pivot.x) * t.factor,
        y = (p.y - pivot.y) * t.factor
      return {
        x: pivot.x + t.dx + x * Math.cos(rad) - y * Math.sin(rad),
        y: pivot.y + t.dy + x * Math.sin(rad) + y * Math.cos(rad),
      }
    })
    const changed = rebuildShape(
      shape,
      vertices,
      shape.type === 'circle' ? shape.properties.radius * t.factor : undefined,
    )
    if (!changed) throw Error('Преобразование вырождает фигуру.')
    return {
      ...changed,
      annotations: changed.annotations.map((a) =>
        a.type === 'label' ? { ...a, fontScale: (a.fontScale ?? 1) * t.factor } : a,
      ),
    }
  })
}
export function expandSelection(project: Project, ids: string[]) {
  const members = new Set(ids)
  for (const group of project.groups)
    if (group.elementIds.some((id) => members.has(id))) group.elementIds.forEach((id) => members.add(id))
  return [...members]
}
export function deleteShapes(project: Project, ids: string[]): Project {
  return {
    ...project,
    elements: project.elements.filter((s) => !ids.includes(s.id)),
    groups: project.groups
      .map((g) => ({ ...g, elementIds: g.elementIds.filter((id) => !ids.includes(id)) }))
      .filter((g) => g.elementIds.length >= 2),
  }
}
export function groupShapes(project: Project, ids: string[], id: string): Project {
  const selected = project.elements.filter((s) => ids.includes(s.id))
  if (selected.length < 2) throw Error('Выберите минимум две фигуры.')
  const remaining = deleteShapes(project, ids).groups
  return {
    ...project,
    groups: [...remaining, { id, name: 'Группа', elementIds: selected.map((s) => s.id) }],
  }
}
export type Clipboard = { shapes: Shape[]; groups: Group[] }
export function paste(
  project: Project,
  contents: Clipboard,
  offset: Point,
): { project: Project; ids: string[] } {
  if (!contents.shapes.length || project.elements.length + contents.shapes.length > MAX_SHAPES)
    throw Error('Вставка невозможна. Лимит — 100 фигур.')
  const ids = new Map(contents.shapes.map((s) => [s.id, crypto.randomUUID()]))
  const shapes = transformShapes(contents.shapes, {
    dx: offset.x,
    dy: offset.y,
    degrees: 0,
    factor: 1,
    pivot: { x: 0, y: 0 },
  })
  const copies = shapes.map((s) => {
    const id = ids.get(s.id)!
    return {
      ...s,
      id,
      annotations: s.annotations.map((a) => ({ ...a, id: crypto.randomUUID(), targetId: id })),
    }
  })
  const groups = contents.groups.map((g) => ({
    ...g,
    id: crypto.randomUUID(),
    elementIds: g.elementIds.map((id) => ids.get(id)!),
  }))
  return {
    project: {
      ...project,
      elements: [...project.elements, ...copies],
      groups: [...project.groups, ...groups],
    },
    ids: [...ids.values()],
  }
}
