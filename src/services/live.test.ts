import { it, expect, vi } from 'vitest'
import { createLiveServices } from './live'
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
