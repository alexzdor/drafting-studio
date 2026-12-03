import { MAX_SHAPES, PROJECT_VERSION } from '../config/constants'
import { buildShape, shapeTemplates } from '../geometry/shapeGeometry'
import { normalizeAnnotation } from '../annotations/annotations'
import type { SnapSettings } from '../types/editor'
import type { Shape, ShapeType } from '../types/geometry'
import type { Project } from '../types/project'
import type { Annotation } from '../types/annotation'

function record(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || !input || Array.isArray(input))
    throw Error('Ожидался объект проекта.')
  return input as Record<string, unknown>
}
function list(input: unknown): unknown[] {
  if (!Array.isArray(input)) throw Error('Ожидался массив элементов проекта.')
  return input
}
function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}
function boolean(v: unknown) {
  if (typeof v !== 'boolean') throw Error('Некорректный переключатель.')
  return v
}
function id(v: unknown) {
  if (typeof v !== 'string' || !v.trim()) throw Error('Отсутствует идентификатор.')
  return v
}
export function projectName(v: unknown) {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > 100)
    throw Error('Название должно содержать от 1 до 100 символов.')
  return v.trim()
}
function date(v: unknown) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(v) || !Number.isFinite(Date.parse(v)))
    throw Error('Некорректная дата.')
  return v
}
function snapSettings(value: unknown, legacy: boolean): SnapSettings {
  const s = record(value)
  if (!finite(s.gridStep) || s.gridStep <= 0 || !finite(s.snapDistance) || s.snapDistance <= 0)
    throw Error('Некорректные параметры привязки.')
  return {
    gridStep: s.gridStep,
    snapDistance: s.snapDistance,
    enabled: boolean(s.enabled),
    snapToGrid: boolean(s.snapToGrid),
    snapToVertices: boolean(s.snapToVertices),
    snapToEdges: boolean(s.snapToEdges),
    snapToMidpoints: boolean(legacy && s.snapToMidpoints === undefined ? false : s.snapToMidpoints),
  }
}
// Geometric properties are derived, but missing, nonnumeric or inconsistent fields signal a corrupt file.
function matches(input: unknown, expected: unknown): boolean {
  if (typeof expected === 'number')
    return finite(input) && Math.abs(input - expected) <= 1e-6 * Math.max(1, Math.abs(expected))
  if (Array.isArray(expected))
    return (
      Array.isArray(input) &&
      input.length === expected.length &&
      expected.every((v, i) => matches(input[i], v))
    )
  if (expected && typeof expected === 'object')
    return Object.entries(expected).every(([k, v]) => matches(record(input)[k], v))
  return input === expected
}
export function validateProject(input: unknown): Project {
  const raw = record(input),
    legacy = raw.version === 1
  if (!legacy && raw.version !== PROJECT_VERSION) throw Error('Неподдерживаемая версия проекта.')
  const elements = list(raw.elements),
    allIds = new Set<string>()
  const unique = (v: unknown) => {
    const k = id(v)
    if (allIds.has(k)) throw Error('Повтор идентификатора.')
    allIds.add(k)
    return k
  }
  if (elements.length > MAX_SHAPES) throw Error('Допустимо не более 100 фигур.')
  const parsed = elements.map((value) => {
    const s = record(value),
      type = s.type as ShapeType
    if (!Object.prototype.hasOwnProperty.call(shapeTemplates, type))
      throw Error('Неизвестный тип фигуры.')
    const pts = list(s.vertices).map((v) => {
      const p = record(v)
      if (!finite(p.x) || !finite(p.y)) throw Error('Некорректные координаты.')
      return { x: p.x, y: p.y }
    })
    const props = record(s.properties)
    if (type === 'circle' && !finite(props.radius)) throw Error('Некорректный радиус.')
    const shape = buildShape(
      type,
      pts,
      unique(s.id),
      [],
      type === 'circle' ? (props.radius as number) : undefined,
    )
    if (!shape || !matches(props, shape.properties))
      throw Error('Некорректная геометрия или параметры фигуры.')
    if (s.snapping !== undefined) shape.snapping = snapSettings(s.snapping, legacy)
    shape.annotations = list(s.annotations).map((value) => {
      const a = record(value)
      unique(a.id)
      if (a.anchor !== undefined && !['vertex', 'angle', 'side'].includes(String(a.anchor)))
        throw Error('Некорректная привязка обозначения.')
      const mark = normalizeAnnotation(shape, a as Annotation)
      if (!mark || !matches(a.value, mark.value)) throw Error('Некорректное обозначение.')
      return mark
    })
    return shape
  })
  const elementIds = new Set(parsed.map((s) => s.id)),
    grouped = new Set<string>()
  const groups = list(raw.groups).map((v) => {
    const g = record(v),
      members = list(g.elementIds).map(id)
    if (members.length < 2) throw Error('В группе должно быть минимум две фигуры.')
    for (const k of members) {
      if (!elementIds.has(k) || grouped.has(k)) throw Error('Некорректная ссылка в группе.')
      grouped.add(k)
    }
    return { id: unique(g.id), name: projectName(g.name), elementIds: members }
  })
  const settings = record(raw.settings)
  if (!finite(settings.scale) || settings.scale < 10 || settings.scale > 500)
    throw Error('Масштаб вне диапазона 10–500%.')
  return {
    projectId: id(raw.projectId),
    projectName: projectName(raw.projectName),
    version: PROJECT_VERSION,
    createdAt: date(raw.createdAt),
    updatedAt: date(raw.updatedAt),
    elements: parsed as Shape[],
    groups,
    settings: {
      scale: settings.scale,
      gridEnabled: boolean(settings.gridEnabled),
      snapping: snapSettings(settings.snapping, legacy),
    },
  }
}
export function parseProject(text: string): Project {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw Error('Повреждённый JSON.')
  }
  return validateProject(data)
}
export const serializeProject = (p: Project) => JSON.stringify(validateProject(p), null, 2)
