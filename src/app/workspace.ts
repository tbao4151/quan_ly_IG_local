import type { Live } from '@/services/live'
import type { AppNotification } from '@/types'
import { useSettingsStore, useOrdersStore, useInboxStore, useAgentStore, useNotificationsStore } from '@/stores'
import { getServices } from '@/services/registry'
import { toast } from 'sonner'
import { buildSpeechText } from '@/domain/notificationRules'
import { isActiveOrder } from '@/domain/orderRules'

export function connectWorkspace(live: Live) {
  const speech = getServices().speech
  let closed = false
  let speaking = false
  type Job = { item: AppNotification; preview?: string; minutes?: number }
  const queue: Job[] = []
  const drain = async () => {
    if (speaking) return
    speaking = true
    try {
      while (!closed && queue.length) {
        const { item, preview, minutes } = queue.shift()!
        const settings = useSettingsStore.getState().settings
        if (
          !settings.speech.enabled ||
          !settings.notificationTypes[item.type].speak ||
          Date.now() - Date.parse(item.createdAt) > 45000
        )
          continue
        if (item.type === 'unanswered') {
          const c = useInboxStore.getState().conversations.find((c) => c.id === item.conversationId)
          if (!c || c.unread || c.lastMessageDirection !== 'incoming' || !c.seenAt || c.seenAt > item.createdAt)
            continue
        }
        if (
          item.type === 'delivery_reminder' &&
          !useOrdersStore.getState().orders.some((o) => o.id === item.orderId && isActiveOrder(o))
        )
          continue
        const text = buildSpeechText(
          item.type,
          { customerName: item.customerName, content: preview, minutes },
          settings.speech.readMessageContent,
        )
        await speech.speak(text, settings.speech)
      }
    } finally {
      speaking = false
    }
  }
  useOrdersStore.setState({ loading: true })
  useInboxStore.setState({ loadingConversations: true })
  void useSettingsStore
    .getState()
    .loadVoices()
    .then(() => {
      if (!closed && !useSettingsStore.getState().voices.length)
        toast.warning('Chrome chưa có giọng tiếng Việt ngoại tuyến. Kiểm tra Cài đặt giọng nói Windows.')
    })
  const disconnect = live.subscribe(
    (patch, event) => {
      if (event.type === 'message.send.started') useInboxStore.setState({ queued: false })
      const { settings, links, agent, sheets, items } = patch
      if (settings && links) useSettingsStore.setState({ settings, manualLinks: links })
      if (agent) {
        useAgentStore.setState({ native: !!agent.native, counts: agent.counts, cache: agent.cache, syncedAt: agent.syncedAt, syncing: agent.syncing })
        const old = useInboxStore.getState()
        const previous = new Map(old.conversations.map((c) => [c.id, c]))
        const conversations = agent.conversations.map((c) => {
          const existing = previous.get(c.id)
          return existing && JSON.stringify(existing) === JSON.stringify(c) ? existing : c
        })
        const late = event.type !== 'snapshot' && (agent.selectionVersion ?? 0) < old.selectionVersion
        const selected = agent.native ? (late ? old.verifiedId : agent.unverified ? null : agent.selected) : old.selectedConversationId
        const id = conversations.find(c => c.id === selected)?.id ?? null
        const warning = agent.statuses.find(
          (s) => s.status === 'login_required' || s.status === 'lost' || s.status === 'error',
        )
        if (warning && warning.status !== useAgentStore.getState().sources[warning.source].status)
          toast.warning(warning.message)
        for (const status of agent.statuses) useAgentStore.getState().applyState(status)
        useInboxStore.setState({
          conversations,
          verifiedFolder: agent.verifiedFolder ?? null,
          folderTab: agent.native && !old.requestedFolder && old.folderTab !== 'all' && agent.verifiedFolder
            ? agent.verifiedFolder : old.folderTab,
          selectedConversationId: agent.native && old.requestedId ? old.selectedConversationId : id,
          verifiedId: id,
          selectionVersion: late ? old.selectionVersion : agent.selectionVersion ?? 0,
          navigationError: late ? old.navigationError : agent.unverified
            ? agent.verificationError ?? 'Đang xác minh hội thoại trên Instagram…' : null,
          messagesByConversation: id ? { [id]: agent.messages.filter((m) => m.conversationId === id) } : {},
          loadingConversations: false,
          error: !conversations.length && warning ? (warning.message ?? null) : null,
        })
      }
      if (sheets) {
        useSettingsStore.setState({ sheetsConnection: sheets.state })
        const error =
          sheets.state.status === 'connected' ? null : (sheets.state.message ?? 'Chưa kết nối Google Sheets.')
        useOrdersStore.setState({
          orders: sheets.orders,
          lastSyncAt: sheets.syncedAt,
          statusOptions: sheets.statusOptions,
          loading: false,
          error,
        })
      }
      if (items) useNotificationsStore.setState({ items, loaded: true })
      if (event.type === 'notification.updated' && event.payload?.item) {
        const { item, minutes, preview } = event.payload
        if (item.type === 'delivery_reminder' || item.type === 'ordered_message')
          queue.unshift({ item, minutes, preview })
        else queue.push({ item, minutes, preview })
        queue.splice(8)
        void drain()
      }
    },
    () => {
      const error = 'Mất kết nối backend. Dữ liệu có thể đã cũ. Đang kết nối lại…'
      queue.length = 0
      speech.cancel()
      useAgentStore.setState({ syncing: false })
      useInboxStore.setState({ loadingConversations: false, error, verifiedId: null,
        conversations: useInboxStore.getState().conversations.map(row => ({ ...row, cached: true })),
        selectedConversationId: null, navigationError: error })
      useOrdersStore.setState({ loading: false, error })
      useSettingsStore.setState({ sheetsConnection: { status: 'error', message: error } })
      for (const prev of Object.values(useAgentStore.getState().sources))
        useAgentStore.getState().applyState({ ...prev, status: 'lost', message: error })
    },
  )
  return () => {
    closed = true
    disconnect()
    speech.cancel()
  }
}
