import { RecoveryExport } from './ui/files/RecoveryExport'
import { FileMenu } from './ui/files/FileMenu'
import { useState } from 'react'
import { EditorProvider } from './state/EditorContext'
import { createEmptyProject } from './state/editorReducer'
import { useEditor } from './state/useEditor'
import { ShapeEditor } from './ui/shapeEditor/ShapeEditor'

function EditorShell() {
  const { state } = useEditor()

  return (
    <main className="app">
      <header>
        <h1>Чертёжная Мастерская</h1>
        <p>{state.project.projectName}</p>
        <div className="document-actions"><FileMenu/><RecoveryExport/></div>
      </header>
      <ShapeEditor key={state.sessionKey} />
    </main>
  )
}

export default function App() {
  const [initialProject] = useState(createEmptyProject)
  return (
    <EditorProvider initialProject={initialProject}>
      <EditorShell />
    </EditorProvider>
  )
}
