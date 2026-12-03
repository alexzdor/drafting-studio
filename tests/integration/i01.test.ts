import { expect, it } from 'vitest'
import { createEditorState, createEmptyProject } from '../../src/state/editorReducer'
it('И01 factory → editor state', () => {
  const p = createEmptyProject(),
    s = createEditorState(p)
  expect(s.project.elements).toEqual([])
  expect(s.tool).toBe('select')
  expect(s.dirty).toBe(false)
})
