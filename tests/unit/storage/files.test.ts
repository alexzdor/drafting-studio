// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { createEmptyProject } from '../../../src/state/editorReducer'
import {
  saveDrawing,
  deleteDrawing,
  renameDrawing,
  listDrawings,
  openDrawing,
  writeKeys,
} from '../../../src/storage/drawingsRepository'
import { parseProject, serializeProject, validateProject } from '../../../src/storage/projectSchema'
const p = createEmptyProject('Тест')
beforeEach(() => localStorage.clear())
it('Ю06 accepts version 1 and round-trips the current schema', () => {
  expect(validateProject({ ...p, version: 1 })).toEqual(p)
  expect(parseProject(serializeProject(p))).toEqual(p)
})
it('stores, updates, renames and deletes without affecting other projects', () => {
  const other = createEmptyProject('Другой')
  for (const entry of [p, other, p]) saveDrawing(localStorage, entry)
  expect(listDrawings(localStorage)).toHaveLength(2)
  renameDrawing(localStorage, p.projectId, 'Новое имя')
  expect(openDrawing(localStorage, p.projectId).projectName).toBe('Новое имя')
  deleteDrawing(localStorage, p.projectId)
  expect(listDrawings(localStorage).map((v) => v.projectId)).toEqual([other.projectId])
})
it.each([
  ['malformed', '{"version":'],
  ['future', JSON.stringify({ ...p, version: 999 })],
  ['limit', JSON.stringify({ ...p, elements: Array(101).fill({}) })],
  ['reference', JSON.stringify({ ...p, groups: [{ id: 'g', name: 'g', elementIds: ['x', 'y'] }] })],
  ['name', JSON.stringify({ ...p, projectName: ' ' })],
  ['scale', JSON.stringify({ ...p, settings: { ...p.settings, scale: 0 } })],
])('Ю06а rejects %s', (_, v) => expect(() => parseProject(v)).toThrow())
it('rolls back earlier writes if the catalog write fails', () => {
  const data = new Map<string, string>([['a', 'old']])
  const db = {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === 'b') throw Error('quota')
      data.set(k, v)
    },
    removeItem: (k: string) => data.delete(k),
  } as Storage
  expect(() => writeKeys(db, { a: 'new', b: 'new' })).toThrow()
  expect([...data]).toEqual([['a', 'old']])
})
it('checks the published manual fixtures, including both boundaries', async () => {
  const { readFileSync } = await import('node:fs')
  const { resolve } = await import('node:path')
  const fixture = (name: string) => readFileSync(resolve('tests/fixtures', name + '.chm.json'), 'utf8')
  for (const n of [99, 100]) expect(parseProject(fixture('limit-' + n)).elements).toHaveLength(n)
  expect(() => parseProject(fixture('limit-101'))).toThrow('100')
  expect(parseProject(fixture('legacy-v1')).version).toBe(2)
  expect(parseProject(fixture('demo')).elements).toHaveLength(3)
  for (const name of ['broken', 'unsupported']) expect(() => parseProject(fixture(name))).toThrow()
})
