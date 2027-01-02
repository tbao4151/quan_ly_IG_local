import { useAgentStore } from '@/stores/agentStore'
import { MessageSquare, RefreshCw, Search, Timer, X } from 'lucide-react'
import type { BusinessGroup, FolderTab } from '@/types'
import {
  FOLDER_SHORT_LABELS,
  GROUP_LABELS,
  PRIORITY_LABELS,
  type ConversationView,
} from '@/domain/classification'
import { Avatar, EmptyState, ErrorState } from '@/components/shared'
import { Badge, Button, Input, Skeleton } from '@/components/ui'
import { formatDurationShort, formatListTime } from '@/utils/date'
import { cn } from '@/utils/cn'

const FOLDER_TABS: { id: FolderTab; label: string; title: string }[] = [
  { id: 'all', label: 'Tất cả', title: 'Tất cả hộp thư' },
  { id: 'primary', label: 'Chính', title: 'Hộp thư Chính' },
  { id: 'general', label: 'Chung', title: 'Hộp thư Chung' },
  { id: 'requests', label: 'Tin nhắn chờ / Spam', title: 'Tin nhắn chờ / Spam' },
]

const GROUP_TONE: Record<BusinessGroup, 'emerald' | 'sky' | 'violet'> = {
  ordered: 'emerald',
  new: 'sky',
  aftercare: 'violet',
}

function InstagramSync() {
  const sources = useAgentStore(s => s.sources)
  const sync = useAgentStore(s => s.syncInbox)
  const busy = useAgentStore(s => s.requesting || s.syncing)
  const last = useAgentStore(s => s.syncedAt)
  const offline = Object.values(sources).filter(s => s.status !== 'connected')
  return (
    <div className="space-y-1">
      <Button variant="outline" size="sm" className="w-full" data-testid="sync-inbox"
        disabled={busy} onMouseDown={e => e.preventDefault()} onClick={() => void sync()}>
        <RefreshCw className={cn('size-3.5', busy && 'animate-spin')} />
        {busy ? 'Đang đồng bộ…' : 'Đồng bộ Instagram'}
      </Button>
      <p role="status" className="text-center text-[11px] text-slate-500 dark:text-slate-400">
        {3 - offline.length}/3 nguồn · {offline.length
          ? 'Lỗi ' + offline.map(s => FOLDER_SHORT_LABELS[s.source]).join(', ')
          : last ? 'Đã đồng bộ ' + new Date(last).toLocaleTimeString('vi-VN') : 'Đang kiểm tra'}
      </p>
    </div>
  )
}

