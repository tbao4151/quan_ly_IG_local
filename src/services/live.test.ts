import { it, expect, vi } from 'vitest'
import { acceptsSnapshot, acceptsOrders, createLiveServices } from './live'
import { WebSpeechService } from './mock/localServices'

it('fails closed until a live session exists and never exposes raw ranges', async () => {
  const service = createLiveServices()
  expect(service.isMock).toBe(false)
  expect(service.settings.load().sheets.sheetUrl).toBe('')
  await expect(service.orders.sync()).rejects.toThrow()
  await expect(service.sheets.writeCell(3, 'B', true)).rejects.toThrow()
  await expect(service.browserAgent.openExternal('https://example.org')).rejects.toThrow()
  await expect(service.inbox.sendMessage('1', { text: 'Hello' })).rejects.toThrow()
})
it('rejects edits before a live snapshot and keeps stale mock data out of production', async () => {
  const service = createLiveServices()
  expect(await service.inbox.listConversations()).toEqual([])
  expect(await service.orders.listOrders()).toEqual([])
  await expect(service.settings.save(service.settings.load())).rejects.toThrow()
})
it('keeps a preview local and rejects actions without posting a command', async () => {
  const service = createLiveServices()
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  try {
    const id = 'view:fixture'
    // This test owns its in-memory snapshot.
    const rows = await service.inbox.listConversations()
    rows.push({
      id, displayName: 'Test', folder: 'primary', unread: true, readOnly: true,
      lastMessageAt: '', lastMessageTimeLabel: '1h', lastMessagePreview: 'Hello',
      lastMessageDirection: 'incoming', instagramUrl: '',
    })
    await expect(service.inbox.getMessages(id)).resolves.toEqual([])
    await expect(service.inbox.markAsUnread(id)).rejects.toThrow('xem trước')
    await expect(service.inbox.sendMessage(id, { text: 'Test' })).rejects.toThrow('xem trước')
    await expect(service.live!.focusTab('requests')).rejects.toThrow('kết nối')
    await expect(service.live!.openNative(rows[0])).rejects.toThrow('kết nối')
    await expect(service.live!.focusTab('primary')).rejects.toThrow('kết nối')
    await expect(service.live!.syncInbox(true)).rejects.toThrow('kết nối')
    await expect(service.live!.syncInbox()).rejects.toThrow('kết nối')
    await expect(service.live!.place({ mode: 'hide' })).rejects.toThrow('kết nối')
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})
it('never sends text to cloud voices or uses an implicit speech fallback', async () => {
  const speak = vi.fn()
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [{ voiceURI: 'remote', lang: 'vi-VN', localService: false }],
    speak,
  })
  vi.stubGlobal('SpeechSynthesisUtterance', class {})
  try {
    const service = new WebSpeechService()
    expect(await service.getVoices()).toEqual([])
    await service.speak('Test')
    expect(speak).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('rejects delayed inbox responses even with an unchanged selection', () => {
  const current = { epoch: 'agent', revision: 10 }
  expect(acceptsSnapshot(current, { ...current, revision: 9 }, true)).toBe(false)
  expect(acceptsSnapshot(current, { ...current, revision: 11 }, false)).toBe(true)
  expect(acceptsSnapshot(current, { epoch: 'old', revision: 99 }, false)).toBe(false)
})

it('rejects stale HTTP and stream updates, accepting a new backend only on a snapshot', () => {
  const current = { epoch: 'one', revision: 4, statusOptions: [], orders: [], syncedAt: null,
    state: { status: 'idle' as const } }
  expect(acceptsOrders(current, { ...current, revision: 2 }, false)).toBe(false)
  expect(acceptsOrders(current, { ...current, revision: 5 }, false)).toBe(true)
  const restarted = { ...current, epoch: 'two', revision: 0 }
  expect(acceptsOrders(current, restarted, false)).toBe(false)
  expect(acceptsOrders(current, restarted, true)).toBe(true)
  expect(acceptsOrders(restarted, current, false)).toBe(false)
})
