import { useState } from 'react'
import { avatarColor, initials } from '@/utils/format'
import { cn } from '@/utils/cn'

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string
  src?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
        ? 'h-10 w-10 text-[13px]'
        : 'h-8.5 w-8.5 text-xs'

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={cn('shrink-0 rounded-full object-cover border border-slate-200 dark:border-slate-700', sizeClass, className)}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none',
        avatarColor(name),
        sizeClass,
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
