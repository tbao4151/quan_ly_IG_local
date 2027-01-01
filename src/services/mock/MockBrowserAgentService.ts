import type { AgentConnectionStatus, AgentSourceState, Conversation, InboxFolder } from '@/types'
import type { BrowserAgentService, Unsubscribe } from '../interfaces'
import { nowIso } from '@/utils/clock'
import { delay } from './latency'

const SOURCES: InboxFolder[] = ['primary', 'general', 'requests']

/**
 * Mock Chrome Browser Agent. It never pretends to be connected: reconnecting goes
 * through "connecting" and returns to "disconnected" with a mock-mode message.
 * Demo Tools may force any status to preview UI states.
 */
export class MockBrowserAgentService implements BrowserAgentService {
  private states: Record<InboxFolder, AgentSourceState>
  private listeners = new Set<(s: AgentSourceState) => void>()

  constructor() {
    const updatedAt = nowIso()
    this.states = Object.fromEntries(
      SOURCES.map((source) => [
        source,
        { source, status: 'disconnected', message: 'Chế độ mô phỏng — Browser Agent chưa được triển khai.', updatedAt },
      ]),
    ) as Record<InboxFolder, AgentSourceState>
  }

  private set(source: InboxFolder, status: AgentConnectionStatus, message?: string): AgentSourceState {
    const state: AgentSourceState = { source, status, message, updatedAt: nowIso() }
    this.states[source] = state
    this.listeners.forEach((l) => l({ ...state }))
    return { ...state }
  }

  async getStatuses(): Promise<AgentSourceState[]> {
    return delay(SOURCES.map((s) => ({ ...this.states[s] })))
  }

  async reconnect(source: InboxFolder): Promise<AgentSourceState> {
    this.set(source, 'connecting', 'Đang kết nối tới tab Instagram...')
    await delay(null, 1200)
    return this.set(source, 'disconnected', 'Chế độ mô phỏng — chưa có Browser Agent thật để kết nối.')
  }

  subscribe(listener: (s: AgentSourceState) => void): Unsubscribe {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async openThread(_conversation: Conversation): Promise<void> {
    // Intentionally does nothing in mock mode. The real agent focuses the Instagram tab in Chrome.
    await delay(null, 100)
  }

  async openExternal(url: string): Promise<void> {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  // ---------- Demo helpers ----------
  demoSetStatus(source: InboxFolder, status: AgentConnectionStatus): void {
    const messages: Record<AgentConnectionStatus, string> = {
      disconnected: 'Chưa kết nối.',
      connecting: 'Đang kết nối tới tab Instagram...',
      connected: 'Đã kết nối (giả lập trạng thái bằng Demo Tools).',
      login_required: 'Instagram yêu cầu đăng nhập. Hãy đăng nhập trực tiếp trên Chrome.',
      lost: 'Mất kết nối với tab Instagram.',
      error: 'Browser Agent gặp lỗi không xác định.',
    }
    this.set(source, status, messages[status])
  }
}
