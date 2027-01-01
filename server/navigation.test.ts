// @vitest-environment node
import { expect, it } from 'vitest'
import { LatestNavigation } from './navigation'

it('keeps only the last queued click while an earlier Playwright call is settling', async () => {
  const queue = new LatestNavigation()
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const calls: string[] = []
  const open = (id: string) => queue.run(async current => {
    calls.push(id)
    await gate
    current()
    return id
  })
  const results = Promise.allSettled(['A', 'B', 'C'].map(open))
  release()
  expect((await results).map(r => r.status)).toEqual(['rejected', 'rejected', 'fulfilled'])
  expect(calls).toEqual(['A', 'C'])
  expect(queue.busy).toBe(false)
})
