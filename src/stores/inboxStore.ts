import { toast } from 'sonner'
import { create } from 'zustand'
import type {
  Conversation,
  Order,
  FolderTab,
  InboxEvent,
  Message,
  OutgoingMessageInput,
  PriorityFilter,
} from '@/types'
import { getServices } from '@/services/registry'

let navigationTicket = 0
export interface InboxState {
  requestedId: string | null
  verifiedId: string | null
  selectionVersion: number
  navigationError: string | null
  conversations: Conversation[]
  messagesByConversation: Record<string, Message[]>
  selectedConversationId: string | null
  requestedFolder: Conversation['folder'] | null
  verifiedFolder: Conversation['folder'] | null
  selectFolder: (tab: FolderTab) => Promise<void>
  folderTab: FolderTab
  priorityFilter: PriorityFilter | null
  searchQuery: string
  loadingConversations: boolean
  loadingMessagesId: string | null
  sendingMessage: boolean
  queued: boolean
  movingConversationId: string | null
  error: string | null
  loadConversations: () => Promise<void>
  selectConversation: (id: string | null, options?: { markRead?: boolean }) => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  sendMessage: (conversationId: string, input: OutgoingMessageInput) => Promise<Message>
  markAsUnread: (conversationId: string) => Promise<Conversation>
  acceptRequest: (conversationId: string) => Promise<Conversation>
  moveToGeneral: (conversationId: string, order?: Order) => Promise<Conversation>
  moveToPrimary: (conversationId: string) => Promise<Conversation>
  setFolderTab: (tab: FolderTab) => void
  togglePriorityFilter: (filter: PriorityFilter) => void
  clearPriorityFilter: () => void
  setSearchQuery: (query: string) => void
  applyEvent: (event: InboxEvent) => void
}

function replaceConversation(list: Conversation[], updated: Conversation): Conversation[] {
  const exists = list.some((c) => c.id === updated.id)
  return exists ? list.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...list]
}