export function ConversationListPanel({
  width,
  views,
  totalViews,
  selectedId,
  folderTab,
  requestedFolder,
  priorityFilter,
  searchQuery,
  loading,
  error,
  now,
  onSelect,
  onFolderChange,
  onSearchChange,
  onResetFilters,
  onRetry,
}: {
  width: number
  views: ConversationView[]
  totalViews: ConversationView[]
  selectedId: string | null
  folderTab: FolderTab
  requestedFolder?: FolderTab | null
  priorityFilter: keyof typeof PRIORITY_LABELS | null
  searchQuery: string
  loading: boolean
  error: string | null
  now: Date
  onSelect: (id: string) => void
  onFolderChange: (tab: FolderTab) => void
  onSearchChange: (q: string) => void
  onResetFilters: () => void
  onRetry: () => void
}) {
  const native = useAgentStore(s => s.native)
  const counts = useAgentStore(s => s.counts)
  const requestsUnread = totalViews.filter(
    (v) => v.conversation.folder === 'requests' && v.conversation.unread,
  ).length

  return (
    <section
      aria-label="Danh sách hội thoại"
      data-testid="conversation-list-panel"
      style={{ width }}
      className="flex h-full shrink-0 flex-col overflow-hidden bg-white dark:bg-slate-900"
    >
      <div className="shrink-0 space-y-2 border-b border-slate-200 p-2.5 dark:border-slate-800">
        {native && <InstagramSync />}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên khách hàng..."
            aria-label="Tìm kiếm hội thoại theo tên khách hàng"
            data-testid="inbox-search-input"
            className="h-8 pr-7 pl-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Nguồn hộp thư Instagram"
          className="flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          {FOLDER_TABS.map((tab) => {
            const active = folderTab === tab.id
            const stats = tab.id !== 'all' && counts?.[tab.id]
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                title={stats ? `${tab.title} · Đang thấy ${stats.visible} · Trong DOM ${stats.loaded} · Đã quan sát ${stats.observed} lượt dòng · Danh sách có thể chưa tải hết` : tab.title}
                data-testid={`folder-tab-${tab.id}`}
                aria-selected={active}
                aria-busy={requestedFolder === tab.id}
                onClick={() => onFolderChange(tab.id)}
                className={cn(
                  'relative flex h-6.5 items-center justify-center rounded px-1 text-[10.5px] font-medium transition-colors cursor-pointer',
                  tab.id === 'requests' ? 'flex-[2.05]' : 'flex-[0.85]',
                  active
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
                )}
              >
                <span className="truncate">{tab.label}</span>
                {tab.id === 'requests' && requestsUnread > 0 && (
                  <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {requestsUnread}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div data-testid="inbox-scroll" className="flex-1 min-h-0 overflow-y-auto [overflow-anchor:none]">
        {loading ? (
          <div className="space-y-1 p-2" data-testid="conversation-list-loading">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-start gap-2.5 rounded-md p-2">
                <Skeleton className="h-8.5 w-8.5 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={onRetry} />
        ) : views.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-4 w-4" />}
            title="Không có hội thoại phù hợp"
            description={
              priorityFilter || folderTab !== 'all' || searchQuery
                ? 'Thử đổi tab hộp thư hoặc bỏ bộ lọc đang áp dụng.'
                : 'Chưa ghi nhận hội thoại Instagram nào.'
            }
            action={
              (priorityFilter || folderTab !== 'all' || searchQuery) && (
                <Button variant="outline" size="sm" onClick={onResetFilters}>
                  Xem tất cả hội thoại
                </Button>
              )
            }
          />
        ) : (
          <ul role="list" className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {views.map((view, index) => {
              const { conversation: conv, group, unansweredMinutes } = view
              const selected = conv.id === selectedId
              const needsReply = unansweredMinutes !== null
              return (
                <li key={conv.id} data-origin={conv.cached ? 'cache' : 'instagram'}>
                  {conv.cached && !views[index - 1]?.conversation.cached && (
                    <p className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 dark:bg-slate-800">
                      Đã lưu · Chưa xác minh lại
                    </p>
                  )}
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    data-testid={`conv-item-${conv.id}`}
                    data-unread={conv.unread ? 'true' : 'false'}
                    onClick={() => onSelect(conv.id)}
                    className={cn(
                      'flex w-full items-start gap-2.5 border-l-2 px-2.5 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/40',
                      selected
                        ? 'border-l-blue-700 bg-blue-50/80 dark:border-l-blue-400 dark:bg-blue-950/45'
                        : needsReply
                          ? 'border-l-amber-500 bg-amber-50/35 hover:bg-amber-50/65 dark:border-l-amber-400 dark:bg-amber-950/15 dark:hover:bg-slate-800/70'
                          : conv.unread
                            ? 'border-l-transparent bg-slate-50/70 hover:bg-slate-100/80 dark:bg-slate-800/35 dark:hover:bg-slate-800/70'
                            : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50',
                    )}
                  >
                    <div className="relative mt-0.5 shrink-0">
                      <Avatar name={conv.displayName} src={conv.avatarUrl} size="md" />
                      {conv.unread && (
                        <span
                          aria-label={conv.unreadCount ? `${conv.unreadCount} tin nhắn chưa đọc` : 'Chưa đọc'}
                          className={cn("absolute -top-0.5 -right-0.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-900",
                            conv.unreadCount ? "min-w-4 px-1 text-center text-[10px] text-white" : "size-2.5")}
                        >{conv.unreadCount}</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={cn(
                            'truncate text-[13px]',
                            conv.unread
                              ? 'font-semibold text-slate-950 dark:text-white'
                              : 'font-medium text-slate-800 dark:text-slate-100',
                          )}
                        >
                          {conv.displayName}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-[11px] tabular-nums',
                            conv.unread
                              ? 'font-semibold text-blue-700 dark:text-blue-300'
                              : 'text-slate-400 dark:text-slate-500',
                          )}
                        >
                          {conv.lastMessageAt ? formatListTime(conv.lastMessageAt, now) : conv.lastMessageTimeLabel || '—'}
                        </span>
                      </div>

                      <p
                        className={cn(
                          'mt-0.5 truncate text-xs',
                          conv.unread
                            ? 'font-medium text-slate-900 dark:text-slate-100'
                            : 'text-slate-500 dark:text-slate-400',
                        )}
                      >
                        {conv.lastMessagePreview || (conv.cached ? 'Ngoài danh sách đang tải' : '')}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <Badge tone={GROUP_TONE[group]}>{GROUP_LABELS[group]}</Badge>
                        {folderTab === 'all' && (
                          <Badge tone="slate">{FOLDER_SHORT_LABELS[conv.folder]}</Badge>
                        )}
                        {needsReply && (
                          <Badge tone="amber" className="gap-0.5">
                            <Timer className="h-2.5 w-2.5" />
                            Chờ {formatDurationShort(unansweredMinutes)}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
