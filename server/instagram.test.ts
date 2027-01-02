// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { chromium, type Page, type Browser } from 'playwright'
import { activeRow, previewVersion, uniqueTarget } from './navigation'
import { launchAgentBrowser } from './agentBrowser'
import { attachment, inspect, Verification } from './instagram'
import { inboxError, validateInbox, waitForInbox } from './inboxConnection'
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
  browser = await chromium.launch({
    chromiumSandbox: true,
    channel: process.env.PW_CHANNEL ?? (process.platform === 'win32' ? 'chrome' : undefined),
  })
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
// Reconstructed from the visible structure only. No production HTML or customer data.
function buttonInbox(folder: string, profile = 'shop', heading = 'shop') {
  return `<a href="/${profile}/" role="link"><span hidden>Profile</span></a>
    <main><div role="navigation" aria-label="Thread list">
      <div role="button"><h2 dir="auto"><span>${heading}</span></h2></div>
      <div role="tablist"><div role="tab" aria-selected="true">${folder}</div>
      <div role="tab" aria-selected="false">Requests (1)</div></div>
      <div role="button"><span dir="auto"><span><span title="Mai Anh">Mai Anh</span></span></span>
        <div><span dir="auto"><span>Unread</span></span>
        <div><span aria-hidden="true">·</span><span dir="auto"><abbr aria-label="an hour ago">1h</abbr></span></div></div>
      </div>
    </div></main>`
}

it.each(['Primary', 'Chính', 'General', 'Chung'])('reads a %s preview without inventing a thread ID', async (text) => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox(text))
  const state = await read()
  const folder = ['Primary', 'Chính'].includes(text) ? 'primary' : 'general'
  expect(validateInbox(state, 'Shop', folder)).toBeUndefined()
  expect(state.rows).toHaveLength(1)
  expect(state.rows[0]).toMatchObject({
    folder, displayName: 'Mai Anh', lastMessagePreview: 'Unread', unread: false,
    readOnly: true, lastMessageAt: '', lastMessageTimeLabel: '1h', instagramUrl: '',
  })
  expect(state.rows[0].id).toMatch(/^view:/)
  expect((await read()).rows[0].id).toBe(state.rows[0].id)
  await page.locator('span[title]').evaluate(el => el.setAttribute('title', 'Mai Lan'))
  expect((await read()).recognized).toBe(false)
  await page.locator('span[title]').evaluate(el => { el.textContent = 'Mai Lan' })
  expect((await read()).rows[0].id).not.toBe(state.rows[0].id)
})

it.each([['Message requests', 'Profile', 'Unread'], ['Tin nhắn đang chờ', 'Trang cá nhân', 'Chưa đọc']])(
  'checks %s against its own route, hidden profile caption and unread suffix',
  async (heading, profile, unread) => {
    await page.goto(origin + '/direct/requests/')
    await page.setContent(buttonInbox('Primary').replace('>Profile<', '>' + profile + '<'))
    await page.locator('[role=tablist]').evaluate(el => el.remove())
    await page.locator('h2').evaluate((el, text) => { el.textContent = text }, heading)
    await page.locator('div[role=button]').last().evaluate((el, text) => {
      const mark = document.createElement('div')
      mark.textContent = text
      el.append(mark)
    }, unread)
    const state = await read()
    expect(validateInbox(state, 'shop', 'requests')).toBeUndefined()
    expect(state.rows[0].unread).toBe(true)
    await page.evaluate(() => history.replaceState({}, '', '/direct/inbox/'))
    expect(validateInbox(await read(), 'shop', 'requests')).toBe('IG_FOLDER_SELECTOR')
  },
)

