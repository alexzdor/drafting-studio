import { MarksPanel } from './MarksPanel'
import { ShapeView } from '../../rendering/svg/ShapeView'
import { pixelsPerUnit } from '../../rendering/viewport/viewport'
import { Commands } from '../editing/Commands'
import { expandSelection, paste, type Clipboard } from '../../editing/commands'
import { findSnapPoint } from '../../geometry/snap'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { MAX_SHAPES } from '../../config/constants'
import { buildShape, rebuildShape, shapeTemplates } from '../../geometry/shapeGeometry'
import { worldToScreen, type Viewport } from '../../rendering/viewport/viewport'
import { useEditor } from '../../state/useEditor'
import type { Point, Shape, ShapeType } from '../../types/geometry'
import { Workspace } from '../workspace/Workspace'
import { ShapePropertiesPanel } from './ShapePropertiesPanel'

type BuildDraft = { type: ShapeType; points: Point[]; cursor?: Point }
type VertexDrag = { pointerId: number; shape: Shape; index: number; origin: Point; start: Point }

export function ShapeEditor() {
  const { state, dispatch } = useEditor()
  const { elements } = state.project
  const selected = elements.find(shape => shape.id === state.selection.elementIds[0])
  const [draft, setDraft] = useState<BuildDraft>()
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState<Shape>()
  const drag = useRef<VertexDrag | null>(null)

  useEffect(() => {
    if (!draft) return
    function onEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setDraft(undefined)
      setMessage('')
      dispatch({ type: 'SET_TOOL', tool: 'select' })
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [Boolean(draft), dispatch])

  const [boxMode, setBoxMode] = useState(false)
  const [box, setBox] = useState<{start:Point; end:Point}>()
  const [snapGuide, setSnapGuide] = useState<Point>()
  const inView = useRef<(p: Point) => boolean>(() => true)
  const [placement,setPlacement] = useState<{contents:Clipboard; offset:Point; fixed:boolean}>()
  function confirmPaste(){
    if(!placement?.fixed)return
    try {
      const result=paste(state.project,placement.contents,placement.offset)
      if(result.project.elements.some(s=>result.ids.includes(s.id) && !fits(s)))throw Error('Копия выходит за пределы рабочей области.')
      dispatch({type:'COMMIT',project:{...result.project,updatedAt:new Date().toISOString()},ids:result.ids})
      setPlacement(undefined);setMessage('')
    } catch(e){setMessage((e as Error).message)}
  }
  function fits(shape:Shape){
    const r=shape.type==='circle'?shape.properties.radius:0
    return shape.vertices.every(p=>inView.current({x:p.x-r,y:p.y-r}) && inView.current({x:p.x+r,y:p.y+r}))
  }
  useEffect(()=>{
    if(!placement)return
    function key(e:KeyboardEvent){
      if(e.target instanceof Element && e.target.closest('input,textarea,select') || document.querySelector('dialog[open]'))return
      if(e.key==='Escape'){setPlacement(undefined);setMessage('')}
      if(e.key==='Enter' && placement?.fixed){e.preventDefault();confirmPaste()}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  function select(id?: string, toggle = false) {
    dispatch({ type: 'SET_SELECTION', selection: { elementIds: (() => {
      const hits = id ? expandSelection(state.project,[id]) : []
      if (!toggle) return hits
      const old = state.selection.elementIds
      return id && old.includes(id) ? old.filter(k => !hits.includes(k)) : [...new Set([...old,...hits])]
    })(), groupIds: [] } })
  }

  function save(shape: Shape, type: 'ADD_SHAPE' | 'UPDATE_SHAPE') {
    dispatch({ type, shape, updatedAt: new Date().toISOString() })
  }

  function finish(type: ShapeType, points: Point[]) {
    if (elements.length >= MAX_SHAPES) {
      setMessage('На чертеже уже 100 фигур.')
      return
    }
    const shape = buildShape(type, points, crypto.randomUUID())
    if (!shape) {
      setMessage('Фигура вырождена. Проверьте точки построения.')
      return
    }
    if(!fits(shape)){setMessage('Фигура выходит за пределы рабочей области.');return}
    save(shape, 'ADD_SHAPE')
    setDraft(undefined)
    setMessage('')
  }

  function onPointer(
    phase: 'down' | 'move' | 'up' | 'cancel',
    point: Point,
    event: PointerEvent<SVGSVGElement>,
  ) {
    if(placement){
      const first=placement.contents.shapes[0].vertices[0]
      if(phase==='down' || (phase==='move' && !placement.fixed))
        setPlacement({...placement,offset:{x:point.x-first.x,y:point.y-first.y},fixed:phase==='down'})
      return
    }
    if (!draft && (box || ((boxMode || event.shiftKey) && phase === 'down' && event.target === event.currentTarget))) {
      if (phase === 'down') { event.currentTarget.setPointerCapture(event.pointerId); setBox({start: point, end:point}) }
      if (phase === 'move' && box) setBox({...box,end:point})
      if (phase === 'up' && box) {
        const a = box.start, b = point
        const hits = elements.filter(s => s.vertices.every(p => {
          const r = s.type === 'circle' ? s.properties.radius : 0
          return p.x-r >= Math.min(a.x,b.x) && p.x+r <= Math.max(a.x,b.x) && p.y-r >= Math.min(a.y,b.y) && p.y+r <= Math.max(a.y,b.y)
        }))
        dispatch({type:'SET_SELECTION',selection:{elementIds:expandSelection(state.project,hits.map(s => s.id)),groupIds:[]}})
      }
      if (phase === 'up' || phase === 'cancel') setBox(undefined)
      return
    }
    const active = drag.current
    if (active) {
      if (event.pointerId !== active.pointerId || phase === 'down') return
      if (phase !== 'move') {
        drag.current = null
        setPreview(undefined)
        setSnapGuide(undefined)
      }
      if (phase === 'cancel') return

      const vertices = active.shape.vertices.map((vertex, index) => index === active.index
        ? { x: active.origin.x + point.x - active.start.x, y: active.origin.y + point.y - active.start.y }
        : vertex)
      const desired = vertices[active.index]
      const target = findSnapPoint(desired, active.shape.snapping ?? state.project.settings.snapping, elements, active.shape.id)
      vertices[active.index] = target
      if (phase === 'move') setSnapGuide(target !== desired ? target : undefined)
      const shape = inView.current(target) ? rebuildShape(active.shape, vertices) : null
      if (phase === 'move') setPreview(shape ?? undefined)
      else if (!shape) setMessage('Вершину нельзя переместить в эту точку.')
      else if (point.x !== active.start.x || point.y !== active.start.y) save(shape, 'UPDATE_SHAPE')
      return
    }

    if (draft) {
      if (phase === 'move') setDraft({ ...draft, cursor: point })
      if (phase !== 'down' || event.button !== 0) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX >= rect.right
        || event.clientY < rect.top || event.clientY >= rect.bottom) return
      const points = [...draft.points, point]
      if (draft.type !== 'polygon' && points.length === shapeTemplates[draft.type].steps.length) {
        finish(draft.type, points)
      } else {
        setMessage('')
        setDraft({ ...draft, points })
      }
      return
    }

    if (phase !== 'down' || event.button !== 0 || !(event.target instanceof Element)) return
    setMessage('')
    const marker = event.target.closest('[data-vertex-index]')
    if (marker && selected) {
      const index = Number(marker.getAttribute('data-vertex-index'))
      const origin = selected.vertices[index]
      if (origin) {
        drag.current = { pointerId: event.pointerId, shape: selected, index, origin, start: point }
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return
    }
    select(event.target.closest('[data-element-id]')?.getAttribute('data-element-id') ?? undefined, event.ctrlKey || event.metaKey || event.shiftKey)
  }

  function renderOverlay(viewport: Viewport) {
    if(placement){
      const k=pixelsPerUnit(viewport.scale)
      const origin=worldToScreen(placement.offset,viewport)
      return <g pointerEvents="none" opacity={0.45} color="#2357aa" transform={`translate(${origin.x} ${origin.y}) scale(${k} ${-k})`}>
        {placement.contents.shapes.map(s=><ShapeView key={s.id} shape={s} scale={viewport.scale}/>)}</g>
    }
    if (draft) {
      const points = draft.points.map(point => worldToScreen(point, viewport))
      const cursor = draft.cursor && worldToScreen(draft.cursor, viewport)
      const [first] = points
      const previewPoints = cursor ? [...points, cursor] : points
      return (
        <g className="build-preview" pointerEvents="none" aria-hidden="true">
          {draft.type === 'circle' && first && cursor
            ? <circle cx={first.x} cy={first.y} r={Math.hypot(cursor.x - first.x, cursor.y - first.y)} />
            : <polyline points={previewPoints.map(({ x, y }) => `${x},${y}`).join(' ')} />}
          {points.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r={3} />)}
        </g>
      )
    }
    const corner = box && worldToScreen(box.start, viewport)
    const end = box && worldToScreen(box.end, viewport)
    const guide = snapGuide && worldToScreen(snapGuide, viewport)
    return <g>{corner && end && <rect pointerEvents="none" fill="#3377ee22" stroke="#286bd0" x={Math.min(corner.x,end.x)} y={Math.min(corner.y,end.y)}
      width={Math.abs(end.x-corner.x)} height={Math.abs(end.y-corner.y)}/>}
      {guide && <circle pointerEvents="none" cx={guide.x} cy={guide.y} r={9} fill="none" stroke="#df7700"/>}
      {state.selection.elementIds.length === 1 && (preview ?? selected)?.vertices.map((point, index) => {
      const { x, y } = worldToScreen(point, viewport)
      return <circle key={index} cx={x} cy={y} r={6} className="vertex-handle" data-vertex-index={index} />
    })}</g>
  }

  return (
    <div className="shape-editor">
      <aside className="editor-panel">
        <h2>Фигуры</h2>
        <div className="shape-templates">
          {(Object.keys(shapeTemplates) as ShapeType[]).map(type => (
            <button key={type} type="button" aria-pressed={draft?.type === type} onClick={() => {
              setMessage('')
              select()
              dispatch({ type: 'SET_TOOL', tool: type })
              setPlacement(undefined)
              setDraft({ type, points: [] })
            }}>{shapeTemplates[type].label}</button>
          ))}
        </div>
        <p>Фигур: {elements.length} / {MAX_SHAPES}</p>
        {draft && (
          <div>
            <p role="status">{draft.type === 'polygon'
              ? `Укажите вершину ${draft.points.length + 1}. Для завершения нужны хотя бы три вершины.`
              : `Шаг ${draft.points.length + 1} из ${shapeTemplates[draft.type].steps.length}: ${shapeTemplates[draft.type].steps[draft.points.length]}.`}</p>
            {draft.type === 'polygon' && <button type="button" disabled={draft.points.length < 3}
              onClick={() => finish(draft.type, draft.points)}>Завершить</button>}
            <button type="button" onClick={() => {
              setDraft(undefined)
              setMessage('')
              dispatch({ type: 'SET_TOOL', tool: 'select' })
            }}>Отмена (Esc)</button>
          </div>
        )}
        <Commands box={boxMode} setBox={setBoxMode} startPaste={contents=>{setDraft(undefined);setPlacement({contents,offset:{x:5,y:-5},fixed:false});setMessage('')}}/>
        {placement && <div><p>Щёлкните в рабочей области для размещения копии.</p>
          <button disabled={!placement.fixed} onClick={confirmPaste}>Подтвердить вставку</button>
          <button onClick={()=>setPlacement(undefined)}>Отменить вставку</button></div>}
        {message && <p role="alert">{message}</p>}
      </aside>

      <Workspace onBounds={fn => { inView.current = fn }} panEnabled={!draft && !boxMode && !placement} onWorkspacePointer={onPointer} renderOverlay={renderOverlay} previewShape={preview} />

      <aside className="editor-panel">
        <h2>Свойства</h2>
        {selected && !draft && state.selection.elementIds.length===1 && <MarksPanel key={selected.id} shape={selected} apply={s => save(s, 'UPDATE_SHAPE')}/>}
        {selected && !draft && state.selection.elementIds.length === 1
          ? <ShapePropertiesPanel key={JSON.stringify(selected)} shape={selected} preview={preview}
              onApply={shape => save(shape, 'UPDATE_SHAPE')} />
          : <p>{state.selection.elementIds.length>1 ? 'Выбрано фигур: '+state.selection.elementIds.length : 'Выберите фигуру на рабочей области.'}</p>}
      </aside>
    </div>
  )
}
