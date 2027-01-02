// @vitest-environment node
import { expect, it } from 'vitest'
import { NavigationTrace, navigationIssue } from './navigationTrace'
import { LatestNavigation } from './navigation'

it('diagnoses a missing header without logging customer details, raw IDs or the command key', () => {
  const state = { visible: true, focused: false, account: 'private', blocked: false, recognized: true,
    thread: '123456789', selectedRow: 'view:private', rows: [], messages: [] }
  const trace = new NavigationTrace({ id: 'view:private', key: 'private', source: 'primary', version: 'private' })
  const reason = navigationIssue(state, true, undefined, 'private', true)
  expect(reason).toBe('IG_HEADER_MISSING')
  expect(navigationIssue(state, false, undefined, 'private', true)).toBe('IG_PAGE_CHANGED')
  expect(navigationIssue(state, true, '456', 'private', true)).toBe('IG_THREAD_MISMATCH')
  const report = trace.report(1, 2, 1, state, undefined, false, reason)
  expect(report.requested).toBe(report.selectedRow)
  expect(JSON.stringify(report)).not.toMatch(/private|123456789/)
})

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
