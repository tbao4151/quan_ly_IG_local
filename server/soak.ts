import { chromium } from 'playwright'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { Storage, CommandQueue } from './storage'
import { localHttp } from './http'

const folder = mkdtempSync(join(tmpdir(), 'flower-test-'))
const file = join(folder, 'test.sqlite')
const storage = new Storage(file)
const queue = new CommandQueue(storage)
const port = 5289
const { app, clients, publish } = localHttp(port, 'dist', randomUUID(), () => {})
await app.listen({ port, host: '127.0.0.1' })
const browser = await chromium.launch({ chromiumSandbox: true, channel: process.platform === 'win32' ? 'chrome' : undefined })
try {
  const context = await browser.newContext()
  const pages = await Promise.all([1, 2, 3].map(() => context.newPage()))
  for (const page of pages) await page.setContent('<main>Test</main>')
  const headers = {
    'Content-Type': 'application/json',
    Origin: 'http://127.0.0.1:' + port,
    'Sec-Fetch-Site': 'same-origin',
    'X-Flower': 'bootstrap',
  }
  const post = (path: string) => fetch(headers.Origin + path, { method: 'POST', headers, body: '{}' })
  headers['X-Flower'] = (await (await post('/session')).json()).capability
  const stream = (await post('/events')).body!.getReader()
  await stream.read()
  let cpu = process.cpuUsage(),
    at = Date.now()
  for (let i = 0; i <= 360; i++) {
    if (i % 12 === 0) {
      const usage = process.cpuUsage(cpu)
      process.stdout.write(
        JSON.stringify({
          i,
          ms: Date.now() - at,
          cpuMs: (usage.user + usage.system) / 1000,
          rss: process.memoryUsage().rss,
          heap: process.memoryUsage().heapUsed,
          db: statSync(file).size,
          wal: statSync(file + '-wal').size,
          pages: context.pages().length,
          contexts: browser.contexts().length,
          clients: clients.size,
          alerts: storage.history().length,
          commands: storage.db.prepare('SELECT COUNT(*) AS n FROM commands').get()?.n,
        }) + '\n',
      )
      cpu = process.cpuUsage()
      at = Date.now()
    }
    if (i === 360) break
    const command = { id: '123', source: 'primary', name: 'Test', action: 'open', key: randomUUID() } as const
    await queue.run(command, async () => pages[i % 3].locator('main').innerText())
    try {
      await queue.run(command, async () => {
        throw Error()
      })
    } catch {
      /* expected duplicate */
    }
    storage.notify('fixture', { type: 'unanswered', customerName: 'Test', content: 'Test' })
    publish('conversation.updated')
    await stream.read()
    await wait(5000)
  }
  await stream.cancel()
} finally {
  await browser.close()
  await app.close()
  storage.close()
}
