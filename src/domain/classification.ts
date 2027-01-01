import type { BusinessGroup, Conversation, FolderTab, Order, PriorityFilter } from '@/types'
import { matchOrdersForName, normalizeName, type OrderMatch } from './nameMatching'
import { isActiveOrder, isDeliveredOrder } from './orderRules'
import { minutesBetween } from '@/utils/date'

export interface ConversationView {
  conversation: Conversation
  match: OrderMatch
  group: BusinessGroup
  /** Minutes since the shop saw the last incoming message without replying, when above the threshold. */
  unansweredMinutes: number | null
  canConfirmDeposit: boolean
}

/**
 * Business group. If the customer has an active order and an old delivered one,
 * "Đã đặt hàng" wins over "Hậu mãi".
 */
export function businessGroup(match: OrderMatch): BusinessGroup {
  const relevant = match.candidates
  if (relevant.some(isActiveOrder)) return 'ordered'
  if (relevant.some(isDeliveredOrder)) return 'aftercare'
  return 'new'
}

/**
 * Minutes the shop has left a seen message unanswered, or null when not applicable:
 * last message must be incoming, already seen (not unread) and not replied to.
 * Message requests are ignored (they must be accepted first).
 */
export function pendingReplyMinutes(conv: Conversation, now: Date): number | null {
  if (conv.folder === 'requests') return null
  if (conv.lastMessageDirection !== 'incoming') return null
  if (conv.unread || !conv.seenAt) return null
  if (conv.lastOutgoingAt && conv.lastIncomingAt && conv.lastOutgoingAt >= conv.lastIncomingAt) return null
  return Math.max(0, minutesBetween(conv.seenAt, now))
}

export function isUnanswered(conv: Conversation, now: Date, thresholdMinutes: number): boolean {
  const m = pendingReplyMinutes(conv, now)
  return m !== null && m >= thresholdMinutes
}

/** Deposit confirmation is offered only for Chính + a single valid active order with deposit > 0. */
export function canConfirmDeposit(conv: Conversation, match: OrderMatch): boolean {
  if (conv.folder !== 'primary') return false
  if (match.status !== 'matched' || !match.order) return false
  return match.candidates.filter(isActiveOrder).length === 1 && isActiveOrder(match.order) && (match.order.deposit ?? 0) > 0
}

export function buildConversationView(
  conv: Conversation,
  orders: Order[],
  manualLinks: Record<string, string>,
  now: Date,
  unansweredThreshold: number,
): ConversationView {
  const match = matchOrdersForName(conv.displayName, orders, manualLinks[conv.id])
  const pending = pendingReplyMinutes(conv, now)
  return {
    conversation: conv,
    match,
    group: businessGroup(match),
    unansweredMinutes: pending !== null && pending >= unansweredThreshold ? pending : null,
    canConfirmDeposit: canConfirmDeposit(conv, match),
  }
}

export function sortByLastMessage(views: ConversationView[]): ConversationView[] {
  return [...views].sort((a, b) => b.conversation.lastMessageAt.localeCompare(a.conversation.lastMessageAt))
}

export function matchesFolderTab(conv: Conversation, tab: FolderTab): boolean {
  return tab === 'all' || conv.folder === tab
}

export function matchesPriority(view: ConversationView, filter: PriorityFilter | null): boolean {
  if (!filter) return true
  if (filter === 'unanswered') return view.unansweredMinutes !== null
  return view.group === filter
}

export function matchesNameSearch(conv: Conversation, query: string): boolean {
  const q = normalizeName(query)
  return !q || normalizeName(conv.displayName).includes(q)
}

export function countPriorities(views: ConversationView[]): Record<PriorityFilter, number> {
  return {
    ordered: views.filter((v) => v.group === 'ordered').length,
    new: views.filter((v) => v.group === 'new').length,
    unanswered: views.filter((v) => v.unansweredMinutes !== null).length,
    aftercare: views.filter((v) => v.group === 'aftercare').length,
  }
}

export const GROUP_LABELS: Record<BusinessGroup, string> = {
  ordered: 'Đã đặt hàng',
  new: 'Khách hàng mới',
  aftercare: 'Hậu mãi',
}

export const PRIORITY_LABELS: Record<PriorityFilter, string> = {
  ordered: 'Đã đặt hàng',
  new: 'Khách hàng mới',
  unanswered: 'Chưa phản hồi',
  aftercare: 'Hậu mãi',
}

export const PRIORITY_ORDER: PriorityFilter[] = ['ordered', 'new', 'unanswered', 'aftercare']

export const FOLDER_LABELS: Record<FolderTab, string> = {
  all: 'Tất cả',
  primary: 'Chính',
  general: 'Chung',
  requests: 'Tin nhắn chờ',
}

export const FOLDER_SHORT_LABELS: Record<FolderTab, string> = {
  all: 'Tất cả',
  primary: 'Chính',
  general: 'Chung',
  requests: 'Chờ',
}
