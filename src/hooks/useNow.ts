import { useEffect, useState } from 'react'
import { getNow, onTimeOffsetChange } from '@/utils/clock'

/**
 * Returns the current application time, refreshing every `intervalMs` and
 * immediately whenever Demo Tools shifts the simulated clock offset.
 */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState<Date>(() => getNow())

  useEffect(() => {
    const update = () => setNow(getNow())
    const unsub = onTimeOffsetChange(update)
    const id = window.setInterval(update, intervalMs)
    return () => {
      unsub()
      window.clearInterval(id)
    }
  }, [intervalMs])

  return now
}
