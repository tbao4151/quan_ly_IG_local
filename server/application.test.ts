// @vitest-environment node
import { it, expect, vi } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { application } from './application'
import { createDefaultSettings } from '@/domain/settingsRules'
import { Storage } from './storage'
import { Reminders } from './reminders'
import { mapSheetRows } from '@/domain/sheetMapping'
import type { Conversation } from '@/types'

it('migrates, saves settings, streams events and shuts down without launching third-party pages', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'flower-api-'))
  const options = {
    port: 5293,
    control: randomUUID(),
    directory,
    root: 'dist',
    log: vi.fn(),
    grid: { read: vi.fn(async () => ({})), write: vi.fn() },
  }
  const service = application(options)
  const base = 'http://127.0.0.1:' + options.port
  const headers = {
    Origin: base,
    'Sec-Fetch-Site': 'same-origin',
    'Content-Type': 'application/json',
    'X-Flower': 'bootstrap',
  }
  const post = (url: string, data: unknown = {}) =>
    fetch(base + url, { method: 'POST', headers, body: JSON.stringify(data) })
  await service.app.listen({ host: '127.0.0.1', port: options.port })
  try {
    headers['X-Flower'] = (await (await post('/session')).json()).capability
    const stream = (await post('/events')).body!.pipeThrough(new TextDecoderStream()).getReader()
    expect((await stream.read()).value).toContain('snapshot')
    const settings = { ...service.snapshot().settings, theme: 'dark' }
    expect((await post('/settings', settings)).status).toBe(200)
    expect((await stream.read()).value).toContain('settings.updated')
    expect(
      (
        await service.app.inject({
          url: '/command',
          method: 'POST',
          headers: { ...headers, host: '127.0.0.1:5293' },
          payload: { selector: 'rm', image: 'x'.repeat(4250001) },
        })
      ).statusCode,
    ).toBe(413)
    expect((await post('/order', { range: 'A4', value: 'X' })).status).toBe(400)
    expect((await post('/settings', { ...settings, instagramAccount: '../bad' })).status).toBe(400)
    expect((await post('/settings', { ...settings, speech: { ...settings.speech, rate: 99 } })).status).toBe(400)
    expect(options.grid.write).not.toHaveBeenCalled()
    expect(options.log).not.toHaveBeenCalled()
    await stream.cancel()
  } finally {
    await service.stop()
  }
  const reopened = application(options)
  expect(reopened.snapshot().settings.theme).toBe('dark')
  await reopened.stop()
})
it('persists deduplication across restart, ignores cancelled and expired jobs, and never stores message text', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'flower-reminders-')), 'test.sqlite')
  let db = new Storage(path)
  const now = new Date('2027-01-01T12:00:00+07:00')
  const settings = createDefaultSettings()
  const incoming: Conversation = {
    id: '1',
    folder: 'primary',
    instagramUrl: '',
    unread: false,
    seenAt: new Date(now.getTime() - 300000).toISOString(),
    lastMessageAt: '',
    lastMessagePreview: 'private',
    lastMessageDirection: 'incoming',
    displayName: 'Test',
  }
  const [order] = mapSheetRows([{ rowNumber: 3, cells: { F: '1', H: 'Test', J: '01/01/2027', K: '12:15' } }])
  order.version = 'verified'
  const notify = vi.fn()
  const engine = new Reminders(db, notify, () => settings)
  engine.incoming(incoming, 'key', [order], {})
  engine.tick(now, [order], [incoming], {})
  engine.tick(now, [order], [incoming], {})
  expect(
    db
      .history()
      .map((n) => n.type)
      .sort(),
  ).toEqual(['delivery_reminder', 'ordered_message', 'unanswered'])
  expect(JSON.stringify(db.history())).not.toContain('private')
  db.updateAlerts([], true)
  db.close()
  db = new Storage(path)
  const again = new Reminders(db, notify, () => settings)
  again.incoming(incoming, 'key', [order], {})
  again.tick(now, [order], [incoming], {})
  again.tick(
    new Date('2027-01-01T12:10:00+07:00'),
    [{ ...order, status: 'Đã hủy' }],
    [{ ...incoming, lastMessageDirection: 'outgoing' }],
    {},
  )
  again.tick(new Date('2027-01-01T13:00:00+07:00'), [order], [], {})
  expect(db.history()).toHaveLength(0)
  expect(notify).toHaveBeenCalledTimes(3)
  db.close()
})
