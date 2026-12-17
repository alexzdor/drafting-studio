import {
  DEFAULT_GRID_STEP,
  DEFAULT_SCALE,
  DEFAULT_SNAP_DISTANCE,
  PROJECT_VERSION,
  MAX_SHAPES, MAX_HISTORY,
} from '../config/constants'
import { clampScale } from '../rendering/viewport/viewport'
import type { EditorState } from '../types/editor'
import type { Project } from '../types/project'
import type { EditorAction } from './actions'

export function createEmptyProject(projectName = 'Новый чертёж'): Project {
  const timestamp = new Date().toISOString()
  return {
    projectId: `project-${globalThis.crypto.randomUUID()}`,
    projectName,
    version: PROJECT_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
    elements: [],
    groups: [],
    settings: {
      scale: DEFAULT_SCALE,
      gridEnabled: true,
      snapping: {
        enabled: true,
        gridStep: DEFAULT_GRID_STEP,
        snapToGrid: true,
        snapToVertices: true,
        snapToEdges: false,
        snapToMidpoints: false,
        snapDistance: DEFAULT_SNAP_DISTANCE,
      },
    },
  }
}

export function createEditorState(project: Project): EditorState {
  return {
    project,
    tool: 'select',
    selection: { elementIds: [], groupIds: [] },
    history: [],
    historyIndex: -1,
    future: [],
    sessionKey: 0,
    savedProject: project,
    dialog: null,
    dirty: false,
  }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'REPLACE_PROJECT':
      return {
        ...createEditorState(action.project),
        sessionKey: state.sessionKey + 1,
        savedProject: action.recovered ? null : action.project,
        dirty: !!action.recovered,
      }
    case 'SAVED':
      return { ...state, project: action.project, savedProject: action.project, dirty: false }
    case 'SET_TOOL':
      return { ...state, tool: action.tool }
    case 'SET_SELECTION':
      return { ...state, selection: action.selection }
    case 'SET_DIALOG':
      return { ...state, dialog: action.dialog }
    case 'ADD_SHAPE':
    case 'UPDATE_SHAPE': {
      const { elements } = state.project
      const index = elements.findIndex(element => element.id === action.shape.id)
      const adding = action.type === 'ADD_SHAPE'
      if (adding ? index !== -1 || elements.length >= MAX_SHAPES : index === -1) return state
      const project = { ...state.project, updatedAt: action.updatedAt,
        elements: adding ? [...elements, action.shape] : elements.map((e, i) => i === index ? action.shape : e) }
      return { ...commit(state, project, adding ? [action.shape.id] : undefined), tool: adding ? 'select' : state.tool }
    }
    case 'COMMIT':
      return commit(state, action.project, action.ids)
    case 'UNDO':
    case 'REDO': {
      const undo = action.type === 'UNDO'
      const stack = undo ? state.history : state.future
      if (!stack.length) return state
      const project = stack[stack.length - 1]
      const history = undo ? state.history.slice(0,-1) : [...state.history,state.project]
      const future = undo ? [...state.future,state.project] : state.future.slice(0,-1)
      return { ...state, project, history, historyIndex: history.length-1, future, dirty: hasChanges(project,state.savedProject),
        selection: { elementIds: [], groupIds: [] }, tool: 'select' }
    }
    case 'SET_SCALE': {
      if (!Number.isFinite(action.scale)) return state
      const scale = clampScale(action.scale)
      if (scale === state.project.settings.scale) return state
      return { ...state, project: { ...state.project, settings: { ...state.project.settings, scale } } }
    }
  }
}

function commit(state: EditorState, project: Project, ids = state.selection.elementIds): EditorState {
  const history = [...state.history,state.project].slice(-MAX_HISTORY)
  return { ...state, project, history, historyIndex: history.length-1, future: [], dirty: true,
    selection: { elementIds: ids.filter(id => project.elements.some(s => s.id === id)),
      groupIds: project.groups.filter(g => g.elementIds.every(id => ids.includes(id))).map(g => g.id) } }
}

function hasChanges(p: Project, saved: Project | null) {
  if (!saved) return true
  const content = (project: Project) => [project.projectName, project.elements, project.groups,
    project.settings.gridEnabled, project.settings.snapping]
  return JSON.stringify(content(p)) !== JSON.stringify(content(saved))
}
