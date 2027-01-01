// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { chromium, type Page, type Browser } from 'playwright'
import { attachment, inspect, Verification } from './instagram'
import { operate } from './actions'
import type { Command } from './core'
import type { InboxFolder } from '@/types'

const html = `<!doctype html><meta charset=utf-8>
<a href="/shop/" aria-label="Profile">Shop</a>
<button role=tab aria-selected=true>Chính</button>
<nav><a href="/direct/t/123/">Test<br>Ping<time datetime="2027-01-01T12:00:00Z"></time></a></nav>
<main><header><h2>Test</h2></header>
<div role=log><div role=row aria-label="Test"><span dir=auto>Ping</span></div></div>
<textarea></textarea><button id=send>Send</button>
<button id=mark>Đánh dấu là chưa đọc</button>
<button id=move>Move to General</button>
<button id=accept>Accept</button></main>`
const server = createServer((_, r) => {
  r.setHeader('Content-Type', 'text/html;charset=utf-8')
  r.end(html)
})
let browser: Browser, origin: string, page: Page
const command: Command = {
  id: '123',
  key: randomUUID(),
  name: 'Test',
  source: 'primary',
  action: 'send',
  text: '<script>test</script>',
}
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw Error()
  origin = 'http://127.0.0.1:' + addr.port
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined })
  page = await browser.newPage()
  page.setDefaultTimeout(2000)
}, 20000)
afterAll(async () => {
  await browser?.close()
  server.close()
})
const read = () => inspect(page, origin)
async function setup() {
  await page.goto(origin + '/direct/t/123/')
  await page.evaluate(() => {
    document.querySelector('#send')!.addEventListener('click', () => {
      const row = document.createElement('div')
      row.setAttribute('role', 'row')
      row.setAttribute('aria-label', 'You sent')
      row.innerHTML = '<span dir=auto></span><span role=status>Sent</span>'
      row.firstChild!.textContent = document.querySelector('textarea')!.value
      document.querySelector('[role=log]')!.append(row)
    })
    document
      .querySelector('#mark')!
      .addEventListener('click', () => document.querySelector('nav a')!.setAttribute('aria-label', 'Unread'))
  })
}
it.each([
  ['Chính', 'primary'],
  ['General', 'general'],
  ['Message requests', 'requests'],
])('recognizes %s, previews and unread markers', async (label, folder) => {
  await setup()
  await page.getByRole('tab').evaluate((el, text) => (el.textContent = text), label)
  expect((await read()).folder).toBe(folder)
  expect((await read()).rows[0].lastMessagePreview).toBe('Ping')
  await page.locator('#mark').click()
  expect((await read()).rows[0].unread).toBe(true)
})
it('verifies outgoing text as text and the native unread action', async () => {
  await setup()
  const commit = vi.fn()
  const result = await operate(command, 'shop', page, read, vi.fn(), commit, vi.fn())
  expect(result.messages.at(-1)).toMatchObject({ text: command.text, status: 'sent' })
  expect(commit).toHaveBeenCalledTimes(1)
  await operate({ ...command, action: 'unread' }, 'shop', page, read, vi.fn(), commit, vi.fn())
  expect((await read()).rows[0].unread).toBe(true)
})
it('never proceeds on a changed target, draft, challenge or ambiguous selector', async () => {
  await setup()
  const run = () => operate(command, 'shop', page, read, vi.fn(), vi.fn(), vi.fn())
  await page.locator('textarea').fill('draft')
  await expect(run()).rejects.toThrow('nháp')
  await page.locator('h2').evaluate((el) => (el.textContent = 'Other'))
  await expect(run()).rejects.toThrow('xác minh')
  await page.locator('h2').evaluate((el) => (el.textContent = 'Try again later'))
  await expect(read()).rejects.toBeInstanceOf(Verification)
  await setup()
  await page.locator('nav').evaluate((el) => (el.innerHTML += el.innerHTML))
  expect((await read()).recognized).toBe(false)
  expect(() => attachment('data:image/png;base64,ZmFrZQ==')).toThrow()
})
it('does not repeat a send when no confirmation appears', async () => {
  await setup()
  await page.locator('#send').evaluate((el) => el.replaceWith(el.cloneNode(true)))
  const commit = vi.fn()
  await expect(operate(command, 'shop', page, read, vi.fn(), commit, vi.fn(), 150)).rejects.toThrow('xác minh')
  expect(commit).toHaveBeenCalledTimes(1)
})
it.each(['accept', 'general'] as const)(
  'requires the thread in the destination and gone from the source for %s',
  async (action) => {
    await setup()
    const source = action === 'accept' ? 'requests' : 'primary'
    const destination = action === 'accept' ? 'primary' : 'general'
    if (source === 'requests') await page.getByRole('tab').evaluate((el) => (el.textContent = 'Requests'))
    const initial = await read()
    await page.locator(action === 'accept' ? '#accept' : '#move').evaluate((el) =>
      el.addEventListener('click', () => {
        document.querySelector('nav')!.innerHTML = '<p>No messages</p>'
      }),
    )
    const tabs = async (f: InboxFolder) => {
      const state = await read()
      return f === source
        ? state
        : {
            ...initial,
            folder: destination as InboxFolder,
            rows: state.rows.length ? [] : initial.rows.map((r) => ({ ...r, folder: destination as InboxFolder })),
          }
    }
    const result = await operate({ ...command, action, source }, 'shop', page, tabs, vi.fn(), vi.fn(), vi.fn())
    expect(result.folder).toBe(destination)
  },
)
it('rejects a falsely labelled image and detects a selected PNG without reading disk paths', () => {
  expect(() => attachment('data:image/jpeg;base64,' + Buffer.alloc(40).toString('base64'))).toThrow()
  expect(
    attachment(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKNoAAAAASUVORK5CYII=',
    ).name,
  ).toBe('image.png')
})
it('detects a closed tab', async () => {
  const closed = await browser.newPage()
  await closed.goto(origin + '/direct/inbox/')
  await closed.close()
  await expect(inspect(closed, origin)).rejects.toThrow()
})
