// @vitest-environment jsdom
import { it, expect, vi } from 'vitest'
import { createEmptyProject } from '../../../src/state/editorReducer'
import { saveRecovery, readRecovery, startAutosave } from '../../../src/storage/autosave'
import { exportSvg } from '../../../src/export/exporter'
import { buildShape } from '../../../src/geometry/shapeGeometry'
import { withMark } from '../../../src/annotations/annotations'
it('Ю07 writes at 60000 ms and skips unchanged intervals', () => {
  vi.useFakeTimers()
  const p = createEmptyProject(),
    save = vi.fn(() => saveRecovery(localStorage, p))
  const stop = startAutosave(
    () => p,
    save,
    (e) => {
      throw e
    },
  )
  try {
    vi.advanceTimersByTime(59999)
    expect(readRecovery(localStorage)).toBeNull()
    vi.advanceTimersByTime(1)
    expect(readRecovery(localStorage)).toEqual(p)
    vi.advanceTimersByTime(60000)
    expect(save).toHaveBeenCalledTimes(1)
  } finally {
    stop()
    vi.useRealTimers()
    localStorage.clear()
  }
})
it('Ю07а exports model geometry and text without interactive controls', () => {
  const s = withMark(
    buildShape(
      'segment',
      [
        { x: 1, y: 2 },
        { x: 4, y: 6 },
      ],
      'line',
    )!,
    'label',
    'vertex',
    0,
    'А',
  )
  const svg = exportSvg({ ...createEmptyProject(), elements: [s] })
  expect(svg).toContain('<line')
  expect(svg).toContain('>А</text>')
  expect(svg).not.toMatch(/data-vertex|grid-layer|build-preview|button/)
})
