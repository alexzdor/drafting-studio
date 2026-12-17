import type { DialogId, Selection, Tool } from '../types/editor'
import type { Shape } from '../types/geometry'
import type { Project } from '../types/project'

export type EditorAction =
  | { type: 'REPLACE_PROJECT'; project: Project; recovered?: boolean }
  | { type: 'SET_TOOL'; tool: Tool }
  | { type: 'SET_SELECTION'; selection: Selection }
  | { type: 'SET_DIALOG'; dialog: DialogId }
  | { type: 'SET_SCALE'; scale: number }
  | { type: 'ADD_SHAPE' | 'UPDATE_SHAPE'; shape: Shape; updatedAt: string }
  | { type: 'COMMIT'; project: Project; ids?: string[] }
  | { type: 'UNDO' | 'REDO' }
  | { type: 'SAVED'; project: Project }
