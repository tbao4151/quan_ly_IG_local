import { create } from 'zustand'
import type { AppNotification, NotificationFilter } from '@/types'
import { getServices } from '@/services/registry'
import {
  buildNotificationContent,
  computeDueDeliveryReminders,
  computeDueUnansweredReminders,
  notificationTypeForGroup,
  type NewNotification,
  type SpeechTemplateInput,
} from '@/domain/notificationRules'
import { buildConversationView } from '@/domain/classification'
import { matchOrdersForName } from '@/domain/nameMatching'
import { createId } from '@/utils/id'
import { getNow, nowIso } from '@/utils/clock'
import { useSettingsStore } from './settingsStore'
import { useOrdersStore } from './ordersStore'
import { useInboxStore } from './inboxStore'

export interface NotificationsState {
  items: AppNotification[]
  firedKeys: string[]
  filter: NotificationFilter
  loaded: boolean
  load: () => Promise<void>
  seedInitialIfEmpty: () => Promise<void>
  push: (
    input: NewNotification,
    speechInput?: SpeechTemplateInput,
    options?: { speak?: boolean },
  ) => Promise<AppNotification | null>
  evaluateReminders: (now?: Date, options?: { speak?: boolean }) => Promise<number>
  handleIncomingMessage: (conversationId: string, textPreview: string) => Promise<AppNotification | null>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  clearAll: () => Promise<void>
  setFilter: (filter: NotificationFilter) => void
}

