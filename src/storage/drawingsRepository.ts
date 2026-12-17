import { STORAGE_KEYS as K } from '../config/storageKeys'
import type { DrawingListItem, Project } from '../types/project'
import { parseProject, projectName, serializeProject } from './projectSchema'

const bodyKey = (id: string) => 'chm.drawing.' + id
export function listDrawings(db: Storage): DrawingListItem[] {
  const list = JSON.parse(db.getItem(K.drawings) ?? '[]') as DrawingListItem[]
  if (
    !Array.isArray(list) ||
    list.some((v) => !v || typeof v.projectId !== 'string' || typeof v.updatedAt !== 'string')
  )
    throw Error('Каталог чертежей повреждён.')
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
// Roll back earlier keys if the browser rejects a later write (for example quota).
export function writeKeys(db: Storage, changes: Record<string, string | null>) {
  const done: Array<[string, string | null]> = []
  try {
    for (const [k, v] of Object.entries(changes)) {
      const old = db.getItem(k)
      if (v === old) continue
      if (v === null) db.removeItem(k)
      else db.setItem(k, v)
      done.push([k, old])
    }
  } catch {
    for (const [k, v] of done.reverse()) {
      if (v === null) db.removeItem(k)
      else db.setItem(k, v)
    }
    throw Error('Не удалось записать данные в хранилище браузера.')
  }
}
export function metadata(p: Project, isAutosaved: boolean): DrawingListItem {
  return {
    projectId: p.projectId,
    projectName: p.projectName,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    elementCount: p.elements.length,
    isAutosaved,
  }
}
export function openDrawing(db: Storage, id: string) {
  const body = db.getItem('chm.recovery.' + id) ?? db.getItem(bodyKey(id))
  if (body) return parseProject(body)
  const auto = db.getItem(K.autosave)
  if (auto) {
    const p = parseProject(auto)
    if (p.projectId === id) return p
  }
  throw Error('Локальная копия отсутствует. Откройте скачанный JSON.')
}
export function saveDrawing(db: Storage, p: Project) {
  const body = serializeProject(p)
  const items = listDrawings(db).filter((v) => v.projectId !== p.projectId)
  const changes: Record<string, string | null> = {
    [bodyKey(p.projectId)]: body,
    ['chm.recovery.' + p.projectId]: null,
    [K.drawings]: JSON.stringify([...items, metadata(p, false)]),
  }
  if (isAuto(db, p.projectId)) {
    changes[K.autosave] = null
    changes[K.autosaveTimestamp] = null
  }
  writeKeys(db, changes)
}
export function isAuto(db: Storage, id: string) {
  try {
    return JSON.parse(db.getItem(K.autosave) ?? 'null')?.projectId === id
  } catch {
    return false
  }
}
export function renameDrawing(db: Storage, id: string, name: string) {
  const p = {
    ...openDrawing(db, id),
    projectName: projectName(name),
    updatedAt: new Date().toISOString(),
  }
  const items = listDrawings(db)
  const changes: Record<string, string | null> = {
    [K.drawings]: JSON.stringify(
      items.map((v) => (v.projectId === id ? metadata(p, v.isAutosaved) : v)),
    ),
  }
  for (const key of [bodyKey(id), 'chm.recovery.' + id]) {
    const raw = db.getItem(key)
    if (raw)
      changes[key] = serializeProject({
        ...parseProject(raw),
        projectName: p.projectName,
        updatedAt: p.updatedAt,
      })
  }
  if (isAuto(db, id)) {
    const a = parseProject(db.getItem(K.autosave)!)
    changes[K.autosave] = serializeProject({ ...a, projectName: p.projectName, updatedAt: p.updatedAt })
  }
  writeKeys(db, changes)
  return p
}
export function deleteDrawing(db: Storage, id: string) {
  const changes: Record<string, string | null> = {
    [bodyKey(id)]: null,
    ['chm.recovery.' + id]: null,
    [K.drawings]: JSON.stringify(listDrawings(db).filter((v) => v.projectId !== id)),
  }
  if (isAuto(db, id)) {
    changes[K.autosave] = null
    changes[K.autosaveTimestamp] = null
  }
  writeKeys(db, changes)
}
