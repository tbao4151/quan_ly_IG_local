import { toast } from 'sonner'
import { FOLDER_SHORT_LABELS } from '@/domain/classification'
import { create } from 'zustand'
import type { AgentSourceState, InboxFolder } from '@/types'
import { getServices } from '@/services/registry'
import { nowIso } from '@/utils/clock'

const DEFAULT_SOURCES: Record<InboxFolder, AgentSourceState> = {
  primary: {
    source: 'primary',
    status: 'disconnected',
    message: 'Chế độ mô phỏng — Browser Agent chưa được triển khai.',
    updatedAt: nowIso(),
  },
  general: {
    source: 'general',
    status: 'disconnected',
    message: 'Chế độ mô phỏng — Browser Agent chưa được triển khai.',
    updatedAt: nowIso(),
  },
  requests: {
    source: 'requests',
    status: 'disconnected',
    message: 'Chế độ mô phỏng — Browser Agent chưa được triển khai.',
    updatedAt: nowIso(),
  },
}

export interface AgentState {
  native: boolean
  cache?: import('@/services/live').Snapshot['agent']['cache']
  syncedAt?: string
  syncing?: boolean
  requesting: boolean
  syncInbox: (reset?: boolean) => Promise<void>
  counts?: import('@/services/live').Snapshot['agent']['counts']
  sources: Record<InboxFolder, AgentSourceState>
  loading: boolean
  reconnecting: Record<InboxFolder, boolean>
  load: () => Promise<void>
  reconnect: (source: InboxFolder) => Promise<AgentSourceState>
  reconnectAll: () => Promise<void>
  applyState: (state: AgentSourceState) => void
}

export const useAgentStore = create<AgentState>((set, get) => ({
  native: false,
  requesting: false,
  syncInbox: async (reset = false) => {
    const live = getServices().live
    if (!live || get().requesting || get().syncing) return
    set({ requesting: true })
    try {
      const result = await live.syncInbox(reset)
      const failed = result.statuses.filter(s => s.status !== 'connected')
      if (failed.length) toast.error('Chưa đồng bộ được ' + failed.map(s => FOLDER_SHORT_LABELS[s.source]).join(', ') + '. Xem trạng thái trong Cài đặt.')
      else toast.success(reset ? 'Đã reset cache và nạp các dòng đang có trên Instagram.' : 'Đã đồng bộ Instagram từ 3 nguồn đang tải.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không đồng bộ được Instagram.')
    } finally {
      set({ requesting: false })
    }
  },
  sources: { ...DEFAULT_SOURCES },
  loading: false,
  reconnecting: { primary: false, general: false, requests: false },

  load: async () => {
    set({ loading: true })
    try {
      const list = await getServices().browserAgent.getStatuses()
      const next = { ...get().sources }
      for (const s of list) next[s.source] = s
      set({ sources: next, loading: false })
    } catch {
      set({ loading: false })
    }
  },

  reconnect: async (source) => {
    set((s) => ({ reconnecting: { ...s.reconnecting, [source]: true } }))
    try {
      const result = await getServices().browserAgent.reconnect(source)
      set((s) => ({
        sources: { ...s.sources, [source]: result },
        reconnecting: { ...s.reconnecting, [source]: false },
      }))
      return result
    } catch (err) {
      const failed: AgentSourceState = {
        source,
        status: 'error',
        message: err instanceof Error ? err.message : 'Kết nối lại thất bại.',
        updatedAt: nowIso(),
      }
      set((s) => ({
        sources: { ...s.sources, [source]: failed },
        reconnecting: { ...s.reconnecting, [source]: false },
      }))
      return failed
    }
  },

  reconnectAll: async () => {
    await Promise.all([
      get().reconnect('primary'),
      get().reconnect('general'),
      get().reconnect('requests'),
    ])
  },

  applyState: (state) =>
    set((s) => ({
      sources: { ...s.sources, [state.source]: state },
    })),
}))
