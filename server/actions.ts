import { setTimeout as wait } from 'node:timers/promises'
import type { Page, Locator } from 'playwright'
import type { InboxFolder } from '@/types'
import { attachment, button, checkTarget, labels, type Visible } from './instagram'
import { ensure, SafeError, type Command } from './core'

async function until<T>(check: () => Promise<T | undefined>, guard: () => void, timeout: number) {
  const end = Date.now() + timeout
  do {
    guard()
    const value = await check()
    if (value) return value
    await wait(200)
  } while (Date.now() < end)
  throw new SafeError('Không xác minh được kết quả trên Instagram.')
}

export async function operate(
  c: Command,
  account: string,
  page: Page,
  read: (f: InboxFolder) => Promise<Visible>,
  guard: () => void,
  commit: () => void,
  confirm: () => Promise<void>,
  timeout = 6000,
) {
  const verify = async (open = true) => {
    const state = await read(c.source)
    guard()
    checkTarget(state, account, c, open)
    return state
  }
  const start = await verify(false)
  if (c.action === 'open' || c.action === 'focus') {
    if (c.action === 'focus') await page.bringToFront()
    if (start.thread !== c.id || (c.action === 'open' && start.rows.some((r) => r.id === c.id && r.unread))) {
      const link = page.locator('a[href="/direct/t/' + c.id + '/"], a[href="/direct/t/' + c.id + '"]')
      ensure((await link.count()) === 1)
      await verify(false)
      commit()
      await link.click({ timeout: 2000 })
    }
    return until(
      async () => {
        const state = await read(c.source)
        if (state.thread !== c.id || state.title !== c.name) return
        checkTarget(state, account, c)
        return state
      },
      guard,
      timeout,
    )
  }
  const initial = await verify()
  const exact = async (locator: Locator) => {
    ensure(
      (await locator.count()) === 1 && (await locator.isVisible()) && (await locator.isEnabled()),
      'Instagram không cung cấp thao tác này hoặc giao diện đã thay đổi.',
    )
    const handle = await locator.elementHandle({ timeout: 1000 })
    await verify()
    return handle
  }
  // Final checks and click run on the same DOM node in a single browser task.
  const click = async (locator: Locator, checkDraft = false) => {
    const handle = await exact(locator)
    guard()
    commit()
    const clicked = await handle.evaluate(
      (node, { path, name, text, image, profile }) => {
        if (
          !node.isConnected ||
          !(node instanceof HTMLElement) ||
          !node.getClientRects().length ||
          location.pathname.replace(/\/$/, '') !== path ||
          !Array.from(document.querySelectorAll<HTMLElement>('main header *,[role=main] header *')).some(
            (n) => n.innerText?.trim() === name && n.getClientRects().length,
          ) ||
          !Array.from(document.querySelectorAll('a[href]')).some(
            (a) => a.getAttribute('href') === profile && a.getClientRects().length,
          )
        )
          return false
        if (text !== undefined) {
          const input = document.querySelector<HTMLElement>(
            'main [contenteditable=true][role=textbox],main textarea',
          )
          if (!input || (input instanceof HTMLTextAreaElement ? input.value : input.innerText).trim() !== text)
            return false
        }
        if (image && !document.querySelector('main img[src^="blob:"]')) return false
        node.click()
        return true
      },
      {
        path: '/direct/t/' + c.id,
        name: c.name,
        text: checkDraft ? c.text : undefined,
        image: checkDraft && !!c.image,
        profile: '/' + account + '/',
      },
    )
    ensure(clicked)
  }
  if (c.action === 'send') {
    ensure(c.source !== 'requests', 'Cần chấp nhận tin nhắn trước.')
    const input = page.locator('main [contenteditable=true][role=textbox],main textarea')
    const editor = await exact(input)
    ensure(
      (await editor.evaluate(
        (n) => (n instanceof HTMLTextAreaElement ? n.value : (n as HTMLElement).innerText).trim() === '',
      )) && !(await page.locator('main img[src^="blob:"]').count()),
      'Đang có nội dung nháp trên Instagram. Kiểm tra thủ công.',
    )
    if (c.image) {
      const file = attachment(c.image)
      const target = page.locator('main input[type=file][accept*="image"]')
      ensure((await target.count()) === 1)
      await verify()
      commit()
      await target.setInputFiles(file, { timeout: 2000 })
      await page.locator('main img[src^="blob:"]').waitFor({ timeout: 2500 })
    } else {
      ensure(c.text)
      await editor.fill(c.text, { timeout: 2000 })
    }
    const send = page.locator('main').getByRole('button', { name: labels.send })
    await send.waitFor({ timeout: 1800 })
    const before = await verify()
    ensure(
      JSON.stringify(before.messages) === JSON.stringify(initial.messages),
      'Tin nhắn đã thay đổi. Kiểm tra lại bản nháp trong Chrome.',
    )
    if (c.image) {
      const fileInput = page.locator('main input[type=file][accept*="image"]')
      const bytes = attachment(c.image).buffer
      const matches = await fileInput.evaluate(async (el, encoded) => {
        const files = (el as HTMLInputElement).files
        if (files?.length !== 1) return false
        const data = new Uint8Array(await files[0].arrayBuffer())
        const source = atob(encoded)
        return source.length === data.length && data.every((byte, i) => byte === source.charCodeAt(i))
      }, bytes.toString('base64'))
      ensure(matches, 'Ảnh trong bản nháp đã thay đổi. Kiểm tra Instagram.')
    }
    await click(send, true)
    const old = new Set(before.messages.map((m) => m.id))
    return until(
      async () => {
        const after = await verify()
        const last = after.messages.at(-1)
        if (
          !last ||
          old.has(last.id) ||
          after.messages.length !== before.messages.length + 1 ||
          !before.messages.every((m, i) => after.messages[i]?.id === m.id && after.messages[i]?.text === m.text) ||
          last.direction !== 'outgoing' ||
          (c.image ? last.kind !== 'image' : last.text !== c.text)
        )
          return
        if (last.status === 'failed') throw new SafeError('Instagram báo gửi thất bại.')
        if (last.status === 'sent') return after
      },
      guard,
      timeout,
    )
  }
  ensure(
    c.action === 'accept'
      ? c.source === 'requests'
      : c.action === 'primary'
        ? c.source === 'general'
        : c.action === 'unread'
          ? c.source !== 'requests'
          : c.source === 'primary',
  )
  const destination =
    c.action === 'unread' ? c.source : c.action === 'accept' || c.action === 'primary' ? 'primary' : 'general'
  const action = button(
    page,
    c.action === 'accept'
      ? labels.accept
      : c.action === 'unread'
        ? labels.unread
        : destination === 'general'
          ? labels.moveGeneral
          : labels.movePrimary,
  )
  if (!(await action.count())) {
    const more = await exact(page.getByRole('button', { name: /^(More|Options|Tùy chọn|Xem thêm)$/i }))
    await more.click({ timeout: 1500 })
    await action.waitFor({ timeout: 1500 })
  }
  if (c.action === 'deposit') await confirm()
  if (c.action === 'unread') ensure(!initial.rows.find((r) => r.id === c.id)?.unread)
  else {
    const target = await read(destination)
    ensure(
      target.recognized &&
        target.folder === destination &&
        target.account === account &&
        !target.rows.some((r) => r.id === c.id),
    )
  }
  await click(action)
  if (c.action === 'accept') {
    const primary = page.getByRole('dialog').getByRole('button', { name: labels.primary })
    if (await primary.isVisible()) await click(primary)
  }
  return until(
    async () => {
      const result = await read(destination)
      ensure(result.account === account && result.folder === destination && result.recognized)
      const row = result.rows.find((r) => r.id === c.id && r.displayName === c.name)
      if (!row) return
      if (c.action === 'unread') return row.unread ? result : undefined
      const old = await read(c.source)
      if (
        old.recognized &&
        old.account === account &&
        old.folder === c.source &&
        !old.rows.some((r) => r.id === c.id)
      )
        return result
    },
    guard,
    timeout,
  )
}
