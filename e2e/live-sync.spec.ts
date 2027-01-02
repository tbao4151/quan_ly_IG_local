import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Storage } from '../server/storage'
import { application } from '../server/application'
import { createDefaultSettings } from '../src/domain/settingsRules'

const html = `<!doctype html><meta charset="utf-8"><a href="/shop/" aria-label="Profile">Shop</a>
<main><div role="navigation"><div role="tablist"><button role="tab" aria-selected="true">Primary</button>
<button role="tab">General</button></div><div id="rows" style="display:flex;flex-direction:column"></div></div>
<header hidden><h2>B</h2></header><textarea></textarea></main>
<script>
const rows = document.querySelector('#rows')
function populate(base) {
  rows.replaceChildren()
  for (const [index, name] of ['A','B','C','D'].entries()) {
    const link = document.createElement('a')
    link.href = '/direct/t/' + (base + index) + '/'
    link.innerHTML = name + '<br><span>old</span><time datetime="2027-01-01T10:00:00Z"></time>'
    link.onclick = e => {
      e.preventDefault()
      link.setAttribute('aria-current', 'page')
      document.querySelector('header').hidden = false
      history.pushState({}, '', link.href)
    }
    rows.append(link)
  }
}
populate(100)
const tabs = document.querySelectorAll('[role=tab]')
tabs[0].onclick = () => {
  tabs[0].setAttribute('aria-selected','true')
  tabs[1].setAttribute('aria-selected','false')
  populate(100)
}
tabs[1].onclick = () => {
  tabs[0].setAttribute('aria-selected','false')
  tabs[1].setAttribute('aria-selected','true')
  populate(200)
}
if (location.pathname.includes('requests')) {
  document.querySelector('[role=tablist]').outerHTML='<h2>Message requests</h2>'
  populate(300)
}
</script>`

