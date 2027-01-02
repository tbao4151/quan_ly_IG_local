// @vitest-environment node
import { expect, it } from 'vitest'
import type { Conversation } from '@/types'
import { InboxIndex } from './inboxIndex'
import { Storage } from './storage'

const row: Conversation = {
  id: '111', displayName: '1', folder: 'primary', lastMessageAt: '', lastMessageDirection: 'unknown',
  unread: true, lastMessagePreview: 'private preview', instagramUrl: '',
}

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
