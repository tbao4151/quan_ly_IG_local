/**
 * Application clock. In development the Demo Tools can shift time forward to
 * simulate "time passing" (unanswered timers, delivery reminders).
 * Production code always has offset 0.
 */
type Listener = (offsetMs: number) => void

let offsetMs = 0
const listeners = new Set<Listener>()

export function getNow(): Date {
  return new Date(Date.now() + offsetMs)
}

export function nowIso(): string {
  return getNow().toISOString()
}

export function getTimeOffset(): number {
  return offsetMs
}

export function setTimeOffset(ms: number): void {
  offsetMs = Math.max(0, ms)
  listeners.forEach((l) => l(offsetMs))
}

export function advanceTime(minutes: number): void {
  setTimeOffset(offsetMs + minutes * 60_000)
}

export function onTimeOffsetChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
