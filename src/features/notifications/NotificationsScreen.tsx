import { useMemo, useState } from 'react'
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  HeartHandshake,
  MessageSquare,
  Package,
  RefreshCw,
  Timer,
  Trash2,
  Volume2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AppNotification, NotificationFilter, NotificationType } from '@/types'
import {
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPE_SHORT,
  NOTIFICATION_TYPES,
} from '@/domain/notificationRules'
import { EmptyState } from '@/components/shared'
import { Badge, Button, ConfirmDialog } from '@/components/ui'
import { useNow } from '@/hooks/useNow'
import {
  useInboxStore,
  useNavigationStore,
  useNotificationsStore,
  useOrdersStore,
  useSettingsStore,
} from '@/stores'
import { formatDateTime, formatRelative } from '@/utils/date'
import { cn } from '@/utils/cn'
import { VoiceTemplatesPanel } from './VoiceTemplatesPanel'

const TYPE_ICON: Record<NotificationType, typeof Bell> = {
  ordered_message: Package,
  consulting_message: MessageSquare,
  unanswered: Timer,
  delivery_reminder: Clock,
  aftercare_message: HeartHandshake,
}

const TYPE_TONE: Record<NotificationType, 'emerald' | 'sky' | 'amber' | 'blue' | 'violet'> = {
  ordered_message: 'emerald',
  consulting_message: 'sky',
  unanswered: 'amber',
  delivery_reminder: 'blue',
  aftercare_message: 'violet',
}

