import { create } from 'zustand'
import type { Order, OrderFilter, OrderStatus } from '@/types'
import { getServices } from '@/services/registry'
import { addDays, toISODate } from '@/utils/date'
import { getNow } from '@/utils/clock'

export interface OrdersState {
  orders: Order[]
  statusOptions: OrderStatus[]
  selectedDate: string
  filter: OrderFilter
  searchQuery: string
  loading: boolean
  syncing: boolean
  error: string | null
  lastSyncAt: string | null
  updatingIds: Record<string, boolean>
  loadInitial: () => Promise<void>
  syncOrders: () => Promise<void>
  setSelectedDate: (isoDate: string) => void
  goPrevDay: () => void
  goNextDay: () => void
  goToday: () => void
  setFilter: (filter: OrderFilter) => void
  setSearchQuery: (query: string) => void
  togglePacked: (orderId: string, packed: boolean) => Promise<Order>
  changeStatus: (orderId: string, status: OrderStatus) => Promise<Order>
}

export const useOrdersStore = create<OrdersState>((set, get) => ({
  orders: [],
  statusOptions: [],
  selectedDate: toISODate(getNow()),
  filter: 'all',
  searchQuery: '',
  loading: false,
  syncing: false,
  error: null,
  lastSyncAt: null,
  updatingIds: {},

  loadInitial: async () => {
    set({ loading: true, error: null })
    try {
      const services = getServices()
      const syncResult = await services.orders.sync()
      if (services.live) {
        // Only the revision-checked workspace publishes live data.
        set({ loading: false, syncing: false })
        return
      }
      const statusOptions = await services.orders.getStatusOptions()
      set({
        orders: syncResult.orders,
        statusOptions,
        lastSyncAt: syncResult.syncedAt,
        loading: false,
        error: null,
      })
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Không tải được dữ liệu đơn hàng.',
      })
    }
  },

  syncOrders: async () => {
    const live = !!getServices().live
    set({ syncing: true, error: live ? get().error : null })
    try {
      const services = getServices()
      const syncResult = await services.orders.sync()
      if (services.live) {
        // Only the revision-checked workspace publishes live data.
        set({ loading: false, syncing: false })
        return
      }
      const statusOptions = await services.orders.getStatusOptions()
      set({
        orders: syncResult.orders,
        statusOptions,
        lastSyncAt: syncResult.syncedAt,
        syncing: false,
        error: null,
      })
    } catch (err) {
      set({
        syncing: false,
        error: err instanceof Error ? err.message : 'Đồng bộ Google Sheets thất bại.',
      })
      throw err
    }
  },

  setSelectedDate: (selectedDate) => set({ selectedDate }),
  goPrevDay: () => set((s) => ({ selectedDate: addDays(s.selectedDate, -1) })),
  goNextDay: () => set((s) => ({ selectedDate: addDays(s.selectedDate, 1) })),
  goToday: () => set({ selectedDate: toISODate(getNow()) }),
  setFilter: (filter) => set({ filter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  togglePacked: async (orderId, packed) => {
    set((s) => ({ updatingIds: { ...s.updatingIds, [orderId]: true } }))
    try {
      const updated = await getServices().orders.setPacked(orderId, packed, get().orders.find(o => o.id === orderId))
      set((s) => {
        const nextUpdating = { ...s.updatingIds }
        delete nextUpdating[orderId]
        return {
          orders: getServices().live ? s.orders : s.orders.map((o) => (o.id === orderId ? updated : o)),
          updatingIds: nextUpdating,
        }
      })
      return updated
    } catch (err) {
      set((s) => {
        const nextUpdating = { ...s.updatingIds }
        delete nextUpdating[orderId]
        return { updatingIds: nextUpdating }
      })
      throw err
    }
  },

  changeStatus: async (orderId, status) => {
    set((s) => ({ updatingIds: { ...s.updatingIds, [orderId]: true } }))
    try {
      const updated = await getServices().orders.updateStatus(orderId, status, get().orders.find(o => o.id === orderId))
      set((s) => {
        const nextUpdating = { ...s.updatingIds }
        delete nextUpdating[orderId]
        return {
          orders: getServices().live ? s.orders : s.orders.map((o) => (o.id === orderId ? updated : o)),
          updatingIds: nextUpdating,
        }
      })
      return updated
    } catch (err) {
      set((s) => {
        const nextUpdating = { ...s.updatingIds }
        delete nextUpdating[orderId]
        return { updatingIds: nextUpdating }
      })
      throw err
    }
  },
}))
