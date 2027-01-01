import { useEffect, useRef } from 'react'
import { Package } from 'lucide-react'
import type { Order, OrderStatus, StatusTone } from '@/types'
import {
  hasNote,
  isCancelledOrder,
  isPickupMethod,
  ORDER_TABLE_COLUMNS,
  statusTone,
} from '@/domain/orderRules'
import { EmptyState, ErrorState } from '@/components/shared'
import {
  Badge,
  Button,
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui'
import { formatMoney } from '@/utils/format'
import { cn } from '@/utils/cn'

const STATUS_TRIGGER_STYLE: Record<StatusTone, string> = {
  slate:
    'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
  amber:
    'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/80 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200',
  sky:
    'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100/80 dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200',
  blue:
    'border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100/80 dark:border-blue-800 dark:bg-blue-950/70 dark:text-blue-200',
  emerald:
    'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
  rose:
    'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100/80 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-200',
  violet:
    'border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100/80 dark:border-violet-800 dark:bg-violet-950/70 dark:text-violet-200',
}

export function OrdersTable({
  orders,
  statusOptions, stale,
  loading,
  error,
  updatingIds,
  highlightedOrderId,
  hasActiveFilters,
  onClearFilters,
  onRetry,
  onTogglePacked,
  onChangeStatus,
  onViewNote,
  onAcknowledgeHighlight,
}: {
  orders: Order[]
  stale?: boolean
  statusOptions: OrderStatus[]
  loading: boolean
  error: string | null
  updatingIds: Record<string, boolean>
  highlightedOrderId: string | null
  hasActiveFilters: boolean
  onClearFilters: () => void
  onRetry: () => void
  onTogglePacked: (order: Order, nextPacked: boolean) => void
  onChangeStatus: (order: Order, nextStatus: OrderStatus) => void
  onViewNote: (order: Order) => void
  onAcknowledgeHighlight: () => void
}) {
  const highlightedRef = useRef<HTMLTableRowElement | null>(null)

  useEffect(() => {
    if (highlightedOrderId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [highlightedOrderId, orders.length])

  if (loading) {
    return (
      <div className="space-y-2 p-4" data-testid="orders-table-loading">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-md" />
        ))}
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} className="h-full" />
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Package className="h-4 w-4" />}
        title={hasActiveFilters ? 'Không có đơn hàng khớp bộ lọc' : 'Chưa có đơn hàng trong ngày này'}
        description={
          hasActiveFilters
            ? 'Thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc "Tất cả".'
            : 'Chọn ngày khác trên thanh công cụ hoặc đồng bộ lại dữ liệu từ Google Sheets.'
        }
        action={
          hasActiveFilters ? (
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Xóa bộ lọc
            </Button>
          ) : undefined
        }
        className="h-full"
      />
    )
  }

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white dark:bg-slate-950">
      <table
        data-testid="orders-table"
        className="w-full border-collapse text-left text-[12.5px]"
      >
        <colgroup>
          <col className="w-[38px]" />
          <col className="w-[108px]" />
          <col className="w-[98px]" />
          <col className="min-w-[155px]" />
          <col className="w-[54px]" />
          <col className="min-w-[180px]" />
          <col className="w-[86px]" />
          <col className="w-[78px]" />
          <col className="w-[68px]" />
          <col className="w-[78px]" />
          <col className="w-[84px]" />
          <col className="w-[98px]" />
        </colgroup>

        <thead className="sticky top-0 z-10 bg-slate-100 text-[11.5px] font-semibold text-slate-700 shadow-[inset_0_-1px_0_0_var(--border-subtle)] dark:bg-slate-900 dark:text-slate-300">
          <tr>
            <th scope="col" className="px-2 py-2 text-center">
              {ORDER_TABLE_COLUMNS[0]}
            </th>
            <th scope="col" className="px-2 py-2">
              {ORDER_TABLE_COLUMNS[1]}
            </th>
            <th scope="col" className="px-2 py-2">
              {ORDER_TABLE_COLUMNS[2]}
            </th>
            <th scope="col" className="px-2.5 py-2">
              {ORDER_TABLE_COLUMNS[3]}
            </th>
            <th scope="col" className="px-2 py-2 text-center">
              {ORDER_TABLE_COLUMNS[4]}
            </th>
            <th scope="col" className="px-2.5 py-2">
              {ORDER_TABLE_COLUMNS[5]}
            </th>
            <th scope="col" className="px-2 py-2">
              {ORDER_TABLE_COLUMNS[6]}
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              {ORDER_TABLE_COLUMNS[7]}
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              {ORDER_TABLE_COLUMNS[8]}
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              {ORDER_TABLE_COLUMNS[9]}
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              {ORDER_TABLE_COLUMNS[10]}
            </th>
            <th scope="col" className="px-2 py-2">
              {ORDER_TABLE_COLUMNS[11]}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
          {orders.map((order) => {
            const busy = stale || Boolean(updatingIds[order.id]) || (order.allowedStatuses !== undefined && !order.version)
            const cancelled = isCancelledOrder(order)
            const tone = statusTone(order.status)
            const noteExists = hasNote(order)
            const infoLines = (order.info ?? '').split(/\r?\n/).filter((l) => l.trim().length > 0)
            const allowed = order.allowedStatuses ?? statusOptions
            const options = allowed.includes(order.status)
              ? allowed
              : [order.status, ...allowed].filter(Boolean)
            const isHighlighted = highlightedOrderId === order.id

            return (
              <tr
                key={order.id}
                ref={isHighlighted ? highlightedRef : undefined}
                data-testid={`order-row-${order.id}`}
                onClick={() => isHighlighted && onAcknowledgeHighlight()}
                className={cn(
                  'align-top transition-colors',
                  isHighlighted
                    ? 'bg-blue-50/90 ring-2 ring-inset ring-blue-500/60 dark:bg-blue-950/50'
                    : cancelled
                      ? 'bg-slate-50/70 opacity-65 dark:bg-slate-900/40'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-900/60',
                )}
              >
                {/* 1. Gói */}
                <td className="px-2 py-2.5 text-center align-middle">
                  <div className="flex items-center justify-center">
                    <Checkbox
                      checked={order.packed}
                      disabled={busy || order.canPack === false}
                      data-testid={`order-packed-${order.id}`}
                      aria-label={`Đánh dấu đã gói hoa cho ${order.customerName}`}
                      onCheckedChange={(checked) => onTogglePacked(order, checked === true)}
                    />
                  </div>
                </td>

                {/* 2. Tình trạng */}
                <td className="px-2 py-2 align-top">
                  <Select
                    value={order.status}
                    disabled={busy || !allowed.length}
                    onValueChange={(next) => onChangeStatus(order, next)}
                  >
                    <SelectTrigger
                      data-testid={`order-status-${order.id}`}
                      aria-label={`Tình trạng đơn của ${order.customerName}`}
                      className={cn('h-7 px-2 text-xs font-medium', STATUS_TRIGGER_STYLE[tone])}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>

                {/* 3. Tên */}
                <td className="px-2 py-2.5 font-semibold text-slate-900 break-words dark:text-slate-100">
                  {order.customerName}
                </td>

                {/* 4. Mô tả */}
                <td className="px-2.5 py-2.5 leading-snug text-slate-800 whitespace-pre-wrap break-words dark:text-slate-200">
                  {order.description}
                </td>

                {/* 5. Giờ */}
                <td className="px-2 py-2.5 text-center font-bold tabular-nums text-slate-950 dark:text-white">
                  {order.receiveTime || '—'}
                </td>

                {/* 6. Thông tin (preserve every line without truncation) */}
                <td className="px-2.5 py-2.5 leading-snug text-slate-700 break-words dark:text-slate-300">
                  {infoLines.length === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    <div className="space-y-0.5">
                      {infoLines.map((line, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            idx === 0 && 'font-medium text-slate-900 dark:text-slate-100',
                          )}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
                </td>

                {/* 7. Ship */}
                <td className="px-2 py-2.5">
                  <Badge tone={isPickupMethod(order.shippingMethod) ? 'sky' : 'slate'}>
                    {order.shippingMethod || '—'}
                  </Badge>
                </td>

                {/* 8. Giá */}
                <td className="px-2 py-2.5 text-right font-medium tabular-nums text-slate-800 dark:text-slate-200">
                  {order.priceText ?? formatMoney(order.price)}
                </td>

                {/* 9. Tiền ship */}
                <td className="px-2 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-400">
                  {order.shippingFeeText ?? formatMoney(order.shippingFee)}
                </td>

                {/* 10. Cọc */}
                <td className="px-2 py-2.5 text-right font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                  {order.depositText ?? formatMoney(order.deposit)}
                </td>

                {/* 11. Còn lại (exact value from Google Sheets, never recomputed) */}
                <td
                  data-testid={`order-remaining-${order.id}`}
                  className={cn(
                    'px-2 py-2.5 text-right font-bold tabular-nums',
                    (order.remaining ?? 0) > 0 && !cancelled
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-slate-500 dark:text-slate-400',
                  )}
                >
                  {order.remainingText ?? formatMoney(order.remaining)}
                </td>

                {/* 12. Note */}
                <td className="px-2 py-2 align-top">
                  {!noteExists ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500">No</span>
                  ) : (
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone="amber">{order.note}</Badge>
                      <Button
                        variant="subtle"
                        size="xs"
                        data-testid={`order-note-btn-${order.id}`}
                        onClick={() => onViewNote(order)}
                      >
                        Xem nội dung
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
