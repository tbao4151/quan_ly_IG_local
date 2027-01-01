import type { ReactNode } from 'react'
import { Bell, Flower, Inbox, Package, Settings } from 'lucide-react'
import {
  useInboxStore,
  useNavigationStore,
  useNotificationsStore,
  useOrdersStore,
  type AppScreen,
} from '@/stores'
import { isActiveOrder, ordersForDate } from '@/domain/orderRules'
import { getServices } from '@/services/registry'
import { toISODate } from '@/utils/date'
import { useNow } from '@/hooks/useNow'
import { cn } from '@/utils/cn'

interface NavItem {
  id: AppScreen
  label: string
  icon: typeof Inbox
  badge?: number
  badgeTone?: 'blue' | 'amber' | 'slate'
}

export function Sidebar({ footerSlot }: { footerSlot?: ReactNode }) {
  const now = useNow()
  const activeScreen = useNavigationStore((s) => s.activeScreen)
  const setScreen = useNavigationStore((s) => s.setScreen)

  const conversations = useInboxStore((s) => s.conversations)
  const orders = useOrdersStore((s) => s.orders)
  const notifications = useNotificationsStore((s) => s.items)

  const unreadInboxCount = conversations.filter((c) => c.unread).length
  const todayActiveOrders = ordersForDate(orders, toISODate(now)).filter(isActiveOrder).length
  const unreadNotifications = notifications.filter((n) => !n.read).length

  const items: NavItem[] = [
    {
      id: 'inbox',
      label: 'Hộp thư',
      icon: Inbox,
      badge: unreadInboxCount,
      badgeTone: 'blue',
    },
    {
      id: 'orders',
      label: 'Đơn hàng',
      icon: Package,
      badge: todayActiveOrders,
      badgeTone: 'slate',
    },
    {
      id: 'notifications',
      label: 'Thông báo',
      icon: Bell,
      badge: unreadNotifications,
      badgeTone: 'amber',
    },
    {
      id: 'settings',
      label: 'Cài đặt',
      icon: Settings,
    },
  ]

  const isMock = getServices().isMock

  return (
    <aside
      data-testid="app-sidebar"
      className="flex h-full w-[118px] xl:w-[126px] shrink-0 flex-col border-r border-slate-200 bg-slate-100/90 select-none dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200/90 px-2.5 dark:border-slate-800">
        <div className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md bg-blue-700 text-white dark:bg-blue-600">
          <Flower className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[12px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Flower CRM
          </div>
          {isMock && (
            <div className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Chế độ mô phỏng
            </div>
          )}
        </div>
      </div>

      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-1 p-1.5">
        {items.map((item) => {
          const Icon = item.icon
          const active = activeScreen === item.id
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-${item.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setScreen(item.id)}
              className={cn(
                'group relative flex h-9 w-full items-center justify-between gap-1.5 rounded-md px-2 text-left text-[12.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                active
                  ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-slate-200/90 dark:bg-slate-800 dark:text-blue-300 dark:ring-slate-700'
                  : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-500 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={cn(
                    'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded px-1 text-[10.5px] font-semibold tabular-nums',
                    item.badgeTone === 'amber'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : item.badgeTone === 'blue'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        : 'bg-slate-200/90 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {footerSlot && (
        <div className="shrink-0 border-t border-slate-200/80 p-1.5 dark:border-slate-800">
          {footerSlot}
        </div>
      )}
    </aside>
  )
}