it('distinguishes missing settings, missing selectors, conflicting and wrong accounts and incomplete rows', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary', 'another'))
  const reason = async () => validateInbox(await read(), 'shop', 'primary')
  expect(await reason()).toBe('IG_ACCOUNT_CONFLICT')
  await page.locator('a').evaluate(el => el.remove())
  expect(await reason()).toBeUndefined()
  expect(validateInbox(await read(), '', 'primary')).toBe('IG_ACCOUNT_MISSING')
  expect(validateInbox(await read(), 'other', 'primary')).toBe('IG_ACCOUNT_MISMATCH')
  expect(validateInbox(await read(), 'shop', 'general')).toBe('IG_FOLDER_MISMATCH')
  await page.locator('abbr').evaluate(el => el.remove())
  expect(await reason()).toBe('IG_ROWS_SELECTOR')
  await page.locator('h2').evaluate(el => el.remove())
  expect(await reason()).toBe('IG_ACCOUNT_SELECTOR')
  await page.locator('main').evaluate(el => el.innerHTML = '<div role="progressbar"></div>')
  expect(await reason()).toBe('IG_LOADING')
  expect(inboxError(new Error('sensitive payload'))).toBe('IG_DOM')
})

it('waits for hydration and replacement of stale rows after a list tab switch', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary'))
  const first = await read()
  const switched = { ...first, folder: 'general' as const }
  const refreshed = { ...switched, rows: [{ ...first.rows[0], id: 'view:other' }] }
  const sequence = [{ ...first, loading: true }, { ...first, recognized: false }, first, switched, refreshed]
  const select = vi.fn(async () => { expect(sequence).toHaveLength(2) })
  const ready = await waitForInbox(async () => sequence.shift() ?? refreshed, 'shop', 'general', select)
  expect(ready).toBe(refreshed)
  expect(select).toHaveBeenCalledTimes(1)
  await expect(waitForInbox(read, 'wrong', 'general', select)).rejects.toMatchObject({ code: 'IG_ACCOUNT_MISMATCH' })
  expect(select).toHaveBeenCalledTimes(1)
})

it('uses a sandboxed persistent profile with an explicit pipe and no unsafe Playwright defaults', async () => {
  const launch = vi.spyOn(chromium, 'launchPersistentContext').mockRejectedValue(new Error('test launch'))
  try {
    await expect(launchAgentBrowser('test-profile')).rejects.toThrow('test launch')
    expect(launch).toHaveBeenCalledWith('test-profile', expect.objectContaining({
      chromiumSandbox: true, ignoreDefaultArgs: true, channel: 'chrome', headless: false,
      args: ['--user-data-dir=test-profile', '--profile-directory=Default', '--remote-debugging-pipe',
        '--enable-automation', '--no-first-run', '--no-default-browser-check', 'https://www.instagram.com/direct/inbox/',
        'https://www.instagram.com/direct/inbox/', 'https://www.instagram.com/direct/requests/'],
    }))
  } finally {
    launch.mockRestore()
  }
})

it('distinguishes Instagram’s explicit empty Requests message from a customer preview', async () => {
  await page.goto(origin + '/direct/requests/')
  await page.setContent('<a href="/shop/" aria-label="Profile"></a><h2>Message requests</h2>' +
    '<main><div role="navigation"><span>Chats will appear here after you send or receive a message</span></div></main>')
  await page.locator('a').evaluate(el => { el.textContent = 'Shop' })
  expect((await read()).recognized).toBe(true)
  await page.locator('span').evaluate(el => el.setAttribute('role', 'button'))
  expect((await read()).recognized).toBe(false)
})

it('opens only the current verified button, reads a selected thread and preserves drafts', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary') + '<textarea></textarea>')
  await page.bringToFront()
  const state = await read()
  const row = state.rows[0]
  const input = { key: randomUUID(), id: row.id, source: row.folder, version: previewVersion(row) }
  expect(uniqueTarget(state, 'shop', input)).toEqual(row)
  expect(() => uniqueTarget(state, 'other', input)).toThrow()
  const target = { row, account: 'shop' }
  await page.locator('textarea').fill('draft')
  expect((await inspect(page, origin, target, true)).clicked).toBe(false)
  await page.locator('textarea').fill('')
  await page.locator('abbr').evaluate(el => { el.textContent = '2h' })
  expect(() => uniqueTarget({ ...state, rows: [{ ...row, lastMessageTimeLabel: '2h' }] }, 'shop', input)).toThrow()
  expect((await inspect(page, origin, target, true)).clicked).toBe(false)
  await page.locator('abbr').evaluate(el => { el.textContent = '1h' })
  await page.locator('div[role=button]').last().evaluate(el => {
    el.addEventListener('click', () => {
      history.pushState({}, '', '/direct/t/789/')
      el.setAttribute('aria-selected', 'true')
      document.querySelector('main')!.insertAdjacentHTML('beforeend', '<header><h2>Mai Anh</h2></header>')
    })
  })
  const began = performance.now()
  expect((await inspect(page, origin, target, true)).clicked).toBe(true)
  const after = await read()
  expect(activeRow(after)?.id).toBe(row.id)
  expect(activeRow({ ...after, title: 'Other' })).toBeUndefined()
  expect(performance.now() - began).toBeLessThan(2000)
})