export function NotificationsScreen() {
  const now = useNow(15_000)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)

  const items = useNotificationsStore((s) => s.items)
  const filter = useNotificationsStore((s) => s.filter)
  const setFilter = useNotificationsStore((s) => s.setFilter)
  const markRead = useNotificationsStore((s) => s.markRead)
  const markAllRead = useNotificationsStore((s) => s.markAllRead)
  const clearAll = useNotificationsStore((s) => s.clearAll)
  const evaluateReminders = useNotificationsStore((s) => s.evaluateReminders)

  const selectConversation = useInboxStore((s) => s.selectConversation)
  const setSelectedDate = useOrdersStore((s) => s.setSelectedDate)
  const setScreen = useNavigationStore((s) => s.setScreen)
  const setHighlightedOrderId = useNavigationStore((s) => s.setHighlightedOrderId)
  const speakNotification = useSettingsStore((s) => s.speakNotification)

  const counts = useMemo(() => {
    const map: Record<NotificationFilter, number> = {
      all: items.length,
      ordered_message: 0,
      consulting_message: 0,
      unanswered: 0,
      delivery_reminder: 0,
      aftercare_message: 0,
    }
    for (const item of items) map[item.type] += 1
    return map
  }, [items])

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items])

  const visibleItems = useMemo(
    () =>
      items.filter(
        (n) => (filter === 'all' || n.type === filter) && (!unreadOnly || !n.read),
      ),
    [items, filter, unreadOnly],
  )

  const handleOpenConversation = async (item: AppNotification) => {
    if (!item.conversationId) return
    if (!item.read) await markRead(item.id)
    await selectConversation(item.conversationId)
    setScreen('inbox')
  }

  const handleOpenOrder = async (item: AppNotification) => {
    if (!item.orderId) return
    if (!item.read) await markRead(item.id)
    if (item.orderDate) setSelectedDate(item.orderDate)
    setHighlightedOrderId(item.orderId)
    setScreen('orders')
  }

  const handleSpeakItem = async (item: AppNotification) => {
    const minMatch = item.content.match(/(\d+)\s*phút/)
    const minutes = minMatch ? Number(minMatch[1]) : 15
    const spoken = await speakNotification(
      item.type,
      { customerName: item.customerName, content: item.content, minutes },
      { force: true },
    )
    if (spoken) toast.info(`Đọc thông báo: "${spoken}"`)
  }

  const handleRefreshReminders = async () => {
    const added = await evaluateReminders(now, { speak: true })
    if (added > 0) {
      toast.success(`Đã cập nhật ${added} thông báo nhắc việc mới.`)
    } else {
      toast.info('Chưa có nhắc việc mới nào đến hạn ở thời điểm hiện tại.')
    }
  }

  const filterTabs: { id: NotificationFilter; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    ...NOTIFICATION_TYPES.map((t) => ({ id: t, label: NOTIFICATION_TYPE_SHORT[t] })),
  ]

  return (
    <div
      data-testid="screen-notifications"
      className="flex h-full w-full overflow-hidden"
    >
      <section className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-950">
        {/* Header toolbar */}
        <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                Thông báo & Nhắc việc
              </h1>
              <Badge tone={unreadCount > 0 ? 'blue' : 'slate'}>
                {unreadCount} chưa đọc
              </Badge>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                data-testid="btn-check-reminders"
                onClick={() => void handleRefreshReminders()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Kiểm tra nhắc việc
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={unreadCount === 0}
                data-testid="btn-mark-all-read"
                onClick={() =>
                  void markAllRead().then(() =>
                    toast.success('Đã đánh dấu tất cả thông báo là đã đọc.'),
                  )
                }
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Đánh dấu tất cả đã đọc
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={items.length === 0}
                data-testid="btn-clear-notifications"
                onClick={() => setClearConfirmOpen(true)}
                className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Xóa lịch sử
              </Button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
            <div
              role="tablist"
              aria-label="Lọc theo loại thông báo"
              className="flex flex-wrap items-center gap-1"
            >
              {filterTabs.map((tab) => {
                const active = filter === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`notif-filter-${tab.id}`}
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      'inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-blue-600/60 bg-blue-50 text-blue-800 dark:border-blue-500/70 dark:bg-blue-950/70 dark:text-blue-200'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className="rounded bg-slate-200/80 px-1 text-[10.5px] font-semibold tabular-nums text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {counts[tab.id]}
                    </span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((v) => !v)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                unreadOnly
                  ? 'border-blue-600/60 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/70 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
              )}
            >
              Chỉ hiển thị chưa đọc
            </button>
          </div>
        </header>

        {/* List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          {visibleItems.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-4 w-4" />}
              title="Không có thông báo nào"
              description={
                filter !== 'all' || unreadOnly
                  ? 'Không có thông báo khớp với bộ lọc hiện tại.'
                  : 'Thông báo tin nhắn mới, khách chưa phản hồi và nhắc trước giờ giao hoa trên Google Sheets sẽ xuất hiện tại đây.'
              }
              action={
                (filter !== 'all' || unreadOnly) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFilter('all')
                      setUnreadOnly(false)
                    }}
                  >
                    Xem tất cả thông báo
                  </Button>
                )
              }
              className="h-full"
            />
          ) : (
            <ul role="list" className="space-y-2">
              {visibleItems.map((item) => {
                const Icon = TYPE_ICON[item.type]
                return (
                  <li
                    key={item.id}
                    data-testid={`notif-item-${item.id}`}
                    data-read={item.read ? 'true' : 'false'}
                    className={cn(
                      'flex flex-wrap items-start justify-between gap-3 rounded-md border p-3 transition-colors',
                      item.read
                        ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70'
                        : 'border-blue-200 bg-blue-50/55 shadow-2xs dark:border-blue-900/80 dark:bg-blue-950/30',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
                          item.read
                            ? 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'border-blue-200 bg-white text-blue-700 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!item.read && (
                            <span
                              aria-label="Chưa đọc"
                              className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400"
                            />
                          )}
                          <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                            {item.customerName}
                          </span>
                          <Badge tone={TYPE_TONE[item.type]}>
                            {NOTIFICATION_TYPE_LABELS[item.type]}
                          </Badge>
                          <span
                            title={formatDateTime(item.createdAt)}
                            className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400"
                          >
                            • {formatRelative(item.createdAt, now)}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-slate-700 dark:text-slate-300">
                          {item.content}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Đọc thông báo của ${item.customerName}`}
                        onClick={() => void handleSpeakItem(item)}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </Button>

                      {item.conversationId && (
                        <Button
                          variant="outline"
                          size="xs"
                          data-testid={`notif-open-conv-${item.id}`}
                          onClick={() => void handleOpenConversation(item)}
                        >
                          <MessageSquare className="h-3 w-3" />
                          Mở hội thoại
                        </Button>
                      )}

                      {item.orderId && (
                        <Button
                          variant="outline"
                          size="xs"
                          data-testid={`notif-open-order-${item.id}`}
                          onClick={() => void handleOpenOrder(item)}
                        >
                          <Package className="h-3 w-3" />
                          Mở đơn hàng
                        </Button>
                      )}

                      {!item.read && (
                        <Button
                          variant="subtle"
                          size="xs"
                          data-testid={`notif-mark-read-${item.id}`}
                          onClick={() => void markRead(item.id)}
                        >
                          <Check className="h-3 w-3" />
                          Đã đọc
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      <VoiceTemplatesPanel />

      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Xóa toàn bộ lịch sử thông báo?"
        description="Các thông báo hiện tại sẽ bị xóa khỏi danh sách lưu cục bộ trên máy này."
        confirmLabel="Xóa lịch sử"
        confirmVariant="destructive"
        onConfirm={async () => {
          await clearAll()
          setClearConfirmOpen(false)
          toast.success('Đã xóa lịch sử thông báo.')
        }}
      />
    </div>
  )
}
