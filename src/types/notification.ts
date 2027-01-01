export type NotificationType =
  | 'ordered_message'
  | 'consulting_message'
  | 'unanswered'
  | 'delivery_reminder'
  | 'aftercare_message'

export interface AppNotification {
  id: string
  type: NotificationType
  customerName: string
  content: string
  createdAt: string
  read: boolean
  conversationId?: string
  orderId?: string
  /** ISO date of the related order (used to open the Orders screen on the right day). */
  orderDate?: string
  /** De-duplication key for reminders (e.g. `delivery:<orderId>:15`). */
  dedupeKey?: string
}

export type NotificationFilter = 'all' | NotificationType
