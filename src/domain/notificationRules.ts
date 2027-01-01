import type { AppNotification, NotificationType, Order, BusinessGroup } from '@/types'
import type { ConversationView } from './classification'
import { isActiveOrder } from './orderRules'
import { combineDateTime } from '@/utils/date'

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  ordered_message: 'Tin nhắn từ khách đã đặt hàng',
  consulting_message: 'Tin nhắn từ khách đang tư vấn',
  unanswered: 'Đã xem nhưng chưa phản hồi',
  delivery_reminder: 'Nhắc trước giờ giao hoa',
  aftercare_message: 'Tin nhắn hậu mãi',
}

export const NOTIFICATION_TYPE_SHORT: Record<NotificationType, string> = {
  ordered_message: 'Khách đã đặt',
  consulting_message: 'Đang tư vấn',
  unanswered: 'Chưa phản hồi',
  delivery_reminder: 'Nhắc giao hoa',
  aftercare_message: 'Hậu mãi',
}

export const NOTIFICATION_TYPES: NotificationType[] = [
  'ordered_message',
  'consulting_message',
  'unanswered',
  'delivery_reminder',
  'aftercare_message',
]

export function notificationTypeForGroup(group: BusinessGroup): NotificationType {
  if (group === 'ordered') return 'ordered_message'
  if (group === 'aftercare') return 'aftercare_message'
  return 'consulting_message'
}

export interface SpeechTemplateInput {
  customerName: string
  minutes?: number
  content?: string
}

/** Vietnamese voice templates (exact wording agreed with the shop owner). */
export function buildSpeechText(type: NotificationType, input: SpeechTemplateInput, readContent: boolean): string {
  const name = input.customerName
  let text: string
  switch (type) {
    case 'ordered_message':
      text = `Có tin nhắn mới từ khách đã đặt hàng ${name}.`
      break
    case 'consulting_message':
      text = `Có tin nhắn mới từ khách hàng ${name}.`
      break
    case 'unanswered':
      text = `Bạn chưa phản hồi tin nhắn của ${name} sau ${input.minutes ?? 0} phút.`
      break
    case 'delivery_reminder':
      text = `Còn ${input.minutes ?? 0} phút đến giờ giao hoa cho ${name}.`
      break
    case 'aftercare_message':
      text = `Có tin nhắn hậu mãi từ ${name}.`
      break
  }
  const isMessage = type === 'ordered_message' || type === 'consulting_message' || type === 'aftercare_message'
  if (readContent && isMessage && input.content?.trim()) {
    text += ` Nội dung: ${input.content.trim()}`
  }
  return text
}

export interface DueDeliveryReminder {
  order: Order
  minutesUntil: number
  milestone: number
  dedupeKey: string
}

/**
 * Delivery reminders are based on "Ngày nhận" (J) + "Giờ nhận" (K) from Google Sheets.
 * For each active order today, the smallest milestone that has been reached fires once.
 */
export function computeDueDeliveryReminders(
  orders: Order[],
  now: Date,
  milestones: number[],
  firedKeys: Set<string>,
): DueDeliveryReminder[] {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now)
  const sorted = [...new Set(milestones.filter((m) => m > 0))].sort((a, b) => a - b)
  const result: DueDeliveryReminder[] = []
  for (const order of orders) {
    if (order.receiveDate !== today || !isActiveOrder(order)) continue
    if (!combineDateTime(order.receiveDate, order.receiveTime)) continue
    const at = new Date(`${order.receiveDate}T${order.receiveTime}:00+07:00`)
    const minutesUntil = Math.ceil((at.getTime() - now.getTime()) / 60_000)
    if (minutesUntil <= 0) continue
    const milestone = sorted.find((m) => minutesUntil <= m)
    if (milestone === undefined) continue
    const dedupeKey = `delivery:${order.id}:${order.receiveDate}:${order.receiveTime}:${milestone}`
    if (firedKeys.has(dedupeKey)) continue
    result.push({ order, minutesUntil, milestone, dedupeKey })
  }
  return result
}

export interface DueUnansweredReminder {
  view: ConversationView
  minutes: number
  dedupeKey: string
}

export function computeDueUnansweredReminders(views: ConversationView[], firedKeys: Set<string>): DueUnansweredReminder[] {
  return views
    .filter((v) => v.unansweredMinutes !== null)
    .map((v) => ({
      view: v,
      minutes: v.unansweredMinutes as number,
      dedupeKey: `unanswered:${v.conversation.id}:${v.conversation.seenAt ?? ''}`,
    }))
    .filter((r) => !firedKeys.has(r.dedupeKey))
}

/** Human readable in-app content for each notification type. */
export function buildNotificationContent(type: NotificationType, input: SpeechTemplateInput): string {
  switch (type) {
    case 'unanswered':
      return `Chưa phản hồi sau ${input.minutes ?? 0} phút kể từ khi xem tin nhắn.`
    case 'delivery_reminder':
      return `Còn ${input.minutes ?? 0} phút đến giờ nhận hoa.${input.content ? ' ' + input.content : ''}`
    default:
      return input.content ?? ''
  }
}

export type NewNotification = Omit<AppNotification, 'id' | 'read' | 'createdAt'> & { createdAt?: string }
