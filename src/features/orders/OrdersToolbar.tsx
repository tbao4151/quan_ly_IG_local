import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import type { OrderFilter } from '@/types'
import { DatePickerPopover } from '@/components/shared'
import { Badge, Button, Input, SimpleTooltip } from '@/components/ui'
import { formatDateVi, formatRelative, toISODate, weekdayVi } from '@/utils/date'
import { formatVnd } from '@/utils/format'
import { cn } from '@/utils/cn'

const FILTERS: { id: OrderFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unpacked', label: 'Chưa gói' },
  { id: 'undelivered', label: 'Chưa giao' },
  { id: 'delivered', label: 'Đã giao' },
]

export function OrdersToolbar({
  selectedDate,
  orderDates,
  filter,
  filterCounts,
  visibleCount,
  totalDayCount,
  totalRemaining,
  searchQuery,
  syncing,
  lastSyncAt,
  now,
  onPrevDay,
  onNextDay,
  onToday,
  onSelectDate,
  onFilterChange,
  onSearchChange,
  onSync,
  onCreateOrder,
}: {
  selectedDate: string
  orderDates: Set<string>
  filter: OrderFilter
  filterCounts: Record<OrderFilter, number>
  visibleCount: number
  totalDayCount: number
  totalRemaining: number
  searchQuery: string
  syncing: boolean
  lastSyncAt: string | null
  now: Date
  onPrevDay: () => void
  onNextDay: () => void
  onToday: () => void
  onSelectDate: (iso: string) => void
  onFilterChange: (filter: OrderFilter) => void
  onSearchChange: (q: string) => void
  onSync: () => void
  onCreateOrder: () => void
}) {
  const isToday = selectedDate === toISODate(now)

  return (
    <header
      data-testid="orders-toolbar"
      className="shrink-0 border-b border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top row: Date navigation, search, sync & create order */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50/70 p-0.5 dark:border-slate-700 dark:bg-slate-800/70">
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="orders-prev-day"
              aria-label="Ngày trước"
              onClick={onPrevDay}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div
              data-testid="orders-active-date"
              className="flex items-center gap-1.5 px-2 text-[13px] font-semibold tabular-nums text-slate-900 dark:text-slate-100"
            >
              <span>
                {weekdayVi(selectedDate)}, {formatDateVi(selectedDate)}
              </span>
              {isToday && <Badge tone="blue">Hôm nay</Badge>}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="orders-next-day"
              aria-label="Ngày sau"
              onClick={onNextDay}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Button
            variant={isToday ? 'secondary' : 'outline'}
            size="sm"
            data-testid="orders-today-btn"
            onClick={onToday}
          >
            Hôm nay
          </Button>

          <DatePickerPopover
            value={selectedDate}
            onChange={onSelectDate}
            orderDates={orderDates}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative w-52 lg:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm khách, mẫu hoa, SĐT, địa chỉ..."
              aria-label="Tìm kiếm đơn hàng trong ngày"
              data-testid="orders-search-input"
              className="h-8 pr-7 pl-8 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa tìm kiếm đơn hàng"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <SimpleTooltip
            content={
              lastSyncAt
                ? `Đồng bộ gần nhất: ${formatRelative(lastSyncAt, now)} (mô phỏng)`
                : 'Đọc lại dữ liệu từ Google Sheets'
            }
            side="bottom"
          >
            <Button
              variant="outline"
              size="sm"
              data-testid="orders-sync-btn"
              disabled={syncing}
              onClick={onSync}
            >
              <RefreshCw className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
              <span>Đồng bộ Google Sheets</span>
            </Button>
          </SimpleTooltip>

          <Button
            variant="primary"
            size="sm"
            data-testid="orders-create-btn"
            onClick={onCreateOrder}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo đơn hàng</span>
            <ExternalLink className="h-3 w-3 opacity-80" />
          </Button>
        </div>
      </div>

      {/* Second compact row: quick status filters + order count & remaining sum */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800/80">
        <div role="tablist" aria-label="Lọc trạng thái đơn hàng" className="flex items-center gap-1">
          {FILTERS.map((item) => {
            const active = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                data-testid={`order-filter-${item.id}`}
                aria-selected={active}
                onClick={() => onFilterChange(item.id)}
                className={cn(
                  'inline-flex h-6.5 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-blue-600/60 bg-blue-50 text-blue-800 dark:border-blue-500/70 dark:bg-blue-950/70 dark:text-blue-200'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    'rounded px-1 text-[11px] font-semibold tabular-nums',
                    active
                      ? 'bg-white/90 text-blue-800 dark:bg-slate-900 dark:text-blue-200'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
                  )}
                >
                  {filterCounts[item.id]}
                </span>
              </button>
            )
          })}
        </div>

        <div
          data-testid="orders-summary"
          className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300"
        >
          <div>
            Số lượng đơn:{' '}
            <strong className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {visibleCount === totalDayCount
                ? `${totalDayCount} đơn`
                : `${visibleCount} / ${totalDayCount} đơn`}
            </strong>
          </div>
          <div className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
          <div>
            Tổng còn phải thu:{' '}
            <strong
              data-testid="orders-total-remaining"
              className="font-bold tabular-nums text-amber-800 dark:text-amber-300"
            >
              {formatVnd(totalRemaining)}
            </strong>
          </div>
        </div>
      </div>
    </header>
  )
}
