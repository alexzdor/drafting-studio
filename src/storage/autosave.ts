import { AUTOSAVE_INTERVAL_MS } from '../config/constants'
import { STORAGE_KEYS as K } from '../config/storageKeys'
import type { Project } from '../types/project'
import { metadata, listDrawings, writeKeys } from './drawingsRepository'
import { parseProject, serializeProject } from './projectSchema'

export function readRecovery(db: Storage): Project | null {
  const raw = db.getItem(K.autosave)
  if (raw === null) return null
  const time = db.getItem(K.autosaveTimestamp)
  if (!time || !Number.isFinite(Date.parse(time)))
    throw Error('Некорректная метка времени аварийной копии.')
  return parseProject(raw)
}
export function saveRecovery(db: Storage, p: Project) {
  const body = serializeProject(p)
  const items = listDrawings(db).filter((v) => v.projectId !== p.projectId)
  writeKeys(db, {
    [K.autosave]: body,
    [K.autosaveTimestamp]: new Date().toISOString(),
    [K.drawings]: JSON.stringify([...items, metadata(p, true)]),
    ['chm.recovery.' + p.projectId]: body,
  })
}
export function startAutosave(
  get: () => Project | null,
  save: (p: Project) => void,
  onError: (e: unknown) => void,
) {
  let last: Project | null = null
  const timer = setInterval(() => {
    const next = get()
    if (!next) {
      last = null
      return
    }
    if (next === last) return
    try {
      save(next)
      last = next
    } catch (e) {
      onError(e)
    }
  }, AUTOSAVE_INTERVAL_MS)
  return () => clearInterval(timer)
}