export const useInboxStore = create<InboxState>((set, get) => ({
  requestedId: null,
  verifiedId: null,
  selectionVersion: 0,
  navigationError: null,
  conversations: [],
  messagesByConversation: {},
  selectedConversationId: null,
  requestedFolder: null,
  verifiedFolder: null,
  folderTab: 'all',
  priorityFilter: null,
  searchQuery: '',
  loadingConversations: false,
  loadingMessagesId: null,
  sendingMessage: false,
  queued: false,
  movingConversationId: null,
  error: null,

  loadConversations: async () => {
    const live = getServices().live
    if (live) {
      await live.refreshSelection().catch(() => set({ error: 'Không tải được danh sách hội thoại.' }))
      return
    }
    set({ loadingConversations: true, error: null })
    try {
      const conversations = await getServices().inbox.listConversations()
      const sorted = [...conversations].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
      const currentSelected = get().selectedConversationId
      const nextSelected =
        currentSelected && sorted.some((c) => c.id === currentSelected)
          ? currentSelected
          : getServices().isMock
            ? (sorted[0]?.id ?? null)
            : null
      set({
        conversations: sorted,
        selectedConversationId: nextSelected,
        loadingConversations: false,
      })
      if (nextSelected && !get().messagesByConversation[nextSelected]) {
        await get().loadMessages(nextSelected)
      }
    } catch (err) {
      set({
        loadingConversations: false,
        error: err instanceof Error ? err.message : 'Không tải được danh sách hội thoại.',
      })
    }
  },

  selectConversation: async (id, options) => {
    const live = getServices().live
    const current = get().conversations.find(c => c.id === id)
    if (current?.cached && current.readOnly && !current.lastMessagePreview && live) {
      toast.info('Dòng đã lưu chưa có mã hội thoại. Hãy chọn trực tiếp trong danh sách Instagram.')
      return
    }
    if (current?.previewVersion && live) {
      const ticket = ++navigationTicket
      set({ requestedFolder: null, requestedId: current.id, loadingMessagesId: current.id, navigationError: null })
      try {
        const verified = await live.openNative(current)
        if (ticket !== navigationTicket) return
        if (verified.id === current.id && verified.selectionVersion >= get().selectionVersion)
          set({ verifiedId: verified.id, selectionVersion: verified.selectionVersion, navigationError: null })
      } catch (error) {
        if (ticket !== navigationTicket) return
        const message = error instanceof Error ? error.message : 'Kiểm tra hội thoại trực tiếp trong Chrome.'
        if (message.startsWith('[IG_SUPERSEDED]')) return
        // Reconcile once without another click. A draft may have kept the old
        // verified thread open, or the new header may have finished loading.
        try {
          await live.refreshSelection()
        } catch {
          if (ticket === navigationTicket) set({ verifiedId: null, navigationError: message })
        }
        if (ticket !== navigationTicket || get().verifiedId === current.id) return
        if (get().navigationError || !get().verifiedId) set({ navigationError: message })
        if (!get().navigationError) toast.error(message)
      } finally {
        if (ticket === navigationTicket)
          set({ requestedId: null, loadingMessagesId: null, selectedConversationId: get().verifiedId })
      }
      return
    }
    navigationTicket++
    set({ selectedConversationId: id, requestedId: null, navigationError: null })
    if (!id) return
    if (getServices().live) {
      await get().loadMessages(id)
      return
    }
    const markRead = options?.markRead ?? true
    const conv = get().conversations.find((c) => c.id === id)
    await Promise.all([
      get().messagesByConversation[id] ? Promise.resolve() : get().loadMessages(id),
      markRead && conv?.unread
        ? getServices()
            .inbox.markAsRead(id)
            .then((updated) => {
              set((s) => ({ conversations: replaceConversation(s.conversations, updated) }))
            })
        : Promise.resolve(),
    ])
  },

  loadMessages: async (conversationId) => {
    set({ loadingMessagesId: conversationId, error: null })
    try {
      const msgs = await getServices().inbox.getMessages(conversationId)
      set((s) => ({
        messagesByConversation: getServices().live
          ? s.selectedConversationId === conversationId
            ? { [conversationId]: msgs }
            : s.messagesByConversation
          : { ...s.messagesByConversation, [conversationId]: msgs },
        loadingMessagesId: s.loadingMessagesId === conversationId ? null : s.loadingMessagesId,
      }))
    } catch (err) {
      set((s) => ({
        loadingMessagesId: s.loadingMessagesId === conversationId ? null : s.loadingMessagesId,
        error: err instanceof Error ? err.message : 'Không tải được nội dung hội thoại.',
      }))
    }
  },

  sendMessage: async (conversationId, input) => {
    if (get().sendingMessage || get().selectedConversationId !== conversationId)
      throw new Error('Hãy kiểm tra lại người nhận.')
    set({ sendingMessage: true, queued: !!getServices().live })
    try {
      const message = await getServices().inbox.sendMessage(conversationId, input)
      if (getServices().live) {
        set({ sendingMessage: false, queued: false })
        return message
      }
      const conversations = await getServices().inbox.listConversations()
      set((s) => ({
        sendingMessage: false,
        conversations,
        messagesByConversation: {
          ...s.messagesByConversation,
          [conversationId]: [...(s.messagesByConversation[conversationId] ?? []), message],
        },
      }))
      return message
    } catch (err) {
      set({ sendingMessage: false, queued: false })
      throw err
    }
  },

  markAsUnread: async (conversationId) => {
    const updated = await getServices().inbox.markAsUnread(conversationId)
    set((s) => ({ conversations: replaceConversation(s.conversations, updated) }))
    return updated
  },

  acceptRequest: async (conversationId) => {
    set({ movingConversationId: conversationId })
    try {
      const updated = await getServices().inbox.acceptRequest(conversationId)
      set((s) => ({
        conversations: replaceConversation(s.conversations, updated),
        movingConversationId: null,
        folderTab: s.folderTab === 'requests' ? 'primary' : s.folderTab,
      }))
      return updated
    } catch (err) {
      set({ movingConversationId: null })
      throw err
    }
  },

  moveToGeneral: async (conversationId, order) => {
    set({ movingConversationId: conversationId })
    try {
      const updated = await getServices().inbox.moveToGeneral(conversationId, order)
      set((s) => ({
        conversations: replaceConversation(s.conversations, updated),
        movingConversationId: null,
      }))
      return updated
    } catch (err) {
      set({ movingConversationId: null })
      throw err
    }
  },

  moveToPrimary: async (conversationId) => {
    set({ movingConversationId: conversationId })
    try {
      const updated = await getServices().inbox.moveToPrimary(conversationId)
      set((s) => ({
        conversations: replaceConversation(s.conversations, updated),
        movingConversationId: null,
      }))
      return updated
    } catch (err) {
      set({ movingConversationId: null })
      throw err
    }
  },

  selectFolder: async (tab) => {
    const live = getServices().live
    if (tab === 'all' || !live) return get().setFolderTab(tab)
    const ticket = ++navigationTicket
    set({ requestedFolder: tab, requestedId: null, loadingMessagesId: null })
    try {
      await live.focusTab(tab)
      if (ticket === navigationTicket && get().verifiedFolder === tab) set({ folderTab: tab })
    } catch (e) {
      if (ticket !== navigationTicket) return
      if (e instanceof Error && !e.message.startsWith('[IG_SUPERSEDED]')) toast.error(e.message)
      await live.refreshSelection().catch(() => {})
    } finally {
      if (ticket === navigationTicket) {
        const { folderTab, verifiedFolder } = get()
        set({ requestedFolder: null, folderTab: folderTab === 'all' ? 'all' : verifiedFolder ?? folderTab })
      }
    }
  },
  setFolderTab: (folderTab) => {
    if (get().requestedFolder) navigationTicket++
    set({ folderTab, requestedFolder: null })
  },
  togglePriorityFilter: (filter) => set((s) => ({ priorityFilter: s.priorityFilter === filter ? null : filter })),
  clearPriorityFilter: () => set({ priorityFilter: null }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  applyEvent: (event) => {
    if (event.type === 'message.received') {
      set((s) => {
        const existing = s.messagesByConversation[event.conversation.id]
        return {
          conversations: replaceConversation(s.conversations, event.conversation),
          messagesByConversation: existing
            ? { ...s.messagesByConversation, [event.conversation.id]: [...existing, event.message] }
            : s.messagesByConversation,
        }
      })
    } else if (event.type === 'conversation.updated') {
      set((s) => ({ conversations: replaceConversation(s.conversations, event.conversation) }))
    } else if (event.type === 'conversation.seen') {
      set((s) => ({
        conversations: s.conversations.map((c) =>
          c.id === event.conversationId ? { ...c, unread: false, seenAt: event.seenAt } : c,
        ),
      }))
    }
  },
}))
