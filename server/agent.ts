import { randomUUID } from 'node:crypto'
import type { BrowserContext, Page } from 'playwright'
import { mergedInbox, restoreList } from './folderSync'
import { InboxIndex } from './inboxIndex'
import { scrollList } from './scrollList'
import { inboxUrl, requestsUrl, launchAgentBrowser } from './agentBrowser'
import type { Conversation, AgentSourceState, InboxFolder, Message } from '@/types'
import { CommandQueue, Storage } from './storage'
import { NavigationTrace, navigationIssues, navigationIssue, type NavigationReport } from './navigationTrace'
import { LatestNavigation, activeRow, previewVersion, uniqueTarget, type OpenRequest } from './navigation'
import { type NavigationIntent, inspect, instagram, labels, Verification, type Visible } from './instagram'
import { inboxError, InboxFailure, validateInbox, waitForInbox, type InboxError } from './inboxConnection'
import { ensure, SafeError, hash, iso, type Command, type Publish } from './core'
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
  native?: boolean
  origin: `http://127.0.0.1:${number}`
}

export class Agent {
  private get origin() {
    return this.localBrowser?.origin ?? instagram
  }
  private context?: BrowserContext
  private activeSource?: InboxFolder
  private verifiedFolder?: InboxFolder
  private readonly evidence = new WeakMap<Page, {
    rowIssues?: Record<string, number>
    candidates?: number; recognizedRows: number; focused: boolean
    folder?: InboxFolder; documentVisible: boolean; verified: boolean; draft: boolean; checkedAt: number
  }>()
  private sourceOf(page: Page) {
    return folders.find(f => this.pages.get(f) === page)
  }
  private pages = new Map<InboxFolder, Page>()
  private crashed = new WeakSet<Page>()
  private states = new Map<InboxFolder, AgentSourceState>()
  private rows = new Map<InboxFolder, Conversation[]>()
  private messages = new Map<InboxFolder, Message[]>()
  private queue: CommandQueue
  private index: InboxIndex
  private pending?: Promise<void>
  private paused = false
  private commanding = false
  private closing = false
  private count = 0
  private timer?: NodeJS.Timeout
  private dirty = new Set<InboxFolder>(folders)
  private starting = false
  constructor(
    private profile: string,
    private store: Storage,
    private publish: Publish,
    private account: () => string,
    private confirm: (conv: Conversation, order: NonNullable<Command['order']>) => Promise<void>,
    private incoming: (c: Conversation, key: string) => void,
    private localBrowser?: LocalBrowser,
    private log?: (code: string, navigation?: NavigationReport) => void,
  ) {
    this.index = new InboxIndex(store)
    if (this.native && this.account()) {
      this.index.restore(this.account())
      for (const f of folders) this.rows.set(f, this.index.rows(f))
    }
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
    const unique = all.filter((c) => !duplicates.has(c.id))
    return this.native ? mergedInbox(unique) : unique
  }
  get browserReady() {
    return !!this.context && !this.closing && !this.starting
  }
  get needsBrowserUI() {
    return this.paused || (!this.starting && this.context?.pages().some(p =>
      !this.localBrowser && !p.url().startsWith(this.origin + '/direct/')))
  }
  get native() {
    return this.localBrowser ? !!this.localBrowser.native : process.platform === 'win32' && !!process.env.FLOWER_NATIVE
  }
  private readonly listChanges: Partial<Record<InboxFolder, number>> = {}
  private readonly listApplied: Partial<Record<InboxFolder, number>> = {}
  private readonly epoch = randomUUID()
  private revision = 0
  get snapshot() {
    return {
      verifiedFolder: this.verifiedFolder === this.activeSource ? this.verifiedFolder : undefined,
      visibleInstagramPage: this.activeSource && this.pageIds.get(this.pages.get(this.activeSource)!)?.id,
      sourcePageIdentity: this.native ? Object.fromEntries(folders.map(f => {
        const page = this.pages.get(f)
        return [f, page && !page.isClosed() ? { ...this.pageIds.get(page), ...this.evidence.get(page),
          visible: this.activeSource === f && !!this.evidence.get(page)?.documentVisible } : null]
      })) : undefined,
      listChanges: { ...this.listChanges },
      listApplied: { ...this.listApplied },
      cache: this.native ? this.index.summary : undefined,
      syncedAt: this.syncedAt,
      syncing: this.syncing,
      epoch: this.epoch,
      revision: ++this.revision,
      native: this.native,
      selectionVersion: this.selectionVersion,
      selected: this.selected,
      unverified: this.unverified,
      verificationError: this.verificationError,
      counts: Object.fromEntries(this.stats),
      statuses: this.statuses,
      conversations: this.conversations.map(row =>
        this.native && this.confirmed?.row === row.id && this.selected === row.id && !row.cached
          ? { ...row, nativeThreadId: this.confirmed.thread } : row),
      messages: this.native ? [] : Array.from(this.messages.values()).flat(),
    }
  }
  get busy() {
    return this.syncing || this.commanding || this.starting || this.navigation.busy
  }
  private status(source: InboxFolder, status: AgentSourceState['status'], message: string, errorCode?: InboxError) {
    const old = this.states.get(source)
    if (old?.status === status && old.message === message) return
    this.states.set(source, { source, status, message, errorCode, updatedAt: iso() })
    if (errorCode) this.log?.(source + '_' + errorCode)
    if (status !== 'connected') {
      if (source === this.verifiedFolder) this.verifiedFolder = undefined
      if (this.rows.get(source)?.some(r => r.id === this.selected)) {
        this.selectionVersion++
        this.selected = null
        this.confirmed = undefined
      }
      this.stats.delete(source)
      if (this.native) {
        this.index.markCached(source)
        this.rows.set(source, this.index.rows(source))
      }
      else this.rows.delete(source)
      this.messages.delete(source)
    }
    this.publish('browser.status.changed')
  }
  private fail(source: InboxFolder, code: InboxError) {
    const status = code === 'IG_LOGIN_REQUIRED' ? 'login_required' : code === 'IG_TAB_LOST' ? 'lost' : 'error'
    this.status(source, status, '[' + code + '] ' + new InboxFailure(code).message, code)
  }
  private halt() {
    this.paused = true
    for (const f of folders) this.fail(f, 'IG_LOGIN_REQUIRED')
  }
  private async read(f: InboxFolder, intent?: NavigationIntent) {
    ensure(!this.paused && !this.closing)
    const page = this.pages.get(f)
    ensure(page && !page.isClosed(), 'Tab đã đóng. Nhấn Kết nối lại.')
    if (this.crashed.has(page)) throw new InboxFailure('IG_TAB_LOST')
    try {
      const state = await inspect(page, this.origin, intent, this.native)
      ensure(this.pages.get(f) === page && !page.isClosed(), 'Trang Instagram đã đổi.')
      this.evidence.set(page, { documentVisible: !!state.visible, folder: state.folder, draft: !!state.draft,
        rowIssues: state.rowIssues, candidates: state.candidates, recognizedRows: state.rows.length, focused: !!state.focused,
        verified: !validateInbox(state, this.account(), f), checkedAt: Date.now() })
      return state
    } catch (e) {
      if (e instanceof Verification) {
        this.halt()
        await page.bringToFront().catch(() => {})
      }
      throw e
    }
  }
  private apply(f: InboxFolder, state: Visible) {
    ensure(!this.paused && !this.closing)
    const account = this.account()
    const issue = validateInbox(state, account, f)
    if (issue) throw new InboxFailure(issue)
    if (!this.store.read('verified-account', false)) this.store.write('verified-account', true)
    const selectionChanged = this.native && this.track(f, state)
    const prior = this.rows.get(f)
    const byId = new Map(prior?.map((c) => [c.id, c]))
    const messages = state.messages
    const latest = messages.at(-1)
    const next = state.rows.map((row) => {
      if (row.readOnly) {
        const previous = byId.get(row.id)
        const same = previous && previous.lastMessagePreview === row.lastMessagePreview
        const incoming = previous && !same && row.lastMessageDirection === 'incoming' && row.lastMessagePreview
        if (incoming) this.incoming(row, hash([row.displayName, row.lastMessagePreview]))
        const seen = same && this.selected === row.id && previous.unread && !row.unread &&
          latest?.direction === 'incoming' && latest.text === row.lastMessagePreview
        return {
          ...row,
          seenAt: same ? previous.seenAt ?? (seen ? iso() : undefined) : undefined,
          lastMessageDirection: same && row.lastMessageDirection === 'unknown'
            ? previous.lastMessageDirection : row.lastMessageDirection,
        }
      }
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
        ((old && old.lastMessagePreview &&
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
    if (this.native) for (const row of next) row.previewVersion = previewVersion(row)
    if (this.native) {
      this.index.merge(account, f, next, state.hints ?? {}, state.offset ?? 0, this.confirmed)
      for (const source of folders) {
        this.rows.set(source, this.index.rows(source))
      }
    } else this.rows.set(f, next)
    const reorderedOrEdited = JSON.stringify(this.rows.get(f)) !== JSON.stringify(prior)
    if (reorderedOrEdited) {
      this.listApplied[f] = Date.now()
      const at = state.mutationAt
      if (typeof at === 'number' && Number.isSafeInteger(at) && at > 0 && at <= Date.now()) this.listChanges[f] = at
      else delete this.listChanges[f]
    }
    const changed = selectionChanged || reorderedOrEdited || JSON.stringify(messages) !== JSON.stringify(this.messages.get(f))
    this.messages.set(f, messages)
    this.status(f, 'connected', next.some((r) => r.readOnly)
      ? 'Theo dõi danh sách đang tải trên Instagram.'
      : 'Đang theo dõi các hội thoại hiển thị.')
    if (changed) this.publish('conversation.updated')
  }
  async connect() {
    if (this.starting) return this.pending
    ensure(!this.busy, 'Đang thực hiện lệnh.')
    this.starting = true
    this.cancelBatch()
    await this.pending
    this.paused = false
    this.pending = this.launch()
      .catch((e) => {
        if (e instanceof Verification) this.halt()
        else if (!this.paused) for (const f of folders) this.fail(f, 'IG_BROWSER')
      })
      .finally(() => {
        this.starting = false
      })
    await this.pending
    if (this.native && !this.closing && !this.paused) this.scheduleBatch()
    this.timer ??= setInterval(() => {
      if (this.paused || this.busy || this.closing) return
      this.count++
      if (this.count % 24 === 0) this.dirty = new Set(folders)
      if (this.dirty.size) this.refresh()
    }, 1000)
  }
  private async launch() {
    for (const f of folders) this.status(f, 'connecting', 'Đang kiểm tra Chrome.')
    if (!this.context) {
      const context = this.localBrowser?.context ?? (await launchAgentBrowser(this.profile, process.env.FLOWER_NATIVE === 'dock'))
      context.setDefaultTimeout(2500)
      this.context = context
      context.once('close', () => {
        if (this.context !== context) return
        this.context = undefined
        this.confirmed = undefined
        this.selected = null
        this.activeSource = undefined
        this.verifiedFolder = undefined
        this.unverified = false
        this.verificationError = undefined
        this.selectionVersion++
        this.pages.clear()
        if (!this.closing) for (const f of folders) this.fail(f, 'IG_TAB_LOST')
      })
    }
    for (const f of folders) {
      const existing = this.pages.get(f)
      // Playwright rejects even reload() on a crashed target. Only an
      // explicit reconnect may replace an owned list without a known draft.
      const replace = existing && this.crashed.has(existing) && this.evidence.get(existing)?.draft === false &&
        [this.origin + '/direct/inbox/', this.origin + '/direct/requests/'].includes(existing.url())
      if (!existing || existing.isClosed() || replace) {
        const initialUrl = f === 'requests' ? requestsUrl : inboxUrl
        const page =
          this.context
            .pages()
            .find(
              (p) =>
                !Array.from(this.pages.values()).includes(p) &&
                [initialUrl, 'about:blank', 'chrome://newtab/'].includes(p.url()),
            ) ?? (await this.context.newPage())
        this.pages.set(f, page)
        if (existing && replace && !existing.isClosed()) await existing.close()
        page.on('crash', () => {
          const source = this.sourceOf(page)
          this.crashed.add(page)
          if (!this.closing && source) this.fail(source, 'IG_TAB_LOST')
        })
        page.on('close', () => {
          const f = this.sourceOf(page)
          if (!this.closing && f) this.fail(f, 'IG_TAB_LOST')
        })
        page.on('domcontentloaded', () => {
          const f = this.sourceOf(page)
          if (!f) return
          this.observedPages.delete(page)
          this.dirty.add(f)
        })
        page.on('framenavigated', (frame) => {
          const f = this.sourceOf(page)
          if (f && frame === page.mainFrame()) {
            if (this.native && this.activeSource === f && this.confirmed && !this.commanding &&
                !frame.url().split(/[?#]/)[0].replace(/\/$/, '').endsWith('/t/' + this.confirmed.thread)) {
              this.selected = null
              this.confirmed = undefined
              this.selectionVersion++
              this.unverified = true
              this.verificationError = 'Đang xác minh hội thoại trên Instagram…'
              this.publish('conversation.updated')
            }
            this.dirty.add(f)
            if (this.native) this.scheduleRefresh()
          }
        })
        if (this.native) await page.exposeFunction('flowerActivated', () => {
          if (this.paused || this.closing || !page?.url().startsWith(this.origin + '/direct/')) return
          const f = this.sourceOf(page)
          if (!f) return
          this.activeSource = f
          this.dirty.add(f)
          this.scheduleRefresh()
        })
        await page.exposeFunction('flowerChanged', () => {
          const f = this.sourceOf(page)
          if (!f) return
          this.dirty.add(f)
          this.scheduleRefresh()
        })
      }
    }
    for (const f of folders) {
      const page = this.pages.get(f)!
      try {
        if (page.url().startsWith(this.origin + '/') && !page.isClosed()) {
          const current = await this.read(f)
          if (current.draft) throw new InboxFailure('IG_DRAFT')
          if (this.native && current.thread) {
            // A reconnect must not navigate away from a verified conversation.
            await this.observe(page)
            this.apply(f, current)
            continue
          }
        }
        const target = this.origin + (f === 'requests' ? '/direct/requests/' : '/direct/inbox/')
        if (page.url() !== target) await page.goto(target, {
          waitUntil: 'domcontentloaded',
          timeout: 12000,
        })
        const state = await waitForInbox(() => this.read(f), this.account(), f, async () => {
          if (f === 'requests') return
          // Only change the active list tab. Never click a conversation or its menu.
          const tab = page.getByRole('tab', { name: labels[f] })
          if (await tab.count() !== 1) throw new InboxFailure('IG_FOLDER_SELECTOR')
          await tab.click()
        })
        await this.observe(page)
        this.apply(f, state)
      } catch (e) {
        if (this.paused) throw e
        this.fail(f, inboxError(e))
      }
    }
    if (this.native && !this.activeSource && !this.paused && !this.closing) {
      const active = folders.filter(f => this.evidence.get(this.pages.get(f)!)?.focused)
      if (active.length === 1) {
        this.activeSource = active[0]
        this.dirty.add(active[0])
      }
    }
  }
  private pageSequence = 0
  private pageIds = new WeakMap<Page, { id: number; windowId: number | null; target?: string }>()
  private observedPages = new WeakSet<Page>()
  private async observe(page: Page) {
    if (this.native && !this.observedPages.has(page)) {
      // Playwright forces document.hasFocus() true even on background tabs.
      // Restore the browser's native focus signal without modifying page APIs.
      const session = await page.context().newCDPSession(page)
      try {
        if (!this.pageIds.has(page)) {
          const info = await session.send('Browser.getWindowForTarget').catch(() => null)
          const target = await session.send('Target.getTargetInfo').catch(() => null)
          this.pageIds.set(page, { id: ++this.pageSequence, windowId: info?.windowId ?? null,
            target: target && hash(target.targetInfo.targetId).slice(0, 12) || undefined })
        }
        await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
        this.observedPages.add(page)
      } finally {
        await session.detach()
      }
    }
    return page.evaluate(() => {
      const w = window as unknown as Window & { flowerInteractionAt?: number; flowerActivated?: () => void; flowerChanged: () => void; flowerMutationAt?: number; flowerObserver?: MutationObserver }
      const root = document.querySelector('main [role=navigation], [role=main] [role=navigation]') ?? document
        .querySelector('a[href*="/direct/t/"]')
        ?.closest('[role=list],nav,aside,[role=navigation]')
      if (w.flowerObserver) return
      // The navigation root itself can be replaced by the SPA. Watch its
      // attachment separately and avoid scanning on composer mutations.
      let current = root
      // At most one Playwright binding call per burst, even during scroll.
      // inspect() releases the latch synchronously at the next DOM read.
      const notify = () => {
        if (w.flowerMutationAt !== undefined) return
        w.flowerMutationAt = Date.now()
        w.flowerChanged()
      }
      const observer = new MutationObserver(notify)
      const listen = () => {
        observer.disconnect()
        if (!current) return
        observer.observe(current, {
          subtree: true, childList: true, characterData: true, attributes: true,
          attributeFilter: ['aria-label', 'aria-selected', 'aria-current', 'aria-pressed', 'aria-busy',
            'title', 'datetime', 'href', 'src', 'style', 'class', 'hidden'],
        })
      }
      listen()
      const roots = new MutationObserver(() => {
        if (current?.isConnected) return
        current = document.querySelector('main [role=navigation], [role=main] [role=navigation]') ??
          document.querySelector('a[href*="/direct/t/"]')?.closest('[role=list],nav,aside,[role=navigation]')
        if (current) { listen(); notify() }
      })
      roots.observe(document, { subtree: true, childList: true })
      if (w.flowerActivated) {
        const activate = (event: Event) => {
          if (!event.isTrusted) return
          w.flowerInteractionAt = Date.now()
          w.flowerActivated?.()
        }
        window.addEventListener('focus', activate)
        document.addEventListener('pointerdown', activate, { capture: true, passive: true })
      }
      document.addEventListener('visibilitychange', notify)
      document.addEventListener('scroll', e => {
        if (e.target instanceof Element && current?.contains(e.target)) notify()
      }, { capture: true, passive: true })
      w.flowerObserver = observer
    })
  }
  private batchTimer?: NodeJS.Timeout
  private batchGeneration = 0
  private cancelBatch() {
    clearTimeout(this.batchTimer)
    this.batchGeneration++
  }
  private scheduleBatch(sources = folders, round = 0) {
    const generation = this.batchGeneration
    this.batchTimer = setTimeout(() => {
      if (this.busy || this.paused || this.closing || this.scanning || generation !== this.batchGeneration) {
        if (this.scanning && generation === this.batchGeneration) this.scheduleBatch(sources, round)
        return
      }
      this.scanning = true
      this.pending = (async () => {
        const next: InboxFolder[] = []
        for (const f of sources) {
          if (this.busy || this.paused || this.closing || generation !== this.batchGeneration) break
          const page = this.pages.get(f)
          if (!page || this.states.get(f)?.status !== 'connected') continue
          try {
            const state = await this.read(f)
            if (state.visible || state.draft || state.thread || this.busy || generation !== this.batchGeneration) continue
            const issue = validateInbox(state, this.account(), f)
            if (issue) {
              if (issue === 'IG_LOADING' && round < 8) next.push(f)
              continue
            }
            this.apply(f, state)
            if (round < 8 && await scrollList(page, this.origin, 'next') !== undefined) next.push(f)
            else {
              await scrollList(page, this.origin, 'restore')
              this.dirty.add(f)
            }
          } catch {
            this.dirty.add(f)
          }
        }
        if (generation === this.batchGeneration && next.length) this.scheduleBatch(next, round + 1)
      })().finally(() => { this.scanning = false })
    }, 650)
  }

  private refreshTimer?: NodeJS.Timeout
  private scheduleRefresh(delay = 70) {
    if (!this.native || this.closing || this.refreshTimer) return
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined
      if (!this.busy && !this.paused && !this.closing && this.dirty.size) this.refresh()
    }, delay)
  }
  private syncedAt?: string
  private syncing = false

  private async rebuildCache() {
    const account = this.account()
    const states = new Map<InboxFolder, Visible>()
    for (const f of folders) {
      try {
        const state = await this.read(f)
        const issue = validateInbox(state, account, f)
        if (issue) throw new InboxFailure(issue)
        states.set(f, state)
      } catch (e) {
        if (!this.paused) this.fail(f, inboxError(e))
        throw new SafeError('Chưa đọc được cả ba nguồn. Cache được giữ nguyên.')
      }
    }
    ensure(!this.closing && !this.paused && account === this.account() &&
      this.statuses.every(s => s.status === 'connected'), 'Kết nối đã thay đổi. Cache được giữ nguyên.')
    const selected = this.selected
    const active = this.activeSource && states.get(this.activeSource)
    ensure(!selected || (active && active.rows.some(row => row.id === selected) && this.actual(active) === selected),
      'Hãy để dòng hội thoại đang mở trong danh sách Instagram rồi thử lại. Cache được giữ nguyên.')
    const batches = folders.map(folder => {
      const { rows, hints, offset } = states.get(folder)!
      return { folder, hints, offset, rows: rows.map(row => ({ ...row, previewVersion: previewVersion(row) })) }
    })
    try {
      this.index = this.index.replace(account, batches, this.confirmed)
    } catch {
      throw new SafeError('Không ghi được cache Instagram. Kiểm tra dung lượng và quyền ghi cục bộ.')
    }
    for (const folder of folders) {
      delete this.listChanges[folder]
      delete this.listApplied[folder]
    }
    this.observed.clear()
    this.stats.clear()
    this.messages.clear()
    for (const f of folders) {
      this.rows.set(f, this.index.rows(f))
      this.track(f, states.get(f)!)
    }
    this.syncedAt = iso()
    this.publish('conversation.updated')
  }

  async syncInbox(reset = false) {
    ensure(this.native && !this.closing && !this.busy, 'Đang xử lý hộp thư. Hãy đợi thao tác hiện tại kết thúc.')
    ensure(!this.paused && this.context, 'Cần kết nối lại Instagram trước khi đồng bộ.')
    if (reset) {
      ensure(this.statuses.every(s => s.status === 'connected'), 'Kết nối đủ ba nguồn trước khi reset. Cache được giữ nguyên.')
      this.cancelBatch()
    }
    this.syncing = true
    this.publish('browser.status.changed')
    const previous = this.pending
    const operation = (async () => {
      await previous
      ensure(!this.closing && !this.paused, 'Đồng bộ bị gián đoạn. Hãy kiểm tra Chrome.')
      if (reset) return this.rebuildCache()
      this.dirty = new Set(folders)
      await this.scan()
    })().finally(() => {
      this.syncing = false
      this.publish('browser.status.changed')
      if (this.dirty.size) this.scheduleRefresh()
    })
    // A rejected replacement must not poison subsequent navigation or shutdown.
    this.pending = operation.catch(() => {})
    await operation
    return this.snapshot
  }

  private scanning = false
  private refresh() {
    if (this.scanning) return
    this.scanning = true
    this.pending = this.scan().finally(() => {
      this.scanning = false
      if (this.dirty.size && !this.paused && !this.busy) this.scheduleRefresh()
    })
  }
  // A native click changes the contents of the visible target, not its CDP
  // identity. Follow it and repair only the redundant background target.
  private repairs = new WeakSet<Page>()
  private async reconcile(f: InboxFolder, page: Page, state: Visible) {
    const actual = state.folder
    if (!actual || actual === f || validateInbox(state, this.account(), actual)) return false
    const peer = this.pages.get(actual)
    if (!peer || peer.isClosed() || this.pageIds.get(peer)?.windowId !== this.pageIds.get(page)?.windowId)
      return false
    // Playwright may report document.hidden=false on every tab. Only the
    // target activated by the user or bringToFront owns the visible list.
    const visible = state.visible && this.activeSource === f
    if (!visible && this.repairs.has(page)) return false
    if (this.commanding || this.navigation.busy) {
      this.dirty.add(f)
      return true
    }
    const checkedAt = Date.now()
    const states = await this.checkDrafts().catch(() => undefined)
    if (!states || this.closing || this.paused) return false
    const latest = states.get(f)!
    const other = states.get(actual)!
    if (latest.folder !== actual || validateInbox(latest, this.account(), actual) ||
        latest.visible !== state.visible || validateInbox(other, this.account(), actual)) return false
    if (visible) {
      if (this.activeSource !== f || this.commanding || this.navigation.busy) return false
      // Avoid committing the previous list while the SPA hydrates a new tab.
      const settled = await waitForInbox(() => this.read(f), this.account(), actual,
        async () => { throw new InboxFailure('IG_FOLDER_MISMATCH') }, 1700)
      if (this.commanding || this.navigation.busy || !settled.visible || settled.draft ||
          this.activeSource !== f || peer.isClosed() || this.pages.get(f) !== page || this.pages.get(actual) !== peer) {
        this.dirty.add(f)
        return true
      }
      const previous = this.rows.get(f)
      if (previous?.length && settled.rows.some(row => previous.some(old => !old.cached && old.id === row.id)))
        throw new InboxFailure('IG_LOADING')
      this.cancelBatch()
      this.pages.set(actual, page)
      this.pages.set(f, peer)
      this.evidence.get(page)!.verified = true
      this.evidence.get(peer)!.verified = false
      this.activeSource = actual
      this.status(f, 'connecting', 'Đang khôi phục thẻ nền.')
      this.apply(actual, settled)
      this.dirty.add(f)
      this.dirty.add(actual)
      this.repairs.delete(peer)
      return true
    }
    if (!this.activeSource || this.activeSource === f || latest.thread ||
        this.commanding || this.navigation.busy) return false
    this.repairs.add(page)
    await restoreList(page, this.origin, f, actual, checkedAt)
    if (f === 'requests' || actual === 'requests') {
      const path = f === 'requests' ? '/direct/requests/' : '/direct/inbox/'
      await page.waitForURL(this.origin + path, { waitUntil: 'domcontentloaded', timeout: 8000 })
      this.observedPages.delete(page)
      await this.observe(page)
    }
    const restored = await waitForInbox(() => this.read(f), this.account(), f, async () => {
      const now = await this.read(f)
      if (!now.folder || now.draft || this.activeSource === f || now.thread ||
          validateInbox(now, this.account(), now.folder))
        throw new InboxFailure('IG_FOLDER_MISMATCH')
      if (actual === 'requests') await restoreList(page, this.origin, f, now.folder, checkedAt)
    })
    this.apply(f, restored)
    this.repairs.delete(page)
    return true
  }

  private async scan() {
    const full = this.dirty.size === folders.length
    for (const f of folders) {
      if (this.paused || this.closing) return
      if (!this.dirty.delete(f)) continue
      const page = this.pages.get(f)
      if (!page || page.isClosed() || !page.url().startsWith(this.origin + '/')) {
        this.fail(f, 'IG_TAB_LOST')
        continue
      }
      try {
        let state = await this.read(f)
        // A reload can land on another folder. Keep observing its tablist
        // so returning to the right folder recovers without waiting for polling.
        if (this.native ? !this.observedPages.has(page) : this.count % 24 === 0) await this.observe(page)
        if (this.native && state.visible && (state.loading || !state.recognized) && !state.accountConflict) {
          // Route, selected tab and rows can settle in different frames.
          await page.waitForTimeout(180)
          state = await this.read(f)
        }
        if (this.native && await this.reconcile(f, page, state)) continue
        this.apply(f, state)
        this.repairs.delete(page)
      } catch (e) {
        if (!this.paused) this.fail(f, inboxError(e))
      }
    }
    if (full && this.statuses.every(s => s.status === 'connected')) {
      this.syncedAt = iso()
      if (!this.syncing) this.publish('browser.status.changed')
    }
  }
  private recheck?: { thread: string; until: number }
  private selectionVersion = 0
  private verificationError?: string
  private unverified = false
  private selected: string | null = null
  private confirmed?: { thread: string; row: string }
  private stats = new Map<InboxFolder, { visible: number; loaded: number; observed: number }>()
  private observed = new Map<InboxFolder, Set<string>>()

  private track(f: InboxFolder, state: Visible) {
    let keys = this.observed.get(f)
    if (!keys) this.observed.set(f, keys = new Set())
    for (const row of state.rows) {
      if (keys.size >= 2000) keys.delete(keys.values().next().value!)
      keys.add(row.id)
    }
    const counts = { loaded: state.rows.length, visible: state.inViewport ?? state.rows.length, observed: keys.size }
    const changed = JSON.stringify(this.stats.get(f)) !== JSON.stringify(counts)
    this.stats.set(f, counts)
    if (!state.visible || this.activeSource !== f) return changed
    const folderChanged = this.verifiedFolder !== f
    this.verifiedFolder = f
    const next = this.actual(state)
    const uncertain = !!state.thread && !next
    if (uncertain && state.thread) {
      // SPA routes can settle before a heading outside the observed list.
      if (this.recheck?.thread !== state.thread)
        this.recheck = { thread: state.thread, until: Date.now() + 3000 }
      if (Date.now() < this.recheck.until && !this.commanding) {
        this.dirty.add(f)
        this.scheduleRefresh(220)
      }
    } else this.recheck = undefined
    const issue = uncertain ? navigationIssue(state, true, undefined,
      state.rows.find(r => r.id === state.selectedRow)?.displayName, true) : undefined
    const error = issue ? '[' + issue + '] ' + navigationIssues[issue] : undefined
    if (this.selected === next && this.unverified === uncertain && error === this.verificationError &&
        (!next || this.confirmed?.thread === state.thread)) return changed || folderChanged
    this.verificationError = error
    this.confirmed = next && state.thread ? { row: next, thread: state.thread } : undefined
    this.selectionVersion++
    this.selected = next
    this.unverified = uncertain
    return true
  }

  private actual(state: Visible) {
    const active = activeRow(state)
    if (active) return active.id
    const bound = this.confirmed
    if (bound && state.title && bound.thread === state.thread && state.rowEvidence !== 'ambiguous' &&
        (!state.selectedRow || state.selectedRow === bound.row) && state.folder &&
        (state.rows.find(r => r.id === bound.row) ?? this.rows.get(state.folder)?.find(r => r.id === bound.row))
          ?.displayName === state.title) return bound.row
    return null
  }

  async verifiedLink(thread: string) {
    const f = this.activeSource
    ensure(this.native && f && !this.busy && !this.paused && this.confirmed?.thread === thread)
    const state = await this.read(f)
    ensure(!this.busy && !this.paused && this.activeSource === f && state.visible &&
      !validateInbox(state, this.account(), f) && state.thread === thread &&
      this.confirmed?.thread === thread && this.actual(state) === this.selected)
    const row = state.rows.find(r => r.id === this.selected && r.displayName === state.title)
    ensure(row && !this.conversations.find(c => c.id === row.id)?.cached)
    return row
  }

  private async checkDrafts() {
    const states = await Promise.all(folders.map(async f => {
      const state = await this.read(f)
      ensure(!state.draft, 'Hoàn tất bản nháp trong Instagram trước khi đổi hội thoại.')
      return [f, state] as const
    }))
    ensure(!this.paused && !this.closing)
    return new Map(states)
  }

  async focusTab(source: InboxFolder, intent?: OpenRequest['intent']) {
    this.acceptIntent(intent)
    return this.navigation.run(current => this.activateFolder(source, current))
  }

  private async activateFolder(source: InboxFolder, currentIntent: () => void) {
    ensure(!this.commanding && !this.paused && !this.closing, 'Chrome chưa sẵn sàng.')
    this.commanding = true
    try {
      await this.pending
      currentIntent()
      const page = this.pages.get(source)
      ensure(page && !page.isClosed(), 'Tab đã đóng. Nhấn Kết nối lại.')
      const states = await this.checkDrafts()
      currentIntent()
      const before = states.get(source)!
      const issue = validateInbox(before, this.account(), source)
      if (issue === 'IG_FOLDER_MISMATCH' && source !== 'requests' && before.folder !== 'requests') {
        // Explicit recovery also works when the duplicate list is in view.
        const shop = this.account()
        try {
          await waitForInbox(() => this.read(source), shop, source, async () => {
            const latest = (await this.checkDrafts()).get(source)!
            ensure(latest.folder === before.folder && latest.recognized && !latest.loading &&
              validateInbox(latest, shop, source) === 'IG_FOLDER_MISMATCH', 'Hộp thư đã đổi. Hãy kiểm tra lại.')
            const tab = page.getByRole('tab', { name: labels[source] })
            ensure(await tab.count() === 1, 'Không xác định được thẻ hộp thư.')
            currentIntent()
            await tab.click({ timeout: 2000 })
          })
        } catch (error) {
          if (error instanceof SafeError) throw error
          throw new SafeError('Không khôi phục được thẻ hộp thư. Kiểm tra Instagram.')
        }
      } else if (issue === 'IG_ROWS_SELECTOR') {
        // An inactive virtual list can be unmounted. Its account and selected
        // tab already matched. Activate once and still require real rows/empty.
        await page.bringToFront()
        await waitForInbox(() => this.read(source), this.account(), source,
          async () => { throw new InboxFailure('IG_FOLDER_MISMATCH') }, 2500)
      } else ensure(!issue, 'Kiểm tra thẻ trong Instagram.')
      currentIntent()
      ensure(page === this.pages.get(source) && !page.isClosed(), 'Trang Instagram đã thay đổi.')
      if (issue !== 'IG_ROWS_SELECTOR' && (issue || !before.visible || this.activeSource !== source))
        await page.bringToFront()
      const current = await this.read(source)
      currentIntent()
      ensure(current.visible && !validateInbox(current, this.account(), source), 'Chưa xác minh được thẻ hộp thư.')
      this.activeSource = source
      this.apply(source, current)
      return { source, agent: this.snapshot }
    } finally {
      this.commanding = false
      this.dirty.add(source)
      this.scheduleRefresh()
    }
  }

  private navigation = new LatestNavigation()
  private readonly lastIntent = new Map<string, number>()

  private acceptIntent(intent: OpenRequest['intent']) {
    ensure(!this.starting && !this.paused && !this.closing &&
      (!this.commanding || this.navigation.busy), 'Chrome chưa sẵn sàng.')
    if (intent) {
      ensure((this.lastIntent.get(intent.client) ?? 0) < intent.sequence,
        '[IG_SUPERSEDED] Đã có lựa chọn mới hơn.')
      this.lastIntent.delete(intent.client)
      this.lastIntent.set(intent.client, intent.sequence)
      if (this.lastIntent.size > 32) this.lastIntent.delete(this.lastIntent.keys().next().value!)
    }
    this.cancelBatch()
  }

  async openNative(input: OpenRequest) {
    if (input.order) {
      ensure(!this.busy && !this.paused && !this.closing && this.selected === input.id,
        'Cần xác minh lại hội thoại trước khi kiểm tra cọc.')
      this.cancelBatch()
      return this.navigate(input, () => {})
    }
    this.acceptIntent(input.intent)
    return this.navigation.run(current => this.navigate(input, current))
  }

  private async navigate(input: OpenRequest, current: () => void) {
    const trace = new NavigationTrace(input)
    const known = this.conversations.find(c => c.id === input.id && c.folder === input.source)
    ensure(known && !this.closing && !this.paused && !this.starting, 'Kiểm tra lại danh sách hội thoại.')
    const command: Command = {
      key: input.key, id: input.id, name: known.displayName, source: input.source,
      action: input.order ? 'deposit' : 'open', order: input.order,
    }
    let page = this.pages.get(input.source)
    const expected = !known.readOnly ? input.id : this.confirmed?.row === input.id ? this.confirmed.thread : undefined
    let last: Visible | undefined
    let result = 'blocked'
    const isCurrentPage = () => !!page && this.pages.get(input.source) === page &&
      !page.isClosed() && this.activeSource === input.source
    return this.queue.run(command, async (guard, commit) => {
      this.commanding = true
      try {
        await this.pending
        current()
        trace.mark('queue')
        page = this.pages.get(input.source)
        ensure(page && !page.isClosed() && this.states.get(input.source)?.status === 'connected', 'Kiểm tra nguồn hộp thư.')
        const states = await this.checkDrafts()
        trace.mark('drafts')
        let before = states.get(input.source)!
        last = before
        if (known.cached && !input.order && !before.rows.some(r => r.id === known.id)) {
          ensure(!validateInbox(before, this.account(), input.source), 'Chưa xác minh nguồn.')
          const offset = this.index.offset(input.id)
          ensure(offset !== undefined, 'Hãy chọn lại từ Instagram.')
          current()
          if (!before.visible || this.activeSource !== input.source) await page.bringToFront()
          this.activeSource = input.source
          current()
          await scrollList(page, this.origin, offset)
          await page.waitForTimeout(350)
          current()
          before = await this.read(input.source)
          this.apply(input.source, before)
          ensure(!before.draft && before.rows.some(r => r.id === known.id),
            'Đã tìm trong danh sách. Vui lòng chọn lại dòng hiện tại để xác minh khách.')
        }
        const row = uniqueTarget(before, this.account(), input)
        const verified = (state: Visible) =>
          isCurrentPage() && state.visible && (!expected || expected === state.thread) && this.actual(state) === row.id
        if (input.order) {
          ensure(verified(before), 'Hãy chọn đúng hội thoại để xác nhận cọc.')
          await this.confirm(row, input.order)
          const after = await this.read(input.source)
          uniqueTarget(after, this.account(), input)
          ensure(verified(after) && !after.draft, 'Hội thoại đã thay đổi. Kiểm tra lại Instagram.')
          last = after
          result = 'verified'
          return { id: row.id, selectionVersion: this.selectionVersion }
        }
        guard()
        current()
        if (verified(before)) {
          this.apply(input.source, before)
          result = 'verified'
          return { id: row.id, selectionVersion: this.selectionVersion }
        }
        if (!before.visible || this.activeSource !== input.source) await page.bringToFront()
        this.activeSource = input.source
        current()
        guard()
        trace.mark('page')
        if (this.actual(before) !== row.id) {
          const pressed = await this.read(input.source, { row, account: this.account().toLowerCase() })
          ensure(pressed.clicked, 'Không xác định được đúng dòng. Hãy chọn trong Instagram.')
          commit()
          trace.mark('click')
        }
        for (let i = 0; i < 28; i++) {
          guard()
          current()
          const state = await this.read(input.source)
          current()
          last = state
          if (state.thread && (state.thread !== before.thread || state.selectedRow === row.id)) trace.mark('route')
          if (state.title === row.displayName) trace.mark('header')
          if (state.visible && state.thread && state.title === row.displayName &&
              !validateInbox(state, this.account(), input.source) && verified(state)) {
            this.apply(input.source, state)
            trace.mark('verified')
            result = 'verified'
            return { id: row.id, selectionVersion: this.selectionVersion }
          }
          await page.waitForTimeout(i < 6 ? 45 : 160)
        }
        const state = last!
        const issue = navigationIssue(state, isCurrentPage(), expected, row.displayName,
          !validateInbox(state, this.account(), input.source))
        if (isCurrentPage() && !validateInbox(state, this.account(), input.source)) this.apply(input.source, state)
        throw new SafeError('[' + issue + '] ' + navigationIssues[issue])
      } catch (error) {
        result = error instanceof SafeError ? error.message.match(/^\[(IG_[A-Z_]+)\]/)?.[1] ?? 'blocked' : 'failed'
        throw error
      } finally {
        const identity = page && this.pageIds.get(page)
        const active = this.activeSource && this.pages.get(this.activeSource)
        this.log?.('native_navigation', trace.report(identity?.id ?? 0, identity?.windowId ?? null,
          active ? this.pageIds.get(active)?.id ?? null : null, last, expected,
          last?.title === known.displayName, result))
        this.commanding = false
        this.dirty.add(input.source)
        this.scheduleRefresh()
      }
    })
  }

  command(c: Command) {
    ensure(!this.native && !this.starting && !this.paused && !this.closing, 'Thao tác trực tiếp trong Instagram.')
    return this.queue.run(c, async (guard, commit) => {
      this.commanding = true
      try {
        await this.pending
        const conv = this.conversations.find(
          (r) => r.id === c.id && r.displayName === c.name && r.folder === c.source,
        )
        const page = this.pages.get(c.source)
        ensure(
          conv && !conv.readOnly && page && !this.starting && this.states.get(c.source)?.status === 'connected',
          'Hội thoại không còn sẵn sàng.',
        )
        for (const f of folders) {
          const tab = this.pages.get(f)
          if (tab && !tab.isClosed() && tab.url().startsWith(this.origin + '/')) await this.read(f)
        }
        if (c.action === 'send') this.publish('message.send.started', { key: c.key })
        const result = await operate(
          c,
          this.account().toLowerCase(),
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
        this.dirty = new Set(folders)
      }
    })
  }
  async close() {
    this.closing = true
    this.cancelBatch()
    clearTimeout(this.refreshTimer)
    clearInterval(this.timer)
    await this.pending
    clearInterval(this.timer)
    await this.queue.idle()
    await this.context?.close()
  }
}
