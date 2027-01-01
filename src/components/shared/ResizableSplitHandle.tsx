import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from '@/utils/cn'

export function ResizableSplitHandle({
  ariaLabel,
  direction = 1,
  value,
  min,
  max,
  defaultValue,
  onChange,
  className,
}: {
  ariaLabel: string
  /** 1 when dragging right increases width (left panel), -1 when dragging left increases width (right panel). */
  direction?: 1 | -1
  value: number
  min: number
  max: number
  defaultValue: number
  onChange: (next: number) => void
  className?: string
}) {
  const dragStart = useRef<{ x: number; startValue: number } | null>(null)

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStart.current = { x: e.clientX, startValue: value }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    const delta = (e.clientX - dragStart.current.x) * direction
    const next = Math.min(max, Math.max(min, dragStart.current.startValue + delta))
    onChange(next)
  }

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    dragStart.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      onChange(Math.min(max, Math.max(min, value - 12 * direction)))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      onChange(Math.min(max, Math.max(min, value + 12 * direction)))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onChange(defaultValue)
    }
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={() => onChange(defaultValue)}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative z-10 flex w-1 shrink-0 cursor-col-resize items-center justify-center bg-slate-200/80 transition-colors hover:bg-blue-500 focus-visible:bg-blue-600 focus-visible:outline-none dark:bg-slate-800 dark:hover:bg-blue-500',
        className,
      )}
    >
      <span className="pointer-events-none absolute inset-y-0 -inset-x-1" />
    </div>
  )
}
