import { expect, test } from '@playwright/test'
import { DEFAULT_SHEETS_CONFIG } from '../src/domain/settingsRules'
import { EXPECTED_HEADERS } from '../src/domain/sheetMapping'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { application } from '../server/application'

const markup = `<!doctype html><meta charset=utf-8><a href="/shop/"><span hidden>Profile</span></a>
<main><div role="navigation"><div role="button"><h2>shop</h2></div>
<div role="tablist"><button role="tab" aria-selected="true">Primary</button>
<button role="tab" aria-selected="false">General</button></div>
<div id="list"><div id="customer" role="button"><span dir="auto"><span title="Test Buyer">Test Buyer</span></span>
<span dir="auto" id="preview">Hello</span><abbr>1m</abbr><div id="flag">Unread</div></div></div>
</div><header hidden><h2>Test Buyer</h2></header><textarea></textarea></main>
<script>
const tabs=document.querySelectorAll('[role=tab]')
if(location.pathname.includes('/requests')){
  document.querySelector('[role=tablist]').remove()
  document.querySelector('h2').textContent='Message requests'
  document.querySelector('#list').innerHTML='<p>No requests</p>'
}else{
  tabs[1].onclick=()=>{
    tabs[0].setAttribute('aria-selected','false')
    tabs[1].setAttribute('aria-selected','true')
    document.querySelector('#list').innerHTML='<p>No messages</p>'
  }
  document.querySelector('#customer').onclick=e=>{
    e.currentTarget.setAttribute('aria-selected','true')
    document.querySelector('#flag').remove()
    document.querySelector('header').hidden=false
    history.pushState({},'', '/direct/t/123/')
  }
}
</script>`