it('rejects duplicate names, remounted rows and a changed folder without any clicks', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary'))
  const row = (await read()).rows[0]
  const target = { row, account: 'shop' }
  await page.locator('[role=button]').last().evaluate(el => el.after(el.cloneNode(true)))
  expect((await inspect(page, origin, target, true)).clicked).toBe(false)
  await page.locator('[role=button]').nth(1).evaluate(el => el.remove())
  expect((await inspect(page, origin, target, true)).clicked).toBe(false)
  await page.getByRole('tab').first().evaluate(el => { el.textContent = 'General' })
  expect((await inspect(page, origin, target, true)).clicked).toBe(false)
})

it('ignores a numeric counter but accepts a structured numeric display name', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary').replaceAll('Mai Anh', '1'))
  await page.locator('[role=navigation]').evaluate(el => {
    el.insertAdjacentHTML('beforeend', '<div role="button"><span title="1">1</span></div>')
  })
  const state = await read()
  expect(state.recognized).toBe(true)
  expect(state.rows.map(row => row.displayName)).toEqual(['1'])
})

it('recognizes a Direct profile-link header without relying on browser focus or message headings', async () => {
  await page.goto(origin + '/direct/t/123/')
  await page.setContent(buttonInbox('Primary'))
  await page.locator('[role=button]').last().evaluate(el => el.setAttribute('aria-selected', 'true'))
  await page.locator('main').evaluate(el => el.insertAdjacentHTML('beforeend',
    '<a role="link" href="/buyer/"><div><h2 dir="auto"><span title="Mai Anh">Mai Anh</span></h2></div></a>' +
    '<div role="article"><a role="link" href="/other/"><h2 dir="auto">Other</h2></a></div>'))
  const state = await read()
  expect(state.title).toBe('Mai Anh')
  expect(activeRow({ ...state, focused: false })?.id).toBe(state.rows[0].id)
  expect(activeRow({ ...state, rowEvidence: 'ambiguous' })).toBeUndefined()
  expect(activeRow({ ...state, selectedRow: undefined })).toBeUndefined()
  await page.locator('a[href="/buyer/"]').evaluate(el => el.remove())
  expect((await read()).title).toBeUndefined()
})

it('keeps a mounted renamed row with unchanged picture but invalidates its old click version', async () => {
  await page.goto(origin + '/direct/inbox/')
  await page.setContent(buttonInbox('Primary').replace('<abbr', '<img src="/10000_11111_22222_n.jpg"><abbr'))
  const first = (await read()).rows[0]
  await page.locator('span[title]').evaluate(el => { el.setAttribute('title', 'Customer B'); el.textContent = 'Customer B' })
  const next = (await read()).rows[0]
  expect(next.id).toBe(first.id)
  expect(previewVersion(next)).not.toBe(previewVersion(first))
  await page.locator('img').evaluate(img => { img.setAttribute('src', '/10000_11111_22223_n.jpg') })
  expect((await read()).rows[0].id).not.toBe(first.id)
})

it('detects a closed tab', async () => {
  const closed = await browser.newPage()
  await closed.goto(origin + '/direct/inbox/')
  await closed.close()
  await expect(inspect(closed, origin)).rejects.toThrow()
})