async function persist(items: AppNotification[], firedKeys: string[]): Promise<void> {
  await getServices().notifications.save({ items, firedKeys })
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  items: [],
  firedKeys: [],
  filter: 'all',
  loaded: false,

  load: async () => {
    const data = await getServices().notifications.load()
    set({ items: data.items, firedKeys: data.firedKeys, loaded: true })
  },

  seedInitialIfEmpty: async () => {
    if (!get().loaded) await get().load()
    if (get().items.length > 0) return

    const now = getNow()
    const { conversations } = useInboxStore.getState()
    const { orders } = useOrdersStore.getState()
    const { manualLinks } = useSettingsStore.getState()

    const seeded: AppNotification[] = []
    const findConv = (id: string) => conversations.find((c) => c.id === id)

    const c04 = findConv('c04') // Thu Hà - ordered customer unread message
    if (c04) {
      const m = matchOrdersForName(c04.displayName, orders, manualLinks[c04.id])
      seeded.push({
        id: createId('ntf'),
        type: 'ordered_message',
        customerName: c04.displayName,
        content: 'Khoảng mấy giờ shop giao tới vậy ạ? Người nhận 1h30 mới có nhà.',
        createdAt: c04.lastMessageAt,
        read: false,
        conversationId: c04.id,
        orderId: m.order?.id,
        orderDate: m.order?.groupDate || m.order?.receiveDate,
      })
    }

    const c01 = findConv('c01') // Ngọc Anh - consulting customer
    if (c01) {
      seeded.push({
        id: createId('ntf'),
        type: 'consulting_message',
        customerName: c01.displayName,
        content: 'Shop ơi mẫu hoa hồng đỏ bó 20 bông như hình còn không ạ?',
        createdAt: c01.lastMessageAt,
        read: false,
        conversationId: c01.id,
      })
    }

    const c15 = findConv('c15') // Gia Hân - aftercare customer
    if (c15) {
      const m = matchOrdersForName(c15.displayName, orders, manualLinks[c15.id])
      seeded.push({
        id: createId('ntf'),
        type: 'aftercare_message',
        customerName: c15.displayName,
        content: 'Hoa hôm trước có 1 bông hơi héo, shop xem giúp mình với.',
        createdAt: c15.lastMessageAt,
        read: true,
        conversationId: c15.id,
        orderId: m.order?.id,
        orderDate: m.order?.groupDate || m.order?.receiveDate,
      })
    }

    if (seeded.length > 0) {
      const sorted = seeded.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      set({ items: sorted })
      await persist(sorted, get().firedKeys)
    }
    // Also evaluate due unanswered + delivery reminders without loud speech burst on startup
    await get().evaluateReminders(now, { speak: false })
  },

  push: async (input, speechInput, options) => {
    const settingsState = useSettingsStore.getState()
    const typeCfg = settingsState.settings.notificationTypes[input.type]
    if (!typeCfg?.notify) return null

    if (input.dedupeKey && get().firedKeys.includes(input.dedupeKey)) {
      return null
    }

    const item: AppNotification = {
      id: createId('ntf'),
      type: input.type,
      customerName: input.customerName,
      content: input.content,
      createdAt: input.createdAt ?? nowIso(),
      read: false,
      conversationId: input.conversationId,
      orderId: input.orderId,
      orderDate: input.orderDate,
      dedupeKey: input.dedupeKey,
    }

    const nextItems = [item, ...get().items]
    const nextKeys = input.dedupeKey ? [...get().firedKeys, input.dedupeKey] : get().firedKeys
    set({ items: nextItems, firedKeys: nextKeys })
    await persist(nextItems, nextKeys)

    if (options?.speak !== false) {
      await settingsState.speakNotification(
        input.type,
        speechInput ?? { customerName: input.customerName, content: input.content },
      )
    }
    return item
  },

  evaluateReminders: async (now = getNow(), options) => {
    const { orders } = useOrdersStore.getState()
    const { conversations } = useInboxStore.getState()
    const { settings, manualLinks } = useSettingsStore.getState()
    const firedSet = new Set(get().firedKeys)

    const views = conversations.map((c) =>
      buildConversationView(c, orders, manualLinks, now, settings.reminders.unansweredMinutes),
    )

    const dueUnanswered = computeDueUnansweredReminders(views, firedSet)
    const dueDelivery = computeDueDeliveryReminders(
      orders,
      now,
      settings.reminders.deliveryReminderMinutes,
      firedSet,
    )

    let count = 0
    for (const u of dueUnanswered) {
      const created = await get().push(
        {
          type: 'unanswered',
          customerName: u.view.conversation.displayName,
          content: buildNotificationContent('unanswered', {
            customerName: u.view.conversation.displayName,
            minutes: u.minutes,
          }),
          conversationId: u.view.conversation.id,
          orderId: u.view.match.order?.id,
          orderDate: u.view.match.order?.groupDate || u.view.match.order?.receiveDate,
          dedupeKey: u.dedupeKey,
        },
        { customerName: u.view.conversation.displayName, minutes: u.minutes },
        { speak: options?.speak },
      )
      if (created) count += 1
    }

    for (const d of dueDelivery) {
      const matchingConv = conversations.find(
        (c) =>
          matchOrdersForName(c.displayName, orders, manualLinks[c.id]).order?.id === d.order.id,
      )
      const created = await get().push(
        {
          type: 'delivery_reminder',
          customerName: d.order.customerName,
          content: `Giờ nhận ${d.order.receiveTime} — ${d.order.description} (còn ${d.minutesUntil} phút).`,
          conversationId: matchingConv?.id,
          orderId: d.order.id,
          orderDate: d.order.groupDate || d.order.receiveDate,
          dedupeKey: d.dedupeKey,
        },
        { customerName: d.order.customerName, minutes: d.minutesUntil },
        { speak: options?.speak },
      )
      if (created) count += 1
    }

    return count
  },

  handleIncomingMessage: async (conversationId, textPreview) => {
    const now = getNow()
    const { conversations } = useInboxStore.getState()
    const { orders } = useOrdersStore.getState()
    const { settings, manualLinks } = useSettingsStore.getState()
    const conv = conversations.find((c) => c.id === conversationId)
    if (!conv) return null

    const view = buildConversationView(
      conv,
      orders,
      manualLinks,
      now,
      settings.reminders.unansweredMinutes,
    )
    const type = notificationTypeForGroup(view.group)
    return get().push(
      {
        type,
        customerName: conv.displayName,
        content: textPreview,
        conversationId: conv.id,
        orderId: view.match.order?.id,
        orderDate: view.match.order?.groupDate || view.match.order?.receiveDate,
      },
      { customerName: conv.displayName, content: textPreview },
      { speak: true },
    )
  },

  markRead: async (id) => {
    const live=getServices().live
    if(live) return set({items:await live.mark([id])})
    const next = get().items.map((n) => (n.id === id ? { ...n, read: true } : n))
    set({ items: next })
    await persist(next, get().firedKeys)
  },

  markAllRead: async () => {
    const live=getServices().live
    if(live) return set({items:await live.mark(get().items.map(n=>n.id))})
    const next = get().items.map((n) => ({ ...n, read: true }))
    set({ items: next })
    await persist(next, get().firedKeys)
  },

  clearAll: async () => {
    const live=getServices().live
    if(live) return set({items:await live.clear()})
    set({ items: [] })
    await persist([], get().firedKeys)
  },

  setFilter: (filter) => set({ filter }),
}))
