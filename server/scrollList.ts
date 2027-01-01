import type { Page } from 'playwright'

// Return only coordinates. This never scrolls the document or a message log.
export function scrollList(page: Page, origin: string, action: 'next' | 'restore' | number) {
  return page.evaluate(({ origin, action }) => {
    if (location.origin !== origin || !/^\/direct\/(inbox|requests)\/?$/.test(location.pathname) ||
        document.querySelector('[role=dialog],[role=menu],input[type=password],iframe[title*="captcha" i]')) return
    const row = document.querySelector('[role=navigation] [role=button] abbr, [role=navigation] a[href*="/direct/t/"]')
    const root = row?.closest('[role=navigation]')
    let list = row?.parentElement
    while (root && list && root.contains(list) && (list.scrollHeight <= list.clientHeight + 2 ||
      !['scroll', 'auto'].includes(getComputedStyle(list).overflowY))) list = list.parentElement
    if (!root || !list || !root.contains(list) || !list.clientHeight ||
        !['scroll', 'auto'].includes(getComputedStyle(list).overflowY)) return
    const w = window as Window & { flowerScan?: { list: Element; start: number; expected: number; touched: boolean } }
    if (typeof action === 'number') {
      if (w.flowerScan) w.flowerScan.touched = true
      list.scrollTop = action
      return list.scrollTop
    }
    if (!w.flowerScan) {
      if (action === 'restore' || list.scrollTop > 1 || document.hasFocus()) return
      w.flowerScan = { list, start: list.scrollTop, expected: list.scrollTop, touched: false }
      const scan = w.flowerScan
      const stop = () => { scan.touched = true }
      for (const event of ['pointerdown', 'wheel', 'focusin']) {
        document.addEventListener(event, stop, { capture: true, passive: true, once: true })
      }
    }
    const scan = w.flowerScan
    if (scan.list !== list || scan.touched || Math.abs(list.scrollTop - scan.expected) > 2) return
    if (action === 'restore') {
      list.scrollTop = scan.start
      scan.touched = true
      return list.scrollTop
    }
    if (document.hasFocus()) return
    const previous = list.scrollTop
    list.scrollTop += Math.floor(list.clientHeight * 0.78)
    scan.expected = list.scrollTop
    return scan.expected > previous + 1 ? scan.expected : undefined
  }, { origin, action })
}
