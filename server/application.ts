import type { NavigationReport } from './navigationTrace'
import { openSchema } from './navigation'
import { NativeWindow, placement } from './native'
import { join } from 'node:path'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import type { AppSettings } from '@/types'
import { createDefaultSettings } from '@/domain/settingsRules'
import { namesMatch } from '@/domain/nameMatching'
import { Storage } from './storage'
import { GoogleGrid } from './google'
import { Sheets } from './sheets'
import { Agent, type LocalBrowser } from './agent'
import { Reminders } from './reminders'
import { localHttp } from './http'
import {
  settingsSchema,
  sheetsSchema,
  commandSchema,
  folder,
  threadId,
  empty,
  changeSchema,
  orderId,
  ensure,
  hash,
} from './core'

declare const __FLOWER_BUILD__: string

export function application(options: {
  port: number
  directory: string
  root: string
  control: string
  localBrowser?: LocalBrowser
  grid?: Pick<GoogleGrid, 'read' | 'write'>
  log: (code: string, navigation?: NavigationReport) => void
}) {
  const { directory, port, root, control, log } = options
  let stopping = false
  const { app, publish, route } = localHttp(port, root, control, () => void stop())
  mkdirSync(join(directory, 'data'), { recursive: true })
  const store = new Storage(join(directory, 'data', 'local.sqlite'))
  const file = join(directory, 'config', 'initial.json')
  const defaults = createDefaultSettings()
  defaults.sheets = { sheetUrl: '', appsScriptUrl: '', tabName: '' }
  const saved = store.read<AppSettings | null>('settings', null)
  if (!saved && existsSync(file)) defaults.sheets = sheetsSchema.parse(JSON.parse(readFileSync(file, 'utf8')))
  let settings = settingsSchema.parse(saved ?? defaults)
  let links = store.read<Record<string, string>>('links', {})
  const sheets = new Sheets(options.grid ?? new GoogleGrid(), settings.sheets, publish)
  const reminders = new Reminders(store, publish, () => settings)
  const agent = new Agent(
    join(directory, 'browser-profile'),
    store,
    publish,
    () => settings.instagramAccount ?? '',
    (conv, order) => sheets.confirm(conv, order),
    (conv, key) => reminders.incoming(conv, key, sheets.orders, links),
    options.localBrowser,
    log,
  )
  const timers: NodeJS.Timeout[] = []
  const snapshot = () => ({
    build: typeof __FLOWER_BUILD__ === 'string' ? __FLOWER_BUILD__ : 'unbundled',
    settings,
    links,
    sheets: sheets.snapshot,
    agent: agent.snapshot,
    items: store.history(),
  })
  const sync = async () => {
    if (!stopping && !sheets.locked && settings.sheets.sheetUrl)
      await sheets.sync().catch(() => log('sheets_unavailable'))
  }
  const dock = new NativeWindow(!!options.localBrowser || process.env.FLOWER_NATIVE === 'separate')
  if (agent.native) route('/native', placement, async (input) => ({
    state: await dock.update(agent.needsBrowserUI ? { mode: 'detach' } : input, agent.browserReady),
  }))
  if (agent.native) route('/native/tab', z.strictObject({ source: folder, intent: openSchema.shape.intent }),
    ({ source, intent }) => agent.focusTab(source, intent))
  if (agent.native) route('/native/open', openSchema, input => agent.openNative(input))
  route('/snapshot', empty, snapshot)
  if (agent.native) route('/inbox/reset', z.strictObject({ confirm: z.literal(true) }), () => agent.syncInbox(true))
  if (agent.native) route('/inbox/sync', empty, () => agent.syncInbox())
  route('/inbox', empty, () => agent.snapshot)
  route('/orders', empty, () => sheets.snapshot)
  route('/sync', empty, async () => {
    await sheets.sync(true)
    return sheets.snapshot
  })
  route('/test-sheets', sheetsSchema, (config) => sheets.test(config))
  route('/order', changeSchema, (input) => sheets.update(input))
  route('/command', commandSchema, (input) => agent.command(input), 4250000)
  route('/connect', empty, async () => {
    if (agent.native) {
      dock.prepare()
      await dock.update({ mode: 'hide' }, agent.browserReady)
    }
    await agent.connect()
    return agent.statuses
  })
  route('/alerts', empty, () => store.history())
  route('/read', z.strictObject({ ids: z.array(z.uuid()).max(300) }), ({ ids }) => {
    store.updateAlerts(ids, false)
    publish('notification.updated')
    return store.history()
  })
  route('/clear', z.strictObject({ confirm: z.literal(true) }), () => {
    store.updateAlerts([], true)
    publish('notification.updated')
    return []
  })
  route('/settings', settingsSchema, (next) => {
    const changed = hash(next.sheets) !== hash(settings.sheets)
    const account = next.instagramAccount !== settings.instagramAccount
    ensure(!(changed || account) || (!sheets.locked && !agent.busy), 'Vui lòng chờ thao tác hiện tại kết thúc.')
    ensure(
      !account || !store.read('verified-account', false),
      'Đã xác minh shop. Không thể đổi tài khoản bằng cấu hình này.',
    )
    store.updateSettings(next, changed || account)
    if (changed || account) links = {}
    settings = next
    if (changed) {
      sheets.reset(next.sheets)
      void sync()
    }
    publish('settings.updated')
    return settings
  })
  route('/links', z.record(threadId, orderId), async (next) => {
    const previous = links
    for (const [id, order] of Object.entries(next)) {
      if (links[id] === order) continue
      const c = agent.native ? await agent.verifiedLink(id) : agent.conversations.find((v) => v.id === id)
      const o = sheets.orders.find((v) => v.id === order)
      ensure(c && o?.version && sheets.fresh && namesMatch(c.displayName, o.customerName))
    }
    ensure(links === previous, 'Liên kết đã thay đổi. Vui lòng kiểm tra lại.')
    store.write('links', next)
    links = next
    publish('settings.updated')
    return links
  })
  async function start() {
    void sync()
    if (agent.native) dock.prepare()
    void agent.connect().catch(() => log('agent_unavailable'))
    timers.push(setInterval(() => void sync(), 45000))
    timers.push(
      setInterval(() => {
        try {
          reminders.tick(new Date(), sheets.fresh ? sheets.orders : [], agent.conversations, links)
        } catch {
          log('reminder_error')
        }
      }, 15000),
    )
    timers.push(
      setInterval(() => {
        try {
          store.prune()
        } catch {
          log('prune_error')
        }
      }, 3600000),
    )
  }
  async function stop() {
    if (stopping) return
    stopping = true
    for (const t of timers) clearInterval(t)
    await app.close()
    await dock.stop()
    await agent.close()
    store.close()
    log('stopped')
  }
  return { app, start, stop, snapshot, agent, sheets }
}
