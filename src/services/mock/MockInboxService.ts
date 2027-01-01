import type { Conversation, InboxEvent, Message, OutgoingMessageInput } from '@/types'
import type { InboxService, Unsubscribe } from '../interfaces'
import { createMockInbox, previewOf, type MockInboxData } from '@/mocks/dataset'
import { getNow, nowIso } from '@/utils/clock'
import { createId } from '@/utils/id'
import { clone, delay } from './latency'

/**
 * Mock Instagram inbox. In production this is replaced by a Browser Agent implementation
 * that reads and operates the real Instagram web UI in Chrome (no Instagram / Meta API).
 */
export class MockInboxService implements InboxService {
  private data: MockInboxData
  private listeners = new Set<(e: InboxEvent) => void>()
  /** Demo flag: makes the next send fail to preview the error state. */
  failNextSend = false

  constructor(now: Date = getNow()) {
    this.data = createMockInbox(now)
  }

  private find(id: string): Conversation {
    const conv = this.data.conversations.find((c) => c.id === id)
    if (!conv) throw new Error('Không tìm thấy hội thoại.')
    return conv
  }

  private emit(event: InboxEvent) {
    this.listeners.forEach((l) => l(clone(event)))
  }

  async listConversations(): Promise<Conversation[]> {
    return delay(clone(this.data.conversations))
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    return delay(clone(this.data.messages[conversationId] ?? []))
  }

  async sendMessage(conversationId: string, input: OutgoingMessageInput): Promise<Message> {
    const conv = this.find(conversationId)
    if (conv.folder === 'requests') throw new Error('Cần chấp nhận tin nhắn chờ trước khi trả lời.')
    await delay(null, 350)
    if (this.failNextSend) {
      this.failNextSend = false
      throw new Error('Không gửi được tin nhắn (mô phỏng lỗi Browser Agent).')
    }
    const sentAt = nowIso()
    const message: Message = {
      id: createId('msg'),
      conversationId,
      direction: 'outgoing',
      kind: input.image ? 'image' : 'text',
      text: input.image ? undefined : input.text,
      imageUrl: input.image?.url,
      imageAlt: input.image?.name,
      sentAt,
      status: 'sent',
    }
    const list = (this.data.messages[conversationId] ??= [])
    list.push(message)
    Object.assign(conv, {
      lastMessageAt: sentAt,
      lastMessagePreview: previewOf(message),
      lastMessageDirection: 'outgoing',
      lastOutgoingAt: sentAt,
      unread: false,
    } satisfies Partial<Conversation>)
    return clone(message)
  }

  async markAsRead(conversationId: string): Promise<Conversation> {
    const conv = this.find(conversationId)
    if (conv.unread) {
      conv.unread = false
      conv.seenAt = nowIso()
    }
    return delay(clone(conv), 80)
  }

  async markAsUnread(conversationId: string): Promise<Conversation> {
    const conv = this.find(conversationId)
    conv.unread = true
    return delay(clone(conv))
  }

  async acceptRequest(conversationId: string): Promise<Conversation> {
    const conv = this.find(conversationId)
    if (conv.folder !== 'requests') throw new Error('Hội thoại không nằm trong Tin nhắn chờ.')
    conv.folder = 'primary'
    return delay(clone(conv), 400)
  }

  async moveToGeneral(conversationId: string): Promise<Conversation> {
    const conv = this.find(conversationId)
    if (conv.folder !== 'primary') throw new Error('Chỉ chuyển được hội thoại đang ở Chính.')
    conv.folder = 'general'
    return delay(clone(conv), 400)
  }

  async moveToPrimary(conversationId: string): Promise<Conversation> {
    const conv = this.find(conversationId)
    if (conv.folder !== 'general') throw new Error('Chỉ chuyển được hội thoại đang ở Chung.')
    conv.folder = 'primary'
    return delay(clone(conv), 400)
  }

  subscribe(listener: (event: InboxEvent) => void): Unsubscribe {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  // ---------- Demo helpers (development only) ----------

  simulateIncoming(conversationId: string, text: string): void {
    const conv = this.find(conversationId)
    const sentAt = nowIso()
    const message: Message = {
      id: createId('msg'),
      conversationId,
      direction: 'incoming',
      kind: 'text',
      text,
      sentAt,
      status: 'sent',
    }
    ;(this.data.messages[conversationId] ??= []).push(message)
    Object.assign(conv, {
      lastMessageAt: sentAt,
      lastMessagePreview: previewOf(message),
      lastMessageDirection: 'incoming',
      lastIncomingAt: sentAt,
      unread: true,
      seenAt: undefined,
    } satisfies Partial<Conversation>)
    this.emit({ type: 'message.received', conversation: conv, message })
  }

  listConversationsSync(): Conversation[] {
    return clone(this.data.conversations)
  }

  demoFailNextSend(): void {
    this.failNextSend = true
  }
}
