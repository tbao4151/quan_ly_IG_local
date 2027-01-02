// @vitest-environment node
import { it, expect, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { localHttp } from './http'
import { CommandQueue, Storage } from './storage'
import { commandSchema, changeSchema, settingsSchema } from './core'
import { sheetId, isAppsScriptUrl, createDefaultSettings } from '@/domain/settingsRules'
import { parseMoney } from '@/utils/format'
import { combineDateTime, parseSheetDate } from '@/utils/date'

it('requires exact Host, Origin, fetch metadata, JSON and an in-memory capability', async () => {
  const { app, route } = localHttp(5173, 'dist', randomUUID(), () => {})
  route('/change', changeSchema, () => ({ ok: true }))
  const headers = {
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    'sec-fetch-site': 'same-origin',
    'x-flower': 'bootstrap',
  }
  const post = (url: string, extra: Record<string, string> = {}, payload: object = {}) =>
    app.inject({ url, method: 'POST', headers: { ...headers, ...extra }, payload })
  try {
    for (const bad of [
      { host: 'localhost:5173' },
      { origin: 'https://example.org' },
      { 'sec-fetch-site': 'cross-site' },
    ] as Record<string, string>[])
      expect((await post('/session', bad)).statusCode).toBe(403)
    expect((await post('/change')).statusCode).toBe(403)
    expect((await post('/session', { 'content-type': 'text/plain' })).statusCode).toBe(415)
    headers['x-flower'] = (await post('/session')).json().capability
    expect((await post('/change', {}, { id: 'code:1', range: 'E3' })).statusCode).toBe(400)
    expect(
      (await post('/change', {}, { id: 'code:1', field: 'packed', version: 'x'.repeat(64), value: true }))
        .statusCode,
    ).toBe(200)
    expect((await post('/change', {}, { id: 'x'.repeat(68000) })).statusCode).toBe(413)
    expect((await post('/stop')).statusCode).toBe(403)
    expect((await app.inject({ url: '/assets/%2e%2e%2fpackage.json', headers })).statusCode).toBe(404)
  } finally {
    await app.close()
  }
})
it('validates URLs, configuration and types', () => {
  expect(settingsSchema.safeParse(createDefaultSettings()).success).toBe(true)
  expect(sheetId('https://evil.test/docs.google.com/spreadsheets/d/1234567890')).toBeUndefined()
  expect(isAppsScriptUrl('https://script.google.com@bad.test/macros/s/abc/exec')).toBe(false)
  expect(isAppsScriptUrl('javascript:alert(1)')).toBe(false)
  expect(commandSchema.safeParse({ action: 'send', id: '1', selector: '*' }).success).toBe(false)
  expect(parseMoney('1.200.000 ₫')).toBe(1200000)
  expect(parseMoney('1,5 triệu')).toBeNull()
  expect(parseMoney('0')).toBe(0)
  expect(parseSheetDate('31/02/2026')).toBe('')
  expect(combineDateTime('2026-12-01', '25:40')).toBeNull()
})
it('serializes, rejects replays, fails expired work and preserves uncertain results', async () => {
  const db = new Storage(':memory:')
  try {
    const queue = new CommandQueue(db)
    const command = {
      key: randomUUID(),
      source: 'primary',
      id: '123',
      action: 'send',
      name: 'Test',
      text: 'private',
    } as const
    const work = vi.fn(async () => 1)
    const result = queue.run(command, work)
    expect(() => queue.run(command, work)).toThrow()
    await result
    expect(work).toHaveBeenCalledTimes(1)
    await expect(
      queue.run({ ...command, key: randomUUID() }, async (_, commit) => {
        commit()
        throw Error('private')
      }),
    ).rejects.toThrow('Chưa xác định')
    await expect(
      queue.run({ ...command, key: randomUUID(), action: 'open' }, async (_, commit) => {
        commit()
        throw Error('private')
      }),
    ).rejects.toThrow('IG_OPEN_UNKNOWN')
    await expect(new CommandQueue(db, 0).run({ ...command, key: randomUUID() }, work)).rejects.toThrow('hết hạn')
    expect(JSON.stringify(db.db.prepare('SELECT * FROM commands').all())).not.toContain('private')
    db.write("'; DELETE FROM kv; --", 'ok')
    expect(db.read("'; DELETE FROM kv; --", '')).toBe('ok')
  } finally {
    db.close()
  }
})
