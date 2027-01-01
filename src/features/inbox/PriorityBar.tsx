import { HeartHandshake, Package, PanelRight, Timer, UserPlus, X } from 'lucide-react'
import type { PriorityFilter } from '@/types'
import { PRIORITY_LABELS, PRIORITY_ORDER } from '@/domain/classification'
import { Button, SimpleTooltip } from '@/components/ui'
import { cn } from '@/utils/cn'

const ICONS: Record<PriorityFilter, typeof Package> = {
  ordered: Package,
  new: UserPlus,
  unanswered: Timer,
  aftercare: HeartHandshake,
}

const DOT_CLASS: Record<PriorityFilter, string> = {
  ordered: 'bg-emerald-600 dark:bg-emerald-400',
  new: 'bg-sky-600 dark:bg-sky-400',
  unanswered: 'bg-amber-600 dark:bg-amber-400',
  aftercare: 'bg-violet-600 dark:bg-violet-400',
}

const ACTIVE_CLASS: Record<PriorityFilter, string> = {
  ordered:
    'border-emerald-600/60 bg-emerald-50 text-emerald-900 dark:border-emerald-500/70 dark:bg-emerald-950/70 dark:text-emerald-200',
  new:
    'border-sky-600/60 bg-sky-50 text-sky-900 dark:border-sky-500/70 dark:bg-sky-950/70 dark:text-sky-200',
  unanswered:
    'border-amber-600/60 bg-amber-50 text-amber-900 dark:border-amber-500/70 dark:bg-amber-950/70 dark:text-amber-200',
  aftercare:
    'border-violet-600/60 bg-violet-50 text-violet-900 dark:border-violet-500/70 dark:bg-violet-950/70 dark:text-violet-200',
}

export function PriorityBar({
  counts,
  activeFilter,
  onToggle,
  onClear,
  rightCollapsed,
  onToggleRightPanel,
}: {
  counts: Record<PriorityFilter, number>
  activeFilter: PriorityFilter | null
  onToggle: (filter: PriorityFilter) => void
  onClear: () => void
  rightCollapsed: boolean
  onToggleRightPanel: () => void
}) {
  return (
    <header
      data-testid="inbox-priority-bar"
      className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        <span className="mr-1 hidden text-[11.5px] font-medium text-slate-500 sm:inline dark:text-slate-400">
          Ưu tiên:
        </span>
        {PRIORITY_ORDER.map((key) => {
          const Icon = ICONS[key]
          const active = activeFilter === key
          return (
            <button
              key={key}
              type="button"
              data-testid={`priority-filter-${key}`}
              aria-pressed={active}
              onClick={() => onToggle(key)}
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                active
                  ? ACTIVE_CLASS[key]
                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800',
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASS[key])} />
              <Icon className="h-3.5 w-3.5 opacity-80" />
              <span>{PRIORITY_LABELS[key]}</span>
              <span
                className={cn(
                  'ml-0.5 rounded px-1.5 py-0.2 text-[11px] font-semibold tabular-nums',
                  active
                    ? 'bg-white/80 text-current dark:bg-slate-900/70'
                    : 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
                )}
              >
                {counts[key]}
              </span>
            </button>
          )
        })}

        {activeFilter && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onClear}
            aria-label="Bỏ lọc nhóm ưu tiên"
            className="ml-0.5 shrink-0 text-slate-500"
          >
            <X className="h-3 w-3" />
            Bỏ lọc
          </Button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <SimpleTooltip
          content={rightCollapsed ? 'Mở panel thông tin đơn hàng' : 'Thu gọn panel thông tin đơn hàng'}
          side="bottom"
        >
          <Button
            variant={rightCollapsed ? 'subtle' : 'ghost'}
            size="sm"
            data-testid="toggle-order-panel"
            onClick={onToggleRightPanel}
            aria-expanded={!rightCollapsed}
          >
            <PanelRight className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {rightCollapsed ? 'Mở đơn hàng' : 'Đơn hàng'}
            </span>
          </Button>
        </SimpleTooltip>
      </div>
    </header>
  )
}
