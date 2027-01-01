import { chromium, type BrowserContext, type Page } from 'playwright'
import type { Conversation, AgentSourceState, InboxFolder, Message } from '@/types'
import { CommandQueue, Storage } from './storage'
import { inspect, instagram, button, labels, Verification, type Visible } from './instagram'
import { ensure, hash, iso, safeMessage, type Command, type Publish } from './core'
import { operate } from './actions'

const folders: InboxFolder[] = ['primary', 'general', 'requests']
interface Seen {
  key: string
  seenAt?: string
  unread: boolean
  observedAt?: string
  direction: Conversation['lastMessageDirection']
}
export interface LocalBrowser {
  context: BrowserContext
  origin: `http://127.0.0.1:${number}`
}

export class Agent {
  private get origin() {
    return this.localBrowser?.origin ?? instagram
  }
  private context?: BrowserContext
  private pages = new Map<InboxFolder, Page>()
  private states = new Map<InboxFolder, AgentSourceState>()
  private rows = new Map<InboxFolder, Conversation[]>()
  private messages = new Map<InboxFolder, Message[]>()
  private queue: CommandQueue
  private pending?: Promise<void>
  private paused = false
  private commanding = false
  private closing = false
  private count = 0
  private timer?: NodeJS.Timeout
  private dirty = true
  private starting = false
  constructor(
    private profile: string,
    private store: Storage,
    private publish: Publish,
    private account: () => string,
    private confirm: (conv: Conversation, order: NonNullable<Command['order']>) => Promise<void>,
    private incoming: (c: Conversation, key: string) => void,
    private localBrowser?: LocalBrowser,
  ) {
    this.queue = new CommandQueue(store)
    for (const f of folders) this.status(f, 'disconnected', 'Chưa mở Chrome.')
  }
  get statuses() {
    return Array.from(this.states.values())
  }
  get conversations() {
    const all = Array.from(this.rows.values()).flat()
    const ids = new Set<string>(),
      duplicates = new Set<string>()
    for (const c of all) {
      if (ids.has(c.id)) duplicates.add(c.id)
      ids.add(c.id)
    }
    return all.filter((c) => !duplicates.has(c.id))
  }
  get snapshot() {
    return {
      statuses: this.statuses,
      conversations: this.conversations,
      messages: Array.from(this.messages.values()).flat(),
    }
  }
  get busy() {
    return this.commanding || this.starting
  }
  private status(source: InboxFolder, status: AgentSourceState['status'], message: string) {
    const old = this.states.get(source)
    if (old?.status === status && old.message === message) return
    this.states.set(source, { source, status, message, updatedAt: iso() })
    if (status !== 'connected') {
      this.rows.delete(source)
      this.messages.delete(source)
    }
    this.publish('browser.status.changed')
  }
  private halt(error: Verification) {
    this.paused = true
    for (const f of folders) this.status(f, 'login_required', error.message)
  }
  private async read(f: InboxFolder) {
    ensure(!this.paused && !this.closing)
    const page = this.pages.get(f)
    ensure(page && !page.isClosed(), 'Tab đã đóng. Nhấn Kết nối lại.')
    try {
      return await inspect(page, this.origin)
    } catch (e) {
      if (e instanceof Verification) {
        this.halt(e)
        await page.bringToFront().catch(() => {})
      }
      throw e
    }
  }
  private apply(f: InboxFolder, state: Visible) {
    ensure(!this.paused && !this.closing)
    const account = this.account()
    ensure(account && state.account === account, 'Xác nhận tên tài khoản shop trong Cài đặt và kiểm tra Chrome.')
    ensure(state.recognized && state.folder === f, 'Không nhận diện được hộp thư. Kiểm tra tab trong Chrome.')
    if (!this.store.read('verified-account', false)) this.store.write('verified-account', true)
    const prior = this.rows.get(f)
    const byId = new Map(prior?.map((c) => [c.id, c]))
    const messages = state.messages
    const latest = messages.at(-1)
    const next = state.rows.map((row) => {
      const active = state.thread === row.id && row.displayName === state.title
      const old = byId.get(row.id)
      const id = 'seen:' + hash([account, row.id])
      const key = hash([row.lastMessageAt, row.lastMessagePreview])
      const saved = this.store.read<Seen | null>(id, null)
      const same = saved?.key === key
      const confirmed = active && latest?.text === row.lastMessagePreview && latest?.direction === 'incoming'
      const direction =
        active && latest?.direction === 'outgoing'
          ? 'outgoing'
          : confirmed
            ? 'incoming'
            : row.lastMessageDirection === 'unknown' && same
              ? saved.direction
              : row.lastMessageDirection
      const observedAt =
        same && direction === 'incoming'
          ? (saved.observedAt ?? (saved.unread && !row.unread && active ? iso() : undefined))
          : undefined
      const seenAt =
        direction === 'incoming' && same ? (saved.seenAt ?? (confirmed ? observedAt : undefined)) : undefined
      const meta = { key, seenAt, unread: row.unread, observedAt, direction }
      if (JSON.stringify(saved) !== JSON.stringify(meta)) this.store.write(id, meta)
      const conv = { ...row, seenAt, lastMessageDirection: direction }
      if (
        prior &&
        direction === 'incoming' &&
        row.lastMessagePreview &&
        ((old &&
          hash([old.lastMessageAt, old.lastMessagePreview]) !== key &&
          (!old.lastMessageAt || row.lastMessageAt >= old.lastMessageAt)) ||
          (!old &&
            !saved &&
            row.unread &&
            row.lastMessageAt &&
            Math.abs(Date.now() - Date.parse(row.lastMessageAt)) < 90000))
      ) {
        this.incoming(conv, key)
      }
      return conv
    })
    const changed =
      JSON.stringify(next) !== JSON.stringify(prior) ||
      JSON.stringify(messages) !== JSON.stringify(this.messages.get(f))
    this.rows.set(f, next)
    this.messages.set(f, messages)
    this.status(f, 'connected', 'Đang theo dõi các hội thoại hiển thị.')
    if (changed) this.publish('conversation.updated')
  }
  async connect() {
    if (this.starting) return this.pending
    ensure(!this.commanding, 'Đang thực hiện lệnh.')
    this.starting = true
    await this.pending
    this.paused = false
    this.pending = this.launch()
      .catch((e) => {
        if (e instanceof Verification) this.halt(e)
        else if (!this.paused) for (const f of folders) this.status(f, 'error', safeMessage(e))
      })
      .finally(() => {
        this.starting = false
      })
    await this.pending
    this.timer ??= setInterval(() => {
      if (this.paused || this.busy || this.closing) return
      this.count++
      if (this.dirty || this.count % 6 === 0) {
        this.dirty = false
        this.refresh()
      }
    }, 4000)
  }
  private async launch() {
    for (const f of folders) this.status(f, 'connecting', 'Đang kiểm tra Chrome.')
    if (!this.context) {
      const context =
        this.localBrowser?.context ??
        (await chromium.launchPersistentContext(this.profile, {
          channel: 'chrome',
          args: ['--profile-directory=Default'],
          headless: false,
          viewport: null,
          acceptDownloads: false,
          timeout: 20000,
        }))
      context.setDefaultTimeout(2500)
      this.context = context
      context.once('close', () => {
        if (this.context !== context) return
        this.context = undefined
        this.pages.clear()
        for (const f of folders) this.status(f, 'lost', 'Chrome đã đóng. Kết nối lại trong Cài đặt.')
      })
    }
    for (const f of folders) {
      let page = this.pages.get(f)
      if (!page || page.isClosed()) {
        page =
          this.context
            .pages()
            .find(
              (p) =>
                !Array.from(this.pages.values()).includes(p) &&
                ['about:blank', 'chrome://newtab/'].includes(p.url()),
            ) ?? (await this.context.newPage())
        this.pages.set(f, page)
        page.on('close', () => {
          if (!this.closing) this.status(f, 'lost', 'Tab đã đóng. Nhấn Kết nối lại.')
        })
        page.on('domcontentloaded', () => {
          this.dirty = true
        })
        page.on('framenavigated', (frame) => {
          if (frame === page?.mainFrame()) this.dirty = true
        })
        await page.exposeFunction('flowerChanged', () => {
          this.dirty = true
        })
      }
    }
    for (const f of folders) {
      const page = this.pages.get(f)!
      try {
        if (page.url().startsWith(this.origin + '/')) await this.read(f)
        await page.goto(this.origin + (f === 'requests' ? '/direct/requests/' : '/direct/inbox/'), {
          waitUntil: 'domcontentloaded',
          timeout: 12000,
        })
        await this.read(f)
        if (f !== 'requests') {
          const tab = button(page, labels[f])
          await tab.waitFor({ timeout: 5000 })
          const current = await this.read(f)
          if (current.folder !== f && current.account && current.account === this.account()) await tab.click()
        }
        await page.waitForTimeout(400)
        this.apply(f, await this.read(f))
        await this.observe(page)
      } catch (e) {
        if (this.paused) throw e
        this.status(f, 'error', safeMessage(e))
      }
    }
  }
  private observe(page: Page) {
    return page.evaluate(() => {
      const w = window as unknown as Window & { flowerChanged: () => void; flowerObserver?: MutationObserver }
      const root = document
        .querySelector('a[href*="/direct/t/"]')
        ?.closest('[role=list],nav,aside,[role=navigation]')
      if (!root) return
      w.flowerObserver?.disconnect()
      const observer = new MutationObserver(() => w.flowerChanged())
      observer.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-label', 'aria-selected'],
      })
      w.flowerObserver = observer
    })
  }
  private scanning = false
  private refresh() {
    if (this.scanning) return
    this.scanning = true
    this.pending = this.scan().finally(() => {
      this.scanning = false
    })
  }
  private async scan() {
    for (const f of folders) {
      if (this.paused || this.closing) return
      const page = this.pages.get(f)
      if (!page || page.isClosed()) continue
      if (!page.url().startsWith(this.origin + '/')) {
        this.status(f, 'lost', 'Tab không ở Instagram.')
        continue
      }
      try {
        this.apply(f, await this.read(f))
        if (this.count % 6 === 0) await this.observe(page)
      } catch (e) {
        if (!this.paused) this.status(f, 'error', safeMessage(e))
      }
    }
  }
  command(c: Command) {
    ensure(!this.starting && !this.paused && !this.closing, 'Chrome chưa sẵn sàng.')
    return this.queue.run(c, async (guard, commit) => {
      this.commanding = true
      try {
        await this.pending
        const conv = this.conversations.find(
          (r) => r.id === c.id && r.displayName === c.name && r.folder === c.source,
        )
        const page = this.pages.get(c.source)
        ensure(
          conv && page && !this.starting && this.states.get(c.source)?.status === 'connected',
          'Hội thoại không còn sẵn sàng.',
        )
        for (const f of folders) {
          const tab = this.pages.get(f)
          if (tab && !tab.isClosed() && tab.url().startsWith(this.origin + '/')) await this.read(f)
        }
        if (c.action === 'send') this.publish('message.send.started', { key: c.key })
        const result = await operate(
          c,
          this.account(),
          page,
          (f) => this.read(f),
          guard,
          commit,
          () => this.confirm(conv, c.order!),
        )
        const destination = result.folder!
        if (destination !== c.source) {
          this.rows.set(c.source, this.rows.get(c.source)?.filter((r) => r.id !== c.id) ?? [])
          this.messages.delete(c.source)
        }
        this.apply(destination, result)
        return {
          conversation: this.conversations.find((r) => r.id === c.id),
          messages: result.thread === c.id ? result.messages : [],
        }
      } finally {
        this.commanding = false
        this.dirty = true
      }
    })
  }
  async close() {
    this.closing = true
    clearInterval(this.timer)
    await this.pending
    clearInterval(this.timer)
    await this.queue.idle()
    await this.context?.close()
  }
}
