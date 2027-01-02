/**
 * Instagram inbox domain types.
 * Source of truth (in production): Chrome Browser Agent reading the Instagram web UI.
 */

/** Instagram folders. `requests` = "Tin nhắn chờ / Spam" (message requests not accepted yet). */
export type InboxFolder = 'primary' | 'general' | 'requests'

/** Tabs in the conversation list. */
export type FolderTab = 'all' | InboxFolder

/**
 * CRM business groups (priority filter bar).
 * - `ordered`:    customer has an active (not delivered / not cancelled) order on Google Sheets.
 * - `new`:        no matching order (consulting, quoting, not closed yet).
 * - `aftercare`:  customer only has delivered orders ("Hậu mãi").
 * `unanswered` is an additional overlay flag, see {@link PriorityFilter}.
 */
export type BusinessGroup = 'ordered' | 'new' | 'aftercare'

/** Filters in the priority bar. `unanswered` may overlap with any business group. */
export type PriorityFilter = BusinessGroup | 'unanswered'

export interface Conversation {
  /** Stable id provided by the Browser Agent (e.g. Instagram thread id). Never shown in UI. */
  id: string
  /** Instagram display name (the only name stored on Google Sheets, column H). */
  displayName: string
  /** Avatar URL read from Instagram. Optional; initials are used as fallback. */
  avatarUrl?: string
  folder: InboxFolder
  /** Instagram native read state for the shop account. */
  unread: boolean
  unreadCount?: number
  lastMessageAt: string
  /** Instagram may display only a relative time, with no absolute timestamp. */
  lastMessageTimeLabel?: string
  /** A visible preview without a verifiable Instagram thread ID. */
  readOnly?: boolean
  previewVersion?: string
  cached?: boolean
  nativeThreadId?: string
  username?: string
  lastMessagePreview: string
  lastMessageDirection: MessageDirection | 'unknown'
  /** Last time a customer (incoming) message arrived. */
  lastIncomingAt?: string
  /** Last time the shop replied. */
  lastOutgoingAt?: string
  /** When the shop account saw the latest incoming message (used for "Chưa phản hồi"). */
  seenAt?: string
  /** Direct URL to the thread on instagram.com (opened in the Chrome Instagram tab). */
  instagramUrl: string
}

export type MessageDirection = 'incoming' | 'outgoing'
export type MessageKind = 'text' | 'image'
export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed' | 'unknown' | 'queued'

export interface Message {
  id: string
  conversationId: string
  direction: MessageDirection
  kind: MessageKind
  text?: string
  imageUrl?: string
  imageAlt?: string
  sentAt: string
  status: MessageDeliveryStatus
}

export interface OutgoingMessageInput {
  text?: string
  image?: { name: string; url: string }
}

/** Events pushed by the Browser Agent (Chrome) to the frontend. */
export type InboxEvent =
  | { type: 'message.received'; conversation: Conversation; message: Message }
  | { type: 'conversation.updated'; conversation: Conversation }
  | { type: 'conversation.seen'; conversationId: string; seenAt: string }
