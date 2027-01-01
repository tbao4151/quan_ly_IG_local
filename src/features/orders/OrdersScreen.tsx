import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { Order, OrderStatus } from '@/types'
import {
  countByFilter,
  orderMatchesFilter,
  orderMatchesSearch,
  ordersForDate,
  sumRemaining,
} from '@/domain/orderRules'
import { AppsScriptPromptDialog, NoteContentModal } from '@/components/shared'
import { useCreateOrderLauncher } from '@/hooks/useCreateOrderLauncher'
import { useNow } from '@/hooks/useNow'
import { useNavigationStore, useOrdersStore } from '@/stores'
import { OrdersToolbar } from './OrdersToolbar'
import { OrdersTable } from './OrdersTable'

export function OrdersScreen() {
  const now = useNow(30_000)
  const [noteOrder, setNoteOrder] = useState<Order | null>(null)
  const { promptOpen, setPromptOpen, launchCreateOrder, goToSettings } =
    useCreateOrderLauncher()

  const orders = useOrdersStore((s) => s.orders)
  const statusOptions = useOrdersStore((s) => s.statusOptions)
  const selectedDate = useOrdersStore((s) => s.selectedDate)
  const filter = useOrdersStore((s) => s.filter)
  const searchQuery = useOrdersStore((s) => s.searchQuery)
  const loading = useOrdersStore((s) => s.loading)
  const syncing = useOrdersStore((s) => s.syncing)
  const error = useOrdersStore((s) => s.error)
  const lastSyncAt = useOrdersStore((s) => s.lastSyncAt)
  const updatingIds = useOrdersStore((s) => s.updatingIds)

  const loadInitial = useOrdersStore((s) => s.loadInitial)
  const syncOrders = useOrdersStore((s) => s.syncOrders)
  const setSelectedDate = useOrdersStore((s) => s.setSelectedDate)
  const goPrevDay = useOrdersStore((s) => s.goPrevDay)
  const goNextDay = useOrdersStore((s) => s.goNextDay)
  const goToday = useOrdersStore((s) => s.goToday)
  const setFilter = useOrdersStore((s) => s.setFilter)
  const setSearchQuery = useOrdersStore((s) => s.setSearchQuery)
  const togglePacked = useOrdersStore((s) => s.togglePacked)
  const changeStatus = useOrdersStore((s) => s.changeStatus)

  const highlightedOrderId = useNavigationStore((s) => s.highlightedOrderId)
  const setHighlightedOrderId = useNavigationStore((s) => s.setHighlightedOrderId)

  const orderDates = useMemo(() => {
    const set = new Set<string>()
    for (const o of orders) {
      const d = o.groupDate || o.receiveDate
      if (d) set.add(d)
    }
    return set
  }, [orders])

  const dayOrders = useMemo(() => ordersForDate(orders, selectedDate), [orders, selectedDate])
  const filterCounts = useMemo(() => countByFilter(dayOrders), [dayOrders])

  const visibleOrders = useMemo(
    () =>
      dayOrders.filter(
        (o) => orderMatchesFilter(o, filter) && orderMatchesSearch(o, searchQuery),
      ),
    [dayOrders, filter, searchQuery],
  )

  const totalRemaining = useMemo(() => sumRemaining(visibleOrders), [visibleOrders])

  const handleSync = async () => {
    try {
      await syncOrders()
      toast.success('Đã đồng bộ lại dữ liệu đơn hàng từ Google Sheets.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đồng bộ thất bại.')
    }
  }

  const handleTogglePacked = async (order: Order, nextPacked: boolean) => {
    try {
      await togglePacked(order.id, nextPacked)
      toast.success(
        nextPacked
          ? `Đã đánh dấu Gói xong đơn của ${order.customerName}.`
          : `Đã bỏ đánh dấu Gói đơn của ${order.customerName}.`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cập nhật cột Gói thất bại.')
    }
  }

  const handleChangeStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return
    try {
      await changeStatus(order.id, nextStatus)
      toast.success(`Đã cập nhật trạng thái đơn của ${order.customerName} thành "${nextStatus}".`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại.')
    }
  }

  return (
    <div data-testid="screen-orders" className="flex h-full w-full flex-col overflow-hidden">
      <OrdersToolbar
        selectedDate={selectedDate}
        orderDates={orderDates}
        filter={filter}
        filterCounts={filterCounts}
        visibleCount={visibleOrders.length}
        totalDayCount={dayOrders.length}
        totalRemaining={totalRemaining}
        searchQuery={searchQuery}
        syncing={syncing}
        lastSyncAt={lastSyncAt}
        now={now}
        onPrevDay={() => {
          setHighlightedOrderId(null)
          goPrevDay()
        }}
        onNextDay={() => {
          setHighlightedOrderId(null)
          goNextDay()
        }}
        onToday={() => {
          setHighlightedOrderId(null)
          goToday()
        }}
        onSelectDate={(iso) => {
          setHighlightedOrderId(null)
          setSelectedDate(iso)
        }}
        onFilterChange={setFilter}
        onSearchChange={setSearchQuery}
        onSync={() => void handleSync()}
        onCreateOrder={() => void launchCreateOrder()}
      />

      {error && orders.length > 0 && <p role="status" className="px-3 text-xs text-amber-700 dark:text-amber-300">
        Dữ liệu cũ, chỉ đọc. {lastSyncAt && new Date(lastSyncAt).toLocaleString('vi-VN')} · {error}
      </p>}
      <OrdersTable
        orders={visibleOrders}
        statusOptions={statusOptions}
        loading={loading}
        error={orders.length ? null : error}
        stale={!!error}
        updatingIds={updatingIds}
        highlightedOrderId={highlightedOrderId}
        hasActiveFilters={filter !== 'all' || searchQuery.trim().length > 0}
        onClearFilters={() => {
          setFilter('all')
          setSearchQuery('')
        }}
        onRetry={() => void loadInitial()}
        onTogglePacked={(order, next) => void handleTogglePacked(order, next)}
        onChangeStatus={(order, next) => void handleChangeStatus(order, next)}
        onViewNote={setNoteOrder}
        onAcknowledgeHighlight={() => setHighlightedOrderId(null)}
      />

      <NoteContentModal
        order={noteOrder}
        open={noteOrder !== null}
        onOpenChange={(open) => !open && setNoteOrder(null)}
      />

      <AppsScriptPromptDialog
        open={promptOpen}
        onOpenChange={setPromptOpen}
        onGoToSettings={goToSettings}
      />
    </div>
  )
}
