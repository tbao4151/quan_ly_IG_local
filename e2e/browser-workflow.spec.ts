import { expect, test } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { application } from '../server/application'

const markup = `<!doctype html><meta charset="UTF-8">
<a href="/shop/" aria-label="Profile">Test shop</a>
<button aria-selected="true" role="tab">Primary</button>
<button aria-selected="false" role="tab">General</button>
<nav><a href="/direct/t/123/" aria-label="Unread">Test User<br><span>One</span></a></nav>
<main hidden><header><h2>Test User</h2></header><div role="log"><div role="row" aria-label="Test User"><span dir="auto">Two</span></div></div>
<textarea></textarea><button id="send">Send</button><button id="mark">Mark as unread</button></main>
<script>
 const link=document.querySelector('nav a')
 const tabs=document.querySelectorAll('[role=tab]')
 if(location.pathname.includes('requests')){
  tabs[0].innerText='Requests'
  document.querySelector('nav').innerHTML='<p>No requests</p>'
 }
 tabs[1].onclick=()=>{
  tabs[0].setAttribute('aria-selected','false')
  tabs[1].setAttribute('aria-selected','true')
  document.querySelector('nav').innerHTML='<p>No messages</p>'
 }
 link.onclick=e=>{
  e.preventDefault()
  history.pushState({},'',link.getAttribute('href'))
  link.removeAttribute('aria-label')
  document.querySelector('main').hidden=false
 }
 document.querySelector('#send').onclick=()=>{
  const editor=document.querySelector('textarea')
  const row=document.createElement('div')
  row.setAttribute('role','row')
  row.setAttribute('aria-label','You sent')
  row.innerHTML='<span dir="auto"></span><span role="status">Sent</span>'
  row.firstChild.textContent=editor.value
  document.querySelector('[role=log]').append(row)
  link.querySelector('span').innerText='You: '+editor.value
  editor.value=''
 }
 document.querySelector('#mark').onclick=()=>link.setAttribute('aria-label','Unread')
</script>`

test('live transport to three local DOM fixtures, explicit open, new message, queue and verification pause', async ({
  browser,
  page,
}) => {
  test.setTimeout(60000)
  const context = await browser.newContext()
  await context.route('**/*', (route) =>
    route.request().url().startsWith('http://127.0.0.1:5295/direct/')
      ? route.fulfill({ status: 200, contentType: 'text/html', body: markup })
      : route.abort(),
  )
  const service = application({
    directory: mkdtempSync(join(tmpdir(), 'flower-agent-')),
    port: 5296,
    control: randomUUID(),
    root: 'dist',
    log: () => {},
    localBrowser: { context, origin: 'http://127.0.0.1:5295' },
    grid: {
      read: async () => {
        throw Error()
      },
      write: async () => {
        throw Error()
      },
    },
  })
  await service.app.listen({ port: 5296, host: '127.0.0.1' })
  try {
    await page.goto('http://127.0.0.1:5296')
    await page.getByTestId('nav-settings').click()
    await page.getByLabel(/Tên tài khoản Instagram của shop/).fill('shop')
    await page.getByTestId('settings-save-btn').click()
    await expect.poll(() => service.snapshot().settings.instagramAccount).toBe('shop')
    await page.getByTestId('btn-reconnect-all-agents').click()
    for (const name of ['primary', 'general', 'requests'])
      await expect(page.getByTestId('agent-status-badge-' + name)).toHaveText('Đã kết nối', { timeout: 12000 })
    expect(context.pages()).toHaveLength(3)
    const primary = context.pages()[0]
    expect(primary.url()).toMatch(/inbox\/$/)
    expect(service.snapshot().items).toHaveLength(0)
    await page.getByTestId('nav-inbox').click()
    const row = page.getByTestId('conv-item-123')
    await expect(row).toContainText('One')
    const cpu = process.cpuUsage()
    const began = performance.now()
    await primary.locator('nav span').evaluate((el) => (el.textContent = 'Two'))
    await expect(row).toContainText('Two', { timeout: 8000 })
    const delta = process.cpuUsage(cpu)
    test
      .info()
      .annotations.push({
        type: 'message-fixture',
        description: JSON.stringify({
          ms: performance.now() - began,
          workerCpuMs: (delta.user + delta.system) / 1000,
        }),
      })
    expect(service.snapshot().items).toHaveLength(1)
    expect(primary.url()).toMatch(/inbox\/$/)
    await row.click()
    await expect(page.getByTestId('chat-message-incoming')).toContainText('Two')
    expect(service.agent.conversations[0].seenAt).toBeTruthy()
    const composer = page.getByTestId('chat-composer-input')
    const text = '<script>throw Error()</script>'
    await composer.fill(text)
    await composer.press('Enter')
    await expect(page.getByTestId('chat-message-outgoing')).toHaveCount(1)
    await expect(page.getByTestId('chat-message-outgoing')).toContainText(text)
    expect(service.agent.conversations[0].seenAt).toBeUndefined()
    await page.getByTestId('btn-mark-unread').click()
    await expect(row).toHaveAttribute('data-unread', 'true')
    await composer.fill('Must not send')
    await primary.evaluate(() => {
      const alert = document.createElement('div')
      alert.setAttribute('role', 'alert')
      alert.textContent = 'Try again later'
      document.body.append(alert)
    })
    // The observer may already have removed the composer upon verification.
    await page.keyboard.press('Enter')
    await expect
      .poll(() => service.agent.statuses.map((s) => s.status))
      .toEqual(['login_required', 'login_required', 'login_required'])
    await expect(primary.getByRole('row')).toHaveCount(2)
    await primary.getByRole('alert').evaluate((el) => el.remove())
    await service.agent.connect()
    expect(context.pages()).toHaveLength(3)
    await context.pages()[2].close()
    await expect.poll(() => service.agent.statuses.find((s) => s.source === 'requests')?.status).toBe('lost')
    await service.agent.connect()
    expect(context.pages()).toHaveLength(3)
    expect(service.snapshot().items).toHaveLength(1)

    // An ID-less preview is readable, but selecting it must never open Direct.
    let commands = 0
    page.on('request', (req) => {
      if (req.url().endsWith('/command')) commands++
    })
    await context.pages()[0].evaluate(() => {
      document.body.innerHTML = `<main><div role="navigation">
        <div role="button"><h2>shop</h2></div>
        <div role="tablist"><div role="tab" aria-selected="true">Chính</div></div>
        <div role="button"><span dir="auto"><span title="Mai Anh">Mai Anh</span></span>
        <span dir="auto">Xin chào</span><abbr>5m</abbr><div>Chưa đọc</div></div>
      </div></main>`
    })
    const preview = page.locator('[data-testid^="conv-item-view:"]')
    await expect(preview).toContainText('Xin chào', { timeout: 9000 })
    await expect(preview).toContainText('5m')
    await preview.click()
    await expect(page.getByText('Chỉ xem trước hội thoại')).toBeVisible()
    await expect(preview).toHaveAttribute('data-unread', 'true')
    await expect(composer).toHaveCount(0)
    expect(commands).toBe(0)
  } finally {
    await service.stop()
    await context.close()
  }
})