test('native panel requests one verified DOM click and never builds a composer', async ({ browser, page }) => {
  test.setTimeout(60000)
  const context = await browser.newContext()
  const origin = 'http://127.0.0.1:5297'
  await context.route('**/*', route => route.request().url().startsWith(origin + '/direct/')
    ? route.fulfill({ contentType: 'text/html', body: markup })
    : route.abort())
  const directory = mkdtempSync(join(tmpdir(), 'native-fixture-'))
  mkdirSync(join(directory, 'config'))
  writeFileSync(join(directory, 'config', 'initial.json'), JSON.stringify(DEFAULT_SHEETS_CONFIG))
  const cell = (formattedValue: string) => ({ formattedValue })
  const rows = [{ values: Object.values(EXPECTED_HEADERS).map(cell) }, { values: [] }]
  let reads = 0
  const service = application({
    directory, port: 5298, root: 'dist', control: randomUUID(),
    localBrowser: { context, origin, native: true }, log: () => {},
    grid: { read: async () => {
      reads++
      return { sheets: [{ properties: { title: DEFAULT_SHEETS_CONFIG.tabName },
        data: [{ startRow: 1, rowData: rows }] }] }
    }, write: async () => { throw Error() } },
  })
  await service.app.listen({ port: 5298, host: '127.0.0.1' })
  try {
    await page.goto('http://127.0.0.1:5298')
    await page.getByTestId('nav-settings').click()
    await page.getByLabel(/Tên tài khoản Instagram của shop/).fill('shop')
    await page.getByTestId('settings-save-btn').click()
    await expect.poll(() => service.snapshot().settings.instagramAccount).toBe('shop')
    await page.getByTestId('btn-reconnect-all-agents').click()
    await expect.poll(() => service.agent.statuses.every(s => s.status === 'connected'), { timeout: 17000 }).toBe(true)
    await page.getByTestId('nav-inbox').click()
    await expect(page.getByTestId('native-chrome')).toBeVisible()
    const row = page.locator('[data-testid^="conv-item-view:"]')
    const source = context.pages()[0]
    await expect(row).toHaveAttribute('data-unread', 'true')
    expect(context.pages()).toHaveLength(3)
    expect(service.snapshot().items).toHaveLength(0)
    const start = performance.now()
    await source.locator('#preview').evaluate(el => { el.textContent = 'Second' })
    await expect(row).toContainText('Second')
    const latency = performance.now() - start
    expect(service.snapshot().items).toHaveLength(1)
    expect(source.url()).toMatch(/inbox\/$/)
    const selected = performance.now()
    await row.click()
    await expect(row).toHaveAttribute('data-unread', 'false')
    expect(service.agent.snapshot.selected).toBe(service.agent.conversations[0].id)
    test.info().annotations.push({ type: 'native-ms', description: JSON.stringify({ update: latency, open: performance.now()-selected }) })
    await expect(page.getByTestId('chat-composer-input')).toHaveCount(0)
    expect(source.url()).toMatch(/\/t\/123\/$/)
    // Native selection without aria-selected requires a matching click, heading and thread route.
    await source.evaluate(() => {
      const list = document.querySelector('#list')!
      const header = document.querySelector('header h2')!
      document.querySelector('#customer')!.removeAttribute('aria-selected')
      for (const [i, name] of ['Buyer A', 'Buyer B', 'Buyer C'].entries()) {
        const item = document.createElement('div')
        item.setAttribute('role', 'button')
        item.innerHTML = '<span dir="auto"><span title="' + name + '">' + name + '</span></span>' +
          '<span dir="auto">Hi</span><abbr>1m</abbr>'
        item.onclick = () => {
          history.pushState({}, '', '/direct/t/' + (200+i) + '/')
          header.textContent = name
        }
        list.appendChild(item)
      }
    })
    const buyer = (name: string) => row.filter({ hasText: name })
    await expect(buyer('Buyer C')).toBeVisible()
    // Virtual buttons have no thread href or absolute time on the real list.
    const virtual = await source.locator('#list > [role=button]').last().elementHandle()
    await virtual!.evaluate(el => {
      el.querySelector('abbr')!.textContent = 'now'
      el.querySelectorAll('span[dir]')[1].textContent = 'You: newest'
      el.parentElement!.prepend(el)
    })
    await expect(row.first()).toContainText('Buyer C')
    await expect(row.first()).toContainText('You: newest')
    await expect(row.first()).toContainText('now')
    await source.getByText('Buyer B').click()
    await expect(buyer('Buyer B')).toHaveAttribute('aria-current', 'true')
    const chosen = () => service.agent.conversations.find(c => c.id === service.agent.snapshot.selected)?.displayName
    expect(chosen()).toBe('Buyer B')
    await page.evaluate(() => {
      for (const name of ['Buyer A', 'Buyer B', 'Buyer C']) {
        const button = [...document.querySelectorAll<HTMLElement>('[data-testid^="conv-item-"]')]
          .find(el => el.textContent?.includes(name))!
        button.click()
      }
    })
    await expect(buyer('Buyer C')).toHaveAttribute('aria-current', 'true')
    await expect(source).toHaveURL(/\/t\/202\/$/)
    await expect.poll(chosen).toBe('Buyer C')
    await expect(page.getByTestId('order-match-none')).toBeVisible()
    const sync = page.getByTestId('btn-recheck-sheets-icon')
    const detail = page.getByTestId('order-match-details')
    const order = ['01/01/2027', '', '', 'Chưa làm', '', 'C1', '', '  BUYER   c ', 'First order'].map(cell)
    rows.push({ values: order })
    await sync.click()
    await expect(detail).toContainText('First order')
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Đã kiểm tra lại' }).first()
    await expect(toast).toBeVisible()
    const overlapsNative = () => toast.evaluate(el => {
      const panel = document.querySelector('[data-testid="native-chrome"]')!.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      return rect.left < panel.right && rect.right > panel.left
    })
    await expect.poll(overlapsNative).toBe(false)
    await page.getByTestId('toggle-order-panel').click()
    await expect.poll(overlapsNative).toBe(false)
    await page.getByTestId('toggle-order-panel').click()
    await expect(buyer('Buyer C')).toContainText('Đã đặt hàng')
    await expect(page.getByTestId('priority-filter-ordered')).toContainText('1')
    order[8] = cell('Edited order')
    await sync.click()
    await expect(detail).toContainText('Edited order')
    expect(reads).toBe(2)
    expect(service.sheets.orders[0].rowNumber).toBe(4)
    rows.push({ values: order.map((value, i) => i === 5 ? cell('C2') : value) })
    await sync.click()
    await expect(page.getByTestId('order-match-ambiguous')).toBeVisible()
    await context.pages()[1].locator('[role=navigation] p').evaluate(el => { el.textContent = 'No messages' })
    await expect.poll(() => service.agent.snapshot.conversations.some(c => c.nativeThreadId === '202')).toBe(true)
    await page.getByTestId('candidate-order-code:C1').getByRole('button').click()
    await expect(detail).toContainText('Edited order')
    expect(service.snapshot().links).toEqual({ '202': 'code:C1' })
    await expect(buyer('Buyer C')).toHaveAttribute('aria-current', 'true')
    await source.locator('textarea').fill('draft')
    await buyer('Buyer A').click()
    await expect(buyer('Buyer C')).toHaveAttribute('aria-current', 'true')
    await expect(source.locator('textarea')).toHaveValue('draft')
    await expect(detail).toContainText('Edited order')
    await expect(page.locator('[data-sonner-toast][data-type=error]')).toHaveCount(1)
    await expect(page.locator('[data-sonner-toast][data-type=error]')).toContainText('nháp')
    expect(reads).toBe(3)
    await expect(service.agent.focusTab('general')).rejects.toThrow('nháp')
    await source.locator('textarea').fill('')
    await service.agent.focusTab('general')
    expect(service.agent.snapshot.selected).toBeNull()
    await service.agent.connect()
    expect(context.pages()).toHaveLength(3)
    expect(service.snapshot().items).toHaveLength(1)
  } finally {
    await service.stop()
    await context.close()
  }
})