test('Direct pushes D ahead of A B C on all sources and keeps the active draft and pinned order', async ({ browser, page }) => {
  test.setTimeout(45000)
  const context = await browser.newContext()
  const origin = 'http://127.0.0.1:5295'
  await context.route('**/*', route => route.request().url().startsWith(origin + '/direct/')
    ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort())
  const directory = mkdtempSync(join(tmpdir(), 'direct-live-'))
  mkdirSync(join(directory, 'data'))
  const settings = createDefaultSettings()
  settings.instagramAccount = 'shop'
  settings.sheets = { sheetUrl: '', appsScriptUrl: '', tabName: '' }
  const seed = new Storage(join(directory, 'data', 'local.sqlite'))
  seed.write('settings', settings)
  seed.close()
  const service = application({ directory, port: 5296, root: 'dist', control: randomUUID(),
    localBrowser: { context, origin, native: true }, log: () => {} })
  await service.app.listen({ port: 5296, host: '127.0.0.1' })
  try {
    await service.agent.connect()
    await service.agent.focusTab('primary')
    await page.goto('http://127.0.0.1:5296')
    const [primary, general, requests] = context.pages()
    const items = page.locator('[data-testid^="conv-item-"]')
    await expect(items).toHaveCount(12)
    await primary.locator('#rows a').nth(1).click()
    await expect(page.getByTestId('conv-item-101')).toHaveAttribute('aria-current','true')
    await primary.locator('textarea').fill('bản nháp')
    const scroll = page.getByTestId('inbox-scroll')
    await scroll.evaluate(el => { el.scrollTop = 150 })
    expect(await scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    for (const [i, source] of [primary, general, requests].entries()) {
      const base = (i + 1) * 100
      const ids = () => items.evaluateAll((nodes, prefix) => nodes.map(n => Number(n.getAttribute('data-testid')!.slice(10)))
        .filter(id => id >= prefix && id < prefix + 100), base)
      expect(await ids()).toEqual([base, base + 1, base + 2, base + 3])
      const start = await source.evaluate(() => {
        const d = document.querySelector<HTMLElement>('#rows a:last-child')!
        d.querySelector('span')!.textContent = 'new arrival'
        d.querySelector('time')!.dateTime = '2027-01-02T07:30:00Z'
        d.setAttribute('aria-label','3 unread messages')
        d.parentElement!.prepend(d)
        return Date.now()
      })
      const updated = await page.waitForFunction(id => {
        const item = document.querySelector('[data-testid="conv-item-' + id + '"]')
        return item?.textContent?.includes('new arrival') && item.getAttribute('data-unread') === 'true' && Date.now()
      }, base + 3, { timeout: 2000 })
      test.info().annotations.push({ type: 'live-' + ['primary','general','requests'][i],
        description: String(Number(await updated.jsonValue()) - start) })
      const mutation = service.agent.snapshot.listChanges[(['primary','general','requests'] as const)[i]]
      expect(mutation).toBeGreaterThanOrEqual(start - 1000)
      expect(await ids()).toEqual([base + 3, base, base + 1, base + 2])
      expect(service.agent.conversations.find(c => c.id === String(base + 3))).toMatchObject({
        unreadCount: 3, lastMessageAt: '2027-01-02T07:30:00.000Z',
      })
    }
    expect(await scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await primary.evaluate(() => {
      const links = document.querySelectorAll<HTMLAnchorElement>('#rows a')
      links[1].style.order = '-2'
      links[1].setAttribute('aria-label','Pinned')
      links[3].style.order = '-1'
      links[3].querySelector('span')!.textContent = 'You: answer'
    })
    await expect(items.first()).toHaveAttribute('data-testid','conv-item-100')
    await expect(items.nth(1)).toContainText('You: answer')
    await general.evaluate(() => {
      const nav = document.querySelector('[role=navigation]')!
      const next = nav.cloneNode(true) as HTMLElement
      next.querySelector('#rows')!.insertAdjacentHTML('afterbegin','<a href="/direct/t/209/">A<br>Added</a>')
      nav.replaceWith(next)
    })
    await expect(page.getByTestId('conv-item-209')).toContainText('Added')
    await general.locator('a[href="/direct/t/209/"]').evaluate(a => { a.firstChild!.textContent = 'Renamed' })
    await expect(page.getByTestId('conv-item-209')).toContainText('Renamed')
    // Neither a background scan nor a manual refresh should navigate or discard a draft.
    const sync = page.getByTestId('sync-inbox')
    const read = page.waitForResponse(r => r.url().endsWith('/inbox/sync'))
    await sync.click()
    expect((await read).status()).toBe(200)
    await expect(sync).toBeEnabled()
    await expect(page.getByText('Đã đồng bộ Instagram từ 3 nguồn đang tải.')).toBeVisible()
    await expect(primary.locator('textarea')).toHaveValue('bản nháp')
    await expect(primary.locator('textarea')).toBeFocused()
    expect(primary.url()).toMatch(/\/t\/101\/$/)
    await expect(page.getByTestId('conv-item-101')).toHaveAttribute('aria-current','true')
    // A thread can leave one tab and enter another without changing identity.
    await general.locator('a[href="/direct/t/202/"]').evaluate(a => a.remove())
    await requests.locator('#rows').evaluate(list => {
      list.insertAdjacentHTML('afterbegin', '<a href="/direct/t/202/">C<br>Moved</a>')
    })
    await expect.poll(() => service.agent.conversations.filter(c => c.id === '202')
      .map(c => [c.folder, c.lastMessagePreview])).toEqual([['requests','Moved']])
    await expect(page.getByTestId('conv-item-202')).toHaveCount(1)
    // Removing a row from the virtual list retains it for search. No writes to the website.
    await general.locator('a[href="/direct/t/209/"]').evaluate(n => n.remove())
    await expect(page.getByTestId('conv-item-209').locator('..')).toHaveAttribute('data-origin','cache')
    const manual = service.agent.syncInbox()
    await expect(service.agent.syncInbox(true)).rejects.toThrow('Đang xử lý')
    await manual
    expect(service.agent.conversations.find(c => c.id === '202')?.folder).toBe('requests')
    const before = service.agent.snapshot.cache!
    expect(before.total).toBe(13)
    expect(before.bytes).toBeGreaterThan(0)
    // Hold the response in a second CRM window while resetting from the first.
    // Both subscribe to the same server's SSE stream.
    const other = await page.context().newPage()
    await other.goto('http://127.0.0.1:5296')
    const obsolete = other.getByTestId('conv-item-209')
    await expect(obsolete).toHaveCount(1)
    let release!: () => void
    const delayed = new Promise<void>(done => { release = done })
    let captured = false
    await other.route('**/inbox/sync', async route => {
      const response = await route.fetch()
      captured = true
      await delayed
      await route.fulfill({ response })
    })
    await other.getByTestId('sync-inbox').click()
    await expect.poll(() => captured).toBe(true)
    await page.getByTestId('nav-settings').click()
    const reset = page.getByRole('button', { name: 'Reset cache hội thoại' })
    const confirm = page.getByRole('button', { name: 'Reset và đồng bộ lại' })
    await reset.click()
    await page.getByRole('button', { name: 'Hủy' }).click()
    expect(service.agent.snapshot.cache).toEqual(before)
    await reset.click()
    await confirm.click()
    await expect(page.getByText('Đã reset cache và nạp các dòng đang có trên Instagram.')).toBeVisible()
    expect(service.agent.snapshot.cache!.total).toBe(12)
    await expect(obsolete).toHaveCount(0)
    release()
    await expect(other.getByTestId('sync-inbox')).toBeEnabled()
    await expect(obsolete).toHaveCount(0)
    await other.close()
    await service.agent.syncInbox(true)
    expect(service.agent.snapshot.cache!.total).toBe(12)
    await page.getByTestId('nav-inbox').click()
    await expect(page.getByTestId('conv-item-209')).toHaveCount(0)
    await expect(page.getByTestId('conv-item-101')).toHaveAttribute('aria-current', 'true')
    await expect(primary.locator('textarea')).toHaveValue('bản nháp')
    // A user switched the dedicated General tab to Primary in Instagram.
    // No background scan clicks a tab. Explicit recovery is blocked by the draft.
    // The earlier clone replaced the tab listeners. A reload also exercises
    // observer installation on a fresh General document defaulting to Primary.
    await general.reload()
    await expect.poll(() => service.agent.statuses[1].errorCode).toBe('IG_FOLDER_MISMATCH')
    await service.agent.syncInbox()
    await expect(general.locator('[role=tab]').first()).toHaveAttribute('aria-selected','true')
    await expect(service.agent.focusTab('general')).rejects.toThrow('nháp')
    await primary.locator('textarea').fill('')
    await page.getByTestId('folder-tab-general').click()
    await expect.poll(() => service.agent.statuses[1].status).toBe('connected')
    await expect(general.locator('[role=tab]').last()).toHaveAttribute('aria-selected','true')
    await expect(page.getByTestId('conv-item-200')).toBeVisible()
    await page.getByTestId('folder-tab-all').click()
    await requests.close()
    await expect.poll(() => service.agent.statuses[2].status).toBe('lost')
    await expect(service.agent.syncInbox(true)).rejects.toThrow('ba nguồn')
    await service.agent.syncInbox()
    expect(service.agent.snapshot.cache!.total).toBe(12)
    await expect(page.getByTestId('conv-item-303').locator('..')).toHaveAttribute('data-origin','cache')
    await page.getByTestId('nav-settings').click()
    await reset.click()
    await expect(confirm).toBeDisabled()
    await page.getByRole('button', { name: 'Hủy' }).click()
  } finally {
    await service.stop()
  }
})
