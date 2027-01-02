import { getServices } from '@/services/registry'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildConversationView,
  countPriorities,
  matchesFolderTab,
  matchesNameSearch,
  matchesPriority,
  sortByLastMessage,
} from '@/domain/classification'
import { ResizableSplitHandle } from '@/components/shared'
import { useNow } from '@/hooks/useNow'
import {
  useAgentStore,
  useInboxStore,
  useNavigationStore,
  useOrdersStore,
  useSettingsStore,
} from '@/stores'
import type { Order } from '@/types'
import { PriorityBar } from './PriorityBar'
import { ConversationListPanel } from './ConversationListPanel'
import { NativeChromePanel } from './NativeChromePanel'
import { ChatPanel } from './ChatPanel'
import { OrderInfoPanel } from './OrderInfoPanel'

const MIN_CHAT_WIDTH = 360

export function InboxScreen() {
  const native = useAgentStore(s => s.native)
  const now = useNow(15_000)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(1280)

  const conversations = useInboxStore((s) => s.conversations)
  const messagesByConversation = useInboxStore((s) => s.messagesByConversation)
  const selectedId = useInboxStore((s) => s.selectedConversationId)
  const requested = useInboxStore(s => s.requestedId)
  const navigationError = useInboxStore(s => s.navigationError)
  const selectFolder = useInboxStore(s => s.selectFolder)
  const requestedFolder = useInboxStore(s => s.requestedFolder)
  const folderTab = useInboxStore((s) => s.folderTab)
  const priorityFilter = useInboxStore((s) => s.priorityFilter)
  const searchQuery = useInboxStore((s) => s.searchQuery)
  const loadingConversations = useInboxStore((s) => s.loadingConversations)
  const loadingMessagesId = useInboxStore((s) => s.loadingMessagesId)
  const queued=useInboxStore(s=>s.queued)
  const sendingMessage = useInboxStore((s) => s.sendingMessage)
  const movingConversationId = useInboxStore((s) => s.movingConversationId)
  const error = useInboxStore((s) => s.error)

  const loadConversations = useInboxStore((s) => s.loadConversations)
  const selectConversation = useInboxStore((s) => s.selectConversation)
  const sendMessage = useInboxStore((s) => s.sendMessage)
  const markAsUnread = useInboxStore((s) => s.markAsUnread)
  const acceptRequest = useInboxStore((s) => s.acceptRequest)
  const moveToGeneral = useInboxStore((s) => s.moveToGeneral)
  const moveToPrimary = useInboxStore((s) => s.moveToPrimary)
  const setFolderTab = useInboxStore((s) => s.setFolderTab)
  const togglePriorityFilter = useInboxStore((s) => s.togglePriorityFilter)
  const clearPriorityFilter = useInboxStore((s) => s.clearPriorityFilter)
  const setSearchQuery = useInboxStore((s) => s.setSearchQuery)

  const orders = useOrdersStore((s) => s.orders)
  const orderError = useOrdersStore(s=>s.error)
  const syncingOrders = useOrdersStore((s) => s.syncing)
  const syncOrders = useOrdersStore((s) => s.syncOrders)
  const setSelectedDate = useOrdersStore((s) => s.setSelectedDate)

  const unansweredThreshold = useSettingsStore(
    (s) => s.settings.reminders.unansweredMinutes,
  )
  const manualLinks = useSettingsStore((s) => s.manualLinks)
  const linkConversationOrder = useSettingsStore((s) => s.linkConversationOrder)

  const leftWidth = useNavigationStore((s) => s.inboxLeftWidth)
  const rightWidth = useNavigationStore((s) => s.inboxRightWidth)
  const rightCollapsed = useNavigationStore((s) => s.inboxRightCollapsed)
  const setInboxLeftWidth = useNavigationStore((s) => s.setInboxLeftWidth)
  const setInboxRightWidth = useNavigationStore((s) => s.setInboxRightWidth)
  const toggleInboxRightPanel = useNavigationStore((s) => s.toggleInboxRightPanel)
  const setScreen = useNavigationStore((s) => s.setScreen)
  const setHighlightedOrderId = useNavigationStore((s) => s.setHighlightedOrderId)

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) setContainerWidth(w)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const allViews = useMemo(() => {
    const views = conversations.map(c => buildConversationView(c, orders, manualLinks, now, unansweredThreshold))
    // Native snapshots already carry Instagram's visual order, including pins.
    return native ? views : sortByLastMessage(views)
  }, [conversations, orders, manualLinks, now, unansweredThreshold, native])

  const priorityCounts = useMemo(() => countPriorities(allViews), [allViews])

  const filteredViews = useMemo(
    () =>
      allViews.filter(
        (v) =>
          matchesFolderTab(v.conversation, folderTab) &&
          matchesPriority(v, priorityFilter) &&
          matchesNameSearch(v.conversation, searchQuery),
      ),
    [allViews, folderTab, priorityFilter, searchQuery],
  )

  const verifiedId = useInboxStore(s => s.verifiedId)
  const verification = native ? requestedFolder ? 'Đang xác minh thẻ Instagram…' : requested ? 'Đang xác minh hội thoại…' : navigationError : null
  const orderBindingId = native ? (!verification && selectedId === verifiedId ? verifiedId : null) : selectedId
  const activeView = useMemo(
    () => allViews.find((v) => v.conversation.id === orderBindingId) ?? null,
    [allViews, orderBindingId],
  )

  // Keep left + right panels clamped to container width so middle chat panel never gets squeezed
  const maxSideBudget = Math.max(460, containerWidth - MIN_CHAT_WIDTH)
  const effectiveRightWidth = rightCollapsed
    ? 0
    : Math.min(rightWidth, Math.max(270, Math.floor(maxSideBudget * 0.52)))
  const effectiveLeftWidth = Math.min(
    leftWidth,
    Math.max(230, maxSideBudget - effectiveRightWidth),
  )

  const handleOpenOrderInTable = (order: Order) => {
    const targetDate = order.groupDate || order.receiveDate
    if (targetDate) setSelectedDate(targetDate)
    setHighlightedOrderId(order.id)
    setScreen('orders')
  }

  return (
    <div data-testid="screen-inbox" className="flex h-full w-full flex-col overflow-hidden">
      {getServices().live && orderError && <div role="status" className="px-3 text-xs text-amber-700 dark:text-amber-300">Đối chiếu đơn chưa cập nhật. {orderError}</div>}
      <PriorityBar
        counts={priorityCounts}
        activeFilter={priorityFilter}
        onToggle={togglePriorityFilter}
        onClear={clearPriorityFilter}
        rightCollapsed={rightCollapsed}
        onToggleRightPanel={toggleInboxRightPanel}
      />

      <div ref={containerRef} className="flex min-h-0 flex-1 overflow-hidden">
        <ConversationListPanel
          width={effectiveLeftWidth}
          views={filteredViews}
          totalViews={allViews}
          selectedId={requested ?? selectedId}
          folderTab={folderTab}
          requestedFolder={requestedFolder}
          priorityFilter={priorityFilter}
          searchQuery={searchQuery}
          loading={loadingConversations}
          error={error}
          now={now}
          onSelect={(id) => void selectConversation(id)}
          onFolderChange={tab => native ? void selectFolder(tab) : setFolderTab(tab)}
          onSearchChange={setSearchQuery}
          onResetFilters={() => {
            setFolderTab('all')
            clearPriorityFilter()
            setSearchQuery('')
          }}
          onRetry={() => void loadConversations()}
        />

        <ResizableSplitHandle
          ariaLabel="Điều chỉnh chiều rộng danh sách hội thoại"
          direction={1}
          value={effectiveLeftWidth}
          min={230}
          max={380}
          defaultValue={268}
          onChange={setInboxLeftWidth}
        />

        {native ? <NativeChromePanel /> : <ChatPanel
          key={selectedId ?? 'none'}
          view={activeView}
          messages={selectedId ? (messagesByConversation[selectedId] ?? []) : []}
          loadingMessages={Boolean(selectedId && loadingMessagesId === selectedId)}
          sending={sendingMessage}
          queued={queued}
          moving={Boolean(selectedId && movingConversationId === selectedId)}
          now={now}
          onSendMessage={async (input) => {
            if (!selectedId) return
            await sendMessage(selectedId, input)
          }}
          onMarkAsUnread={async () => {
            if (!selectedId) return
            await markAsUnread(selectedId)
          }}
          onAcceptRequest={async () => {
            if (!selectedId) return
            await acceptRequest(selectedId)
          }}
          onMoveToGeneral={async () => {
            if (!selectedId) return
            await moveToGeneral(selectedId)
          }}
          onMoveToPrimary={async () => {
            if (!selectedId) return
            await moveToPrimary(selectedId)
          }}
        />}

        {!rightCollapsed && (
          <>
            <ResizableSplitHandle
              ariaLabel="Điều chỉnh chiều rộng panel đơn hàng"
              direction={-1}
              value={effectiveRightWidth}
              min={270}
              max={420}
              defaultValue={308}
              onChange={setInboxRightWidth}
            />
            <OrderInfoPanel
              key={JSON.stringify([selectedId,requested,activeView?.match.order?.version,orderError])}
              verification={verification}
              width={effectiveRightWidth}
              view={orderError && activeView ? {...activeView,canConfirmDeposit:false} : activeView}
              syncing={syncingOrders}
              movingFolder={Boolean(selectedId && movingConversationId === selectedId)}
              onCollapse={toggleInboxRightPanel}
              onSyncSheets={syncOrders}
              onSelectManualOrder={(orderId) => {
                if (!orderBindingId || !activeView) return
                linkConversationOrder(activeView.conversation.nativeThreadId ?? orderBindingId, orderId)
              }}
              onOpenOrderInTable={handleOpenOrderInTable}
              onConfirmDepositMoveGeneral={async () => {
                if (!selectedId) return
                const order=activeView?.match.order
                if(!order || orderError) throw new Error('Cần đồng bộ đơn trước khi xác nhận.')
                const live = getServices().live
                if (native && live && activeView) {
                  await live.openNative(activeView.conversation, order)
                  return
                }
                await moveToGeneral(selectedId, order)
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}
