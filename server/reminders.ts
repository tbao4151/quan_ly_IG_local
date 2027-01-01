import type { AppSettings, Conversation, Order, AppNotification } from '@/types'
import { buildConversationView } from '@/domain/classification'
import {
  buildNotificationContent,
  computeDueDeliveryReminders,
  computeDueUnansweredReminders,
  notificationTypeForGroup,
} from '@/domain/notificationRules'
import { Storage } from './storage'
import { hash, type Publish } from './core'

export class Reminders {
  private lastTick = 0
  constructor(
    private store: Storage,
    private publish: Publish,
    private settings: () => AppSettings,
  ) {}
  private add(
    key: string,
    input: Omit<AppNotification, 'createdAt' | 'id' | 'read'>,
    minutes?: number,
    preview?: string,
  ) {
    const settings = this.settings()
    const prefs = settings.notificationTypes[input.type]
    if (!prefs.notify) return
    const item = this.store.notify(key, input)
    if (!item) return
    this.publish(
      'notification.updated',
      prefs.speak && settings.speech.enabled
        ? {
            item,
            minutes,
            preview: settings.speech.readMessageContent ? preview?.slice(0, 120) : undefined,
          }
        : null,
    )
  }
  incoming(c: Conversation, key: string, orders: Order[], links: Record<string, string>) {
    if (c.folder === 'requests' || c.lastMessageDirection !== 'incoming') return
    const settings = this.settings()
    const view = buildConversationView(c, orders, links, new Date(), settings.reminders.unansweredMinutes)
    this.add(
      hash([settings.instagramAccount, c.id, key]),
      {
        type: notificationTypeForGroup(view.group),
        customerName: c.displayName,
        conversationId: c.id,
        content: 'Có tin nhắn mới. Mở hội thoại để xem.',
        orderId: view.match.order?.id,
        orderDate: view.match.order?.groupDate,
      },
      undefined,
      c.lastMessagePreview,
    )
  }
  tick(now: Date, orders: Order[], conversations: Conversation[], links: Record<string, string>) {
    const { reminders, sheets, instagramAccount } = this.settings()
    const resumed = now.getTime() - this.lastTick > 90000
    this.lastTick = now.getTime()
    const views = conversations.map((c) =>
      buildConversationView(c, orders, links, now, reminders.unansweredMinutes),
    )
    for (const { view, dedupeKey, minutes } of computeDueUnansweredReminders(views, new Set())) {
      const { displayName: customerName, id } = view.conversation
      if (resumed && minutes > reminders.unansweredMinutes + 1) continue
      if (minutes > reminders.unansweredMinutes + 5) continue
      this.add(
        hash([instagramAccount, dedupeKey]),
        {
          type: 'unanswered',
          customerName,
          conversationId: id,
          content: buildNotificationContent('unanswered', { customerName, minutes }),
        },
        minutes,
      )
    }
    for (const { order, dedupeKey, milestone, minutesUntil } of computeDueDeliveryReminders(
      orders,
      now,
      reminders.deliveryReminderMinutes,
      new Set(),
    )) {
      if (!order.version || !order.receiveDate || milestone - minutesUntil > 1) continue
      const { customerName } = order
      this.add(
        hash([sheets.sheetUrl, sheets.tabName, dedupeKey]),
        {
          type: 'delivery_reminder',
          customerName,
          orderId: order.id,
          orderDate: order.groupDate || order.receiveDate,
          content: buildNotificationContent('delivery_reminder', { customerName, minutes: minutesUntil }),
        },
        minutesUntil,
      )
    }
  }
}
