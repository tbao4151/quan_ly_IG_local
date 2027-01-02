// @vitest-environment node
import { hash } from './core'
import { expect, it, vi } from 'vitest'
import type { Conversation } from '@/types'
import { mergedInbox } from './folderSync'
import { InboxIndex } from './inboxIndex'
import { Storage } from './storage'

const row: Conversation = {
  id: '111', displayName: '1', folder: 'primary', lastMessageAt: '', lastMessageDirection: 'unknown',
  unread: true, lastMessagePreview: 'private preview', instagramUrl: '',
}

it('merges reliable timestamps across sources while retaining DOM priority, pins and cache fallback', () => {
  const items: Conversation[] = [
    { ...row, id: 'pin', lastMessageAt: '2027-01-02T06:10:00Z' },
    { ...row, id: 'old', cached: true, lastMessageAt: '2027-01-03T06:00:00Z' },
    { ...row, id: 'latest', lastMessageAt: '2027-01-02T07:00:00Z' },
    { ...row, id: 'g', folder: 'general', lastMessageAt: '2027-01-02T06:30:00Z' },
    { ...row, id: 'r', folder: 'requests', lastMessageAt: '2027-01-02T06:00:00Z' },
  ]
  expect(mergedInbox(items).map(c => c.id)).toEqual(['g', 'pin', 'latest', 'r', 'old'])
  items[3].lastMessageAt = ''
  expect(mergedInbox(items).map(c => c.id)).toEqual(['pin', 'latest', 'g', 'r', 'old'])
})

it('keeps offscreen threads, follows edits and moves, isolates shops and drops private previews on restart', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  index.merge('shop', 'primary', [row], {}, 0)
  index.merge('shop', 'primary', [{ ...row, id: '222' }], {}, 175)
  expect(index.rows('primary')).toHaveLength(2)
  expect(index.rows('primary').map(r => r.id)).toEqual(['222', '111'])
  expect(index.rows('primary')[1].cached).toBe(true)
  index.merge('shop', 'general', [{ ...row, displayName: 'New', folder: 'general', unread: false }], {}, 25)
  expect(index.rows('primary')).toHaveLength(1)
  expect(index.rows('general')[0]).toMatchObject({ displayName: 'New', unread: false })
  expect(index.offset('111')).toBe(25)
  const restored = new InboxIndex(store)
  restored.merge('shop', 'primary', [], {}, 0)
  expect(restored.rows('general')[0]).toMatchObject({ cached: true, lastMessagePreview: '' })
  restored.merge('another', 'general', [], {}, 0)
  expect(restored.rows('primary')).toHaveLength(0)
  store.close()
})

it('replaces a remounted preview without assigning its previous DOM key to a click', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  const preview = { ...row, readOnly: true }
  index.merge('shop', 'primary', [{ ...preview, id: 'a' }], { a: 'same' }, 0)
  index.merge('shop', 'primary', [{ ...preview, id: 'b' }], { b: 'same' }, 0)
  expect(index.rows('primary').map(c => c.id)).toEqual(['b'])
  index.merge('shop', 'primary', [{ ...preview, id: 'b' }, { ...preview, id: 'c' }], { b: 'same', c: 'same' }, 0)
  expect(index.rows('primary')).toHaveLength(2)
  store.close()
})

it('restores redacted virtual rows after a restart, with no TTL and no redundant writes', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  const write = vi.spyOn(store, 'write')
  const key = 'threads:' + hash('shop')
  const source = { ...row, readOnly: true, id: 'view:old', lastMessageTimeLabel: '2m', avatarUrl: 'private-image' }
  const hint = hash('fixture')
  index.merge('shop', 'primary', [source], { [source.id]: hint }, 0)
  index.merge('shop', 'primary', [source], { [source.id]: hint }, 0)
  expect(write).toHaveBeenCalledTimes(1)
  const json = JSON.stringify(store.read(key, null))
  expect(index.summary.bytes).toBe(Buffer.byteLength(json))
  expect(json).not.toMatch(/private preview|private-image|view:old|2m/)
  store.db.prepare('UPDATE kv SET updated=0 WHERE k=?').run(key)
  store.prune()
  const restart = new InboxIndex(store)
  restart.restore('shop')
  expect(restart.rows('primary')[0]).toMatchObject({ cached: true, lastMessagePreview: '' })
  restart.merge('shop', 'general', [{ ...source, folder: 'general', id: 'view:new' }], { 'view:new': hint }, 0)
  expect(restart.summary).toMatchObject({ total: 1, primary: 0, general: 1 })
  store.close()
})

it('atomically replaces one account, preserves unrelated keys and rolls back a failed replacement', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  const business = ['settings', 'links', 'notes', 'seen:x', 'verified-account', 'threads:' + hash('other')]
  for (const k of business) store.write(k, { marker: k })
  index.merge('shop', 'primary', [row, { ...row, id: '222' }], {}, 0)
  const replacement = [{ folder: row.folder, rows: [row] }]
  vi.spyOn(store, 'write').mockImplementationOnce(() => { throw new Error('disk error') })
  expect(() => index.replace('shop', replacement)).toThrow('disk error')
  expect(index.summary.total).toBe(2)
  const restored = new InboxIndex(store)
  restored.restore('shop')
  expect(restored.summary.total).toBe(2)
  restored.replace('shop', replacement).replace('shop', replacement)
  const after = new InboxIndex(store)
  after.restore('shop')
  expect(after.summary.total).toBe(1)
  for (const k of business) expect(store.read(k, null)).toEqual({ marker: k })
  store.close()
})

it('retires a verified old row after rename, reordering, and reappearance without merging namesakes', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  const a = { ...row, id: 'view:a', readOnly: true }
  const b = { ...a, id: 'view:b' }
  index.merge('shop', 'primary', [a, b], {}, 0, { thread: '9', row: a.id })
  index.merge('shop', 'primary', [], {}, 0)
  const renamed = { ...a, id: 'view:c', displayName: 'Changed' }
  index.merge('shop', 'primary', [b, renamed], {}, 0, { thread: '9', row: renamed.id })
  expect(index.rows('primary').map(c => c.id)).toEqual([b.id, renamed.id])
  store.close()
})

it('does not resurrect a stale disconnected copy of a moved thread', () => {
  const store = new Storage(':memory:')
  const index = new InboxIndex(store)
  index.merge('shop', 'primary', [row], {}, 0)
  index.markCached('primary')
  expect(index.rows('primary')[0].cached).toBe(true)
  index.merge('shop', 'primary', [row], {}, 0)
  expect(index.rows('primary')[0].cached).toBeFalsy()
  index.markCached('primary')
  index.merge('shop', 'general', [{ ...row, folder: 'general' }], {}, 0)
  expect(index.rows('primary')).toEqual([])
  expect(index.summary.total).toBe(1)
  store.close()
})
