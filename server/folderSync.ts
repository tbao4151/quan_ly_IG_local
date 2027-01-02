import type { Page } from 'playwright'
import type { Conversation, InboxFolder } from '@/types'
import { InboxFailure } from './inboxConnection'
import { labels } from './instagram'

// Merge the three heads, never reorder within a source (including pinned rows).
// Without absolute timestamps the existing source order is the stable fallback.
export function mergedInbox(rows: Conversation[]) {
  const live = rows.filter(row => !row.cached)
  const cached = rows.filter(row => row.cached)
  if (live.some(row => !Number.isFinite(Date.parse(row.lastMessageAt)))) return [...live, ...cached]
  const queues = (['primary', 'general', 'requests'] as const).map(folder => ({
    rows: live.filter(row => row.folder === folder), index: 0,
  }))
  const result: Conversation[] = []
  while (result.length < live.length) {
    let next: typeof queues[number] | undefined
    for (const q of queues) {
      if (q.index < q.rows.length && (!next ||
          Date.parse(q.rows[q.index].lastMessageAt) > Date.parse(next.rows[next.index].lastMessageAt))) next = q
    }
    if (!next) break
    result.push(next.rows[next.index++])
  }
  return [...result, ...cached]
}

// Repair only the displaced background list. No foreground activation, thread
// click or history traversal. Recheck recent interaction and editable content in-page.
export async function restoreList(page: Page, origin: string, source: InboxFolder, from: InboxFolder, checkedAt: number,
  thread?: string) {
  const restored = await page.evaluate(({ origin, source, from, label, checkedAt, thread }) => {
    const last = (window as Window & { flowerInteractionAt?: number }).flowerInteractionAt
    if (location.origin !== origin || (last && last >= checkedAt) ||
        (thread ? ![('/direct/t/' + thread), ('/direct/requests/t/' + thread)].includes(location.pathname.replace(/\/$/, ''))
          : !/^\/direct\/(inbox|requests)\/?$/.test(location.pathname)) ||
        document.querySelector('[role=dialog],[role=menu],input[type=password]') ||
        Array.from(document.querySelectorAll<HTMLElement>('[contenteditable=true],textarea')).some(el =>
          el instanceof HTMLTextAreaElement ? !!el.value : !!el.innerText.trim()) ||
        Array.from(document.querySelectorAll<HTMLInputElement>('input[type=file]')).some(el => el.files?.length))
      return false
    if (source === 'requests' || from === 'requests') {
      // Requests has a separate route and no Primary/General tablist.
      location.assign(source === 'requests' ? '/direct/requests/' : '/direct/inbox/')
      return true
    }
    const pattern = new RegExp(label, 'i')
    const tabs = [...document.querySelectorAll<HTMLElement>('[role=tablist] [role=tab]')].filter(el =>
      el.getClientRects().length && pattern.test((el.getAttribute('aria-label') || el.innerText).trim()))
    if (tabs.length !== 1) return false
    tabs[0].click()
    return true
  }, { origin, source, from, checkedAt, thread, label: labels[source].source })
  if (!restored) throw new InboxFailure('IG_FOLDER_MISMATCH')
}
