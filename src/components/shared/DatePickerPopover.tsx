import { useMemo, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Popover, PopoverContent, PopoverTrigger } from '@/components/ui'
import { parseISODate, toISODate, WEEKDAY_HEADERS_MON_FIRST } from '@/utils/date'
import { getNow } from '@/utils/clock'
import { cn } from '@/utils/cn'

export function DatePickerPopover({
  value,
  onChange,
  orderDates,
}: {
  value: string
  onChange: (iso: string) => void
  /** Set of ISO dates that have at least one order on Google Sheets. */
  orderDates?: Set<string>
}) {
  const [open, setOpen] = useState(false)
  const selected = useMemo(() => parseISODate(value), [value])
  const [viewYear, setViewYear] = useState(() => selected.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => selected.getMonth())

  const handleOpenChange = (next: boolean) => {
    if (next) {
      const d = parseISODate(value)
      setViewYear(d.getFullYear())
      setViewMonth(d.getMonth())
    }
    setOpen(next)
  }

  const todayIso = toISODate(getNow())

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1)
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const offset = (first.getDay() + 6) % 7
    const start = new Date(viewYear, viewMonth, 1 - offset)
    const list: { iso: string; day: number; inMonth: boolean }[] = []
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      list.push({
        iso: toISODate(d),
        day: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
      })
    }
    return list
  }, [viewYear, viewMonth])

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Chọn ngày xem đơn hàng">
          <Calendar className="h-3.5 w-3.5" />
          Chọn ngày
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2.5">
        <div className="flex items-center justify-between gap-1 pb-2">
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => stepMonth(-1)}
            aria-label="Tháng trước"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Tháng {viewMonth + 1}, {viewYear}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => stepMonth(1)}
            aria-label="Tháng sau"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {WEEKDAY_HEADERS_MON_FIRST.map((h) => (
            <div key={h} className="py-1">
              {h}
            </div>
          ))}
        </div>

        <div className="mt-0.5 grid grid-cols-7 gap-0.5">
          {cells.map((c) => {
            const isSelected = c.iso === value
            const isToday = c.iso === todayIso
            const hasOrders = orderDates?.has(c.iso)
            return (
              <button
                key={c.iso}
                type="button"
                onClick={() => {
                  onChange(c.iso)
                  setOpen(false)
                }}
                className={cn(
                  'relative flex h-7 w-full flex-col items-center justify-center rounded text-xs tabular-nums transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-blue-700 font-semibold text-white dark:bg-blue-600'
                    : isToday
                      ? 'border border-blue-500/60 font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-800'
                      : c.inMonth
                        ? 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        : 'text-slate-400 hover:bg-slate-100 dark:text-slate-600 dark:hover:bg-slate-800/60',
                )}
              >
                <span>{c.day}</span>
                {hasOrders && (
                  <span
                    className={cn(
                      'absolute bottom-0.5 h-1 w-1 rounded-full',
                      isSelected ? 'bg-white' : 'bg-blue-600 dark:bg-blue-400',
                    )}
                  />
                )}
              </button>
            )
          })}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Chấm xanh: có đơn
          </span>
          <Button
            variant="subtle"
            size="xs"
            onClick={() => {
              onChange(todayIso)
              setOpen(false)
            }}
          >
            Hôm nay
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
