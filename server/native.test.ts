// @vitest-environment node
import { expect, it } from 'vitest'
import { NativeWindow, placement } from './native'

const valid = { mode: 'place', x: 250, y: 60, width: 730, height: 600, viewportWidth: 1200, viewportHeight: 700 }

it('permits only bounded panel geometry, never process handles or shell input', () => {
  expect(placement.safeParse(valid).success).toBe(true)
  for (const bad of [{ x: -1 }, { y: 1.5 }, { width: 1600 }, { height: 0 }, { pid: 1 }, { hwnd: 1 },
    { mode: 'focus' }, { y: '1\n2' }, { mode: 'detach', command: 'exit' }]) {
    expect(placement.safeParse({ ...valid, ...bad }).success).toBe(false)
  }
})
it('never spawns a helper before the Agent is ready or in separate mode', async () => {
  const box = placement.parse(valid)
  expect(await new NativeWindow().update(box, false)).toBe('opening')
  expect(await new NativeWindow(true).update(box, true)).toBe('separate')
})
