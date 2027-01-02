import type { Page } from 'playwright'
import type { Conversation, Message, InboxFolder } from '@/types'
import { ensure, hash, SafeError, type Command } from './core'

import { instagram } from './agentBrowser'
export { instagram }
export const labels = {
  primary: /^(Primary|Chính)$/i,
  general: /^(General|Chung)$/i,
  requests: /^(Message requests|Requests|Tin nhắn (đang )?chờ)$/i,
  accept: /^(Accept|Chấp nhận)$/i,
  unread: /^(Mark as unread|Đánh dấu (là )?chưa đọc)$/i,
  moveGeneral: /^(Move to General|Chuyển (sang|vào) Chung)$/i,
  movePrimary: /^(Move to Primary|Chuyển (sang|vào) Chính)$/i,
  send: /^(Send|Gửi)$/i,
}
export class Verification extends SafeError {
  constructor() {
    super('Dừng tự động hóa. Đăng nhập hoặc xác minh trong Chrome rồi nhấn Kết nối lại.')
  }
}
export interface Visible {
  rowIssues?: Record<string, number>
  candidates?: number
  mutationAt?: number
  draft?: boolean
  clicked?: boolean
  /** Page visibility is independent of Windows foreground activation. */
  visible?: boolean
  focused?: boolean
  rowEvidence?: 'aria' | 'click-route' | 'ambiguous' | 'none'
  selectedRow?: string
  inViewport?: number
  hints?: Record<string, string>
  offset?: number
  account: string
  accountConflict?: boolean
  loading?: boolean
  folder?: InboxFolder
  rows: Conversation[]
  thread?: string
  title?: string
  messages: Message[]
  blocked: boolean
  recognized: boolean
}
export interface NavigationIntent { row: Conversation; account: string }
export async function inspect(page: Page, origin = instagram, intent?: NavigationIntent, native = false): Promise<Visible> {
  const url = new URL(page.url())
  ensure(url.origin === origin, 'Tab không còn ở Instagram.')
  if (/^\/(accounts|challenge|checkpoint|captcha|auth_platform)\//.test(url.pathname)) throw new Verification()
  const data = await page.evaluate(({ expected, intent, native }): Visible => {
    // Acknowledge the pending observer burst before reading this layout.
    const signal = window as Window & { flowerMutationAt?: number }
    const mutationAt = signal.flowerMutationAt
    signal.flowerMutationAt = undefined
    const visible = (n: Element) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden'
    const list = (root: ParentNode, s: string) => Array.from(root.querySelectorAll<HTMLElement>(s)).filter(visible)
    const label = (el: HTMLElement) => el.getAttribute('aria-label') || el.innerText.trim()
    const blocked =
      location.origin !== expected ||
      !!list(document, 'input[type=password],iframe[title*="captcha" i],input[autocomplete="one-time-code"]')
        .length ||
      list(document, '[role=dialog],[role=alert],h1,h2').some((n) =>
        /captcha|verify your|confirm your identity|suspicious|try again later|we restrict|automated behavior|unusual activity|account suspended|xác minh|xác nhận danh tính|thử lại sau|giới hạn|tự động hóa|bất thường|tạm khóa/i.test(
          n.innerText,
        ),
      )
    if (blocked) return { account: '', rows: [], messages: [], blocked, recognized: false }
    const navigation = list(document, 'main [role=navigation], [role=main] [role=navigation]')
    const inbox = navigation.find((el) => el.querySelector('[role=tablist], [role=button] abbr')) ??
      (navigation.length === 1 ? navigation[0] : undefined)
    const handles = new Set<string>()
    const handle = (s: string) => s.trim().match(/^@?([\w.]{1,30})$/)?.[1]?.toLowerCase()
    for (const anchor of list(document, 'a[href]')) {
      // In collapsed navigation, the Profile caption has textContent but no innerText.
      if (anchor.closest('[role=log], [role=row], [role=listitem], [role=button], header')) continue
      const profile = /^(Profile|Trang cá nhân|Hồ sơ)$/i
      if (![label(anchor), anchor.textContent?.trim(), anchor.querySelector('img')?.alt].some(
        (s) => s && profile.test(s),
      )) continue
      const href = new URL(anchor.getAttribute('href')!, location.href)
      const name = href.pathname.match(/^\/([\w.]{1,30})\/?$/)?.[1]
      if (href.origin === expected && name && !href.search && !href.hash) handles.add(name.toLowerCase())
    }
    if (inbox?.querySelector('[role=tablist]')) {
      for (const title of list(inbox, '[role=button] h2, [role=button] [role=heading]')) {
        if (title.closest('[role=button]')?.querySelector('abbr,span[title]')) continue
        const name = handle(title.innerText)
        if (name) handles.add(name)
      }
    }
    const account = handles.size === 1 ? [...handles][0] : ''
    const selected = list(inbox ?? document, '[role=tab][aria-selected=true], [role=tab][aria-current=page]')
      .map((el) => label(el).replace(/\s*\(\d+\+?\)$/, ''))
    const requests = /^(Message requests|Requests|Tin nhắn (đang )?chờ|Yêu cầu nhắn tin)$/i
    if (/^\/direct\/requests\/(?:t\/\d+\/?)?$/.test(location.pathname) &&
        list(document, 'h1,h2,[role=heading]').some((el) => requests.test(label(el)))) {
      selected.push('Requests')
    }
    const matches = [
      ['primary', /^(Primary|Chính)$/i],
      ['general', /^(General|Chung)$/i],
      ['requests', requests],
    ] as const
    const active = matches.filter(([, pattern]) => selected.some((s) => pattern.test(s)))
    const folder = active.length === 1 ? active[0][0] : undefined
    const thread = location.pathname.match(/^\/direct\/(?:requests\/)?t\/(\d{1,40})\/?$/)?.[1]
    // Direct uses an account link or a button depending on the thread.
    // Scope the title to the conversation, never the side list or message body.
    const headingSelector = [
      'header h1', 'header h2', 'header [role=heading]', '[role=button] h2',
      '[role=button] [role=heading]', 'a[role=link][href] h2[dir]',
    ].map(s => ':is(main,[role=main]) ' + s).join(',')
    const inThread = (el: HTMLElement) =>
      !el.closest('[role=navigation],[role=log],[role=row],[role=dialog],[role=article],article,[role=grid]')
    const headings = list(document, headingSelector).filter(inThread)
    const titles = new Set((headings.length ? headings : list(document, 'main header a[href]').filter(inThread))
      .map(el => {
        const link = el.closest<HTMLAnchorElement>('a[href]')
        if (link && new URL(link.href, location.href).origin !== expected) return ''
        const caption = el.querySelector<HTMLElement>('span[title]')
        return (caption?.title || el.innerText).trim()
      }).filter(Boolean))
    const title = titles.size === 1 ? [...titles][0] : undefined
    const time = (node: Element) => {
      const stamp = node.querySelector('time[datetime]')?.getAttribute('datetime')
      return stamp && /^\d{4}-\d\d-\d\dT/.test(stamp) && Number.isFinite(Date.parse(stamp))
        ? new Date(stamp).toISOString()
        : ''
    }
    const unreadCount = (el: HTMLElement) => {
      const labels = [el, ...el.querySelectorAll('[aria-label]')]
      for (const item of labels) {
        const count = item.getAttribute('aria-label')?.trim().match(/^(\d{1,6}) (?:unread messages?|tin nhắn chưa đọc)$/i)
        if (count && Number(count[1])) return Number(count[1])
      }
    }
    const elements = new Map<string, HTMLElement>()
    const rows: Conversation[] = []
    const hints: Record<string, string> = {}
    const anchors = list(inbox ?? document, 'a[href*="/direct/t/"],a[href*="/direct/requests/t/"]').slice(0, 100)
    for (const a of anchors) {
      const link = new URL(a.getAttribute('href')!, location.href)
      const id = link.pathname.match(/^\/direct\/(?:requests\/)?t\/(\d{1,40})\/?$/)?.[1]
      const lines = a.innerText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      const name = list(a, 'span[dir] span[title]')[0]?.title || lines[0]
      if (!id || !folder || link.origin !== expected || !name || name.length > 180 || link.search || link.hash)
        continue
      elements.set(id, a)
      const preview = (lines[1] || '').slice(0, 280)
      const count = unreadCount(a)
      const unread = !!count ||
        !!list(a, '[aria-label="Unread"],[aria-label="Chưa đọc"]').length ||
        /^(Unread|Chưa đọc)(,|:|$)/i.test(label(a))
      const outgoing = /^(You|Bạn):\s/i.test(preview)
      rows.push({
        id,
        displayName: name,
        folder,
        unread,
        unreadCount: count,
        lastMessageAt: time(a),
        lastMessageTimeLabel: a.querySelector('abbr')?.innerText.trim().slice(0, 32),
        lastMessagePreview: preview,
        lastMessageDirection: outgoing ? 'outgoing' : unread && preview ? 'incoming' : 'unknown',
        instagramUrl: link.href,
      })
    }
    // Direct also renders virtualized buttons with no href or public thread ID.
    // These keys are local to a DOM row. They can never pass the numeric command schema.
    const buttons = inbox ? list(inbox, '[role=button]').filter((el) =>
      !el.closest('a[href],[role=tablist]') && !!el.querySelector('abbr') && !!el.querySelector('span[dir] span[title]'),
    ).slice(0, 100) : []
    const view = window as Window & { flowerRows?: WeakMap<Element, { name: string; id: string; picture?: string }> }
    const rowIssues: Record<string, number> = {}
    const skip = (kind: string) => { rowIssues[kind] = (rowIssues[kind] ?? 0) + 1 }
    for (const row of buttons) {
      const title = list(row, 'span[dir] span[title]').filter(el =>
        el.innerText.trim() === el.title.trim() && !el.closest('[role=status],[aria-live],abbr'),
      )
      const name = title[0]?.title?.trim()
      const stamp = list(row, 'abbr')
      if (!folder || !name || name.length > 180 || title.length !== 1 || stamp.length !== 1) {
        skip(!folder ? 'folder' : !name ? 'noTitle' : name.length > 180 ? 'titleLimit' :
          title.length !== 1 ? 'multipleTitles' : 'time')
        continue
      }
      const at = stamp[0]
      const timeLabel = at.innerText.trim().slice(0, 32)
      const preview = list(row, 'span[dir]').find((el) =>
        !el.contains(title[0]) && !el.contains(at) && !at.contains(el) &&
        !!(title[0].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        !!(el.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING),
      )?.innerText.trim().slice(0, 280) ?? ''
      if (!timeLabel || !preview ||
          !(title[0].compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        skip(!timeLabel ? 'noTime' : !preview ? 'noPreview' : 'order')
        continue
      }
      const count = unreadCount(row)
      const unread = !!count || list(row, '[aria-label],div').some((el) =>
        /^(Unread|Chưa đọc)$/i.test(label(el)) &&
        !!(at.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
      )
      view.flowerRows ??= new WeakMap()
      const picture = row.querySelector('img')?.getAttribute('src')
      const filename = picture?.split('?')[0].match(/\/(\d{5,}_\d{5,}_\d{5,}_n)\./)?.[1]
      let key = view.flowerRows.get(row)
      // A name change on the same mounted button with the same picture can
      // update its preview. Never reuse a key for a different profile picture.
      if (!key || key.picture !== filename || (!filename && key.name !== name)) {
        key = { name, id: 'view:' + crypto.randomUUID(), picture: filename }
        view.flowerRows.set(row, key)
      }
      elements.set(key.id, row)
      // No image URL is returned, loaded by the CRM or used to authorize a click.
      hints[key.id] = JSON.stringify(filename ? [name, filename] : [name, preview])
      const username = list(row, 'span[dir]').map(el => el.innerText.trim())
        .find(text => text === name && /^@[\w.]{1,30}$/.test(text))?.slice(1)
      rows.push({
        id: key.id, username,
        displayName: name,
        folder,
        unread,
        unreadCount: count,
        lastMessageAt: time(row),
        lastMessageTimeLabel: timeLabel,
        lastMessagePreview: preview,
        lastMessageDirection: /^(You|Bạn):\s/i.test(preview) ? 'outgoing' : unread && preview ? 'incoming' : 'unknown',
        instagramUrl: '',
        readOnly: true,
      })
    }
    // Virtualized lists can change CSS positions without moving DOM nodes.
    // Preserve the order Instagram draws, including pins and mixed links/buttons.
    const positions = new Map([...elements].map(([id, el]) => [id, el.getBoundingClientRect().top]))
    rows.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!)
    let container = elements.values().next().value?.parentElement
    while (container && inbox?.contains(container) && !['auto', 'scroll'].includes(getComputedStyle(container).overflowY))
      container = container.parentElement
    const offset = container && inbox?.contains(container) ? container.scrollTop : 0
    const messages: Message[] = []
    if (thread && title) {
      const nodes = list(
        document,
        'main [role=log] [role=row],main [role=grid] [role=row],[role=main] [role=listitem]',
      ).slice(native ? -1 : -60)
      for (const node of nodes) {
        const sender = node.getAttribute('aria-label') || ''
        const outgoing = /^(You sent|Sent by you|Bạn đã gửi|Bạn gửi)(:|,|$)/i.test(sender)
        const incoming =
          sender === title ||
          sender.startsWith(title + ':') ||
          sender === 'Sent by ' + title ||
          sender === title + ' đã gửi'
        if (!outgoing && !incoming) continue
        const text = node.querySelector<HTMLElement>('[dir=auto]')?.innerText?.trim().slice(0, 4000)
        const image = !!list(node, 'img[alt="Photo"],img[alt="Ảnh"]').length
        if (!text && !image) continue
        const sentAt = time(node)
        const id = node.id || [thread, sentAt, messages.length].join('-')
        const status = list(node, '[aria-label],[role=status]').map(label)
        messages.push({
          id,
          conversationId: thread,
          direction: outgoing ? 'outgoing' : 'incoming',
          kind: image ? 'image' : 'text',
          text: image ? '[Hình ảnh]' : text,
          sentAt,
          status:
            !outgoing || status.some((s) => /^(Sent|Delivered|Seen|Đã gửi|Đã nhận|Đã xem)$/i.test(s))
              ? 'sent'
              : status.some((s) => /failed|không gửi được/i.test(s))
                ? 'failed'
                : 'unknown',
        })
      }
    }
    const empty = list(inbox ?? document, 'h2,p,[role=status],span').some((n) =>
      !n.closest('[role=button],a[href], [role=row]') &&
      /^(No messages|No requests|No message requests|Chats will appear here after you send or receive a message[.]?|Đoạn chat sẽ xuất hiện ở đây sau khi bạn gửi hoặc nhận tin nhắn[.]?|Không có tin nhắn|Không có yêu cầu nào)$/i.test(
        n.innerText.trim(),
      ),
    )
    const draft = Array.from(document.querySelectorAll<HTMLInputElement>('input[type=file]')).some(el => !!el.files?.length) ||
      !!list(document, 'textarea, [contenteditable=true]').find(el =>
      el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? !!el.value : !!el.innerText.trim(),
    )
    const loading = document.readyState === 'loading' || !!list(inbox ?? document, '[role=progressbar],[aria-busy=true]').length
    const candidates = anchors.length + buttons.length
    const recognized = !!folder && !!account && location.pathname.startsWith('/direct/') &&
      (rows.length > 0 || empty) && rows.length === candidates &&
      new Set(rows.map(r => r.id)).size === rows.length
    const selectedRows = [...elements].filter(([, el]) =>
      el.matches('[aria-current=page],[aria-selected=true],[aria-pressed=true]') ||
      !!el.querySelector('[aria-current=page],[aria-selected=true]'),
    )
    const pageState = window as Window & {
      flowerTargets?: Map<string, HTMLElement>
      flowerClick?: { id: string; from: string; expires: number; thread?: string }
    }
    if (native && !pageState.flowerTargets) {
      document.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return
        const target = event.target
        const item = [...pageState.flowerTargets!].find(([, el]) => el.contains(target))
        if (item) pageState.flowerClick = { id: item[0], from: location.pathname, expires: Date.now() + 4500 }
      }, true)
    }
    if (native) pageState.flowerTargets = elements
    const click = pageState.flowerClick
    if (click && !click.thread && thread && click.from !== location.pathname && Date.now() < click.expires)
      click.thread = thread
    const selectedRow = selectedRows.length === 1 ? selectedRows[0][0] :
      !selectedRows.length && thread && click?.thread === thread ? click.id : undefined
    const inViewport = [...elements.values()].filter(el => {
      const rect = el.getBoundingClientRect()
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
      return el.contains(document.elementFromPoint(x, y))
    }).length
    // Recheck identity and activate the same DOM element within this browser task.
    // Native navigation never clicks a message, composer, menu or folder action.
    let clicked = false
    if (intent && !draft && !loading && recognized && account === intent.account &&
        folder === intent.row.folder && !document.hidden && !list(document, '[role=dialog],[role=menu]').length) {
      const target = intent.row
      const matches = rows.filter(r => r.displayName === target.displayName)
      const row = rows.find(r => r.id === target.id)
      const el = elements.get(target.id)
      if (row && el?.isConnected && row.displayName === target.displayName &&
          (!target.readOnly || (matches.length === 1 && row.lastMessagePreview && row.lastMessageTimeLabel)) &&
          row.lastMessagePreview === target.lastMessagePreview && row.lastMessageAt === target.lastMessageAt &&
          row.lastMessageTimeLabel === target.lastMessageTimeLabel && row.unread === target.unread &&
          !el.matches('[aria-disabled=true],[disabled]')) {
        el.click()
        clicked = true
      }
    }
    return {
      account, folder, rows, thread, title, messages, blocked, recognized, loading, mutationAt, candidates, rowIssues,
      accountConflict: handles.size > 1, visible: !document.hidden, focused: document.hasFocus(),
      rowEvidence: selectedRows.length > 1 ? 'ambiguous' : selectedRows.length === 1 ? 'aria' :
        selectedRow ? 'click-route' : 'none',
      clicked, draft, selectedRow, inViewport, hints, offset,
    }
  }, { expected: origin, intent, native })
  if (data.blocked) throw new Verification()
  for (const [id, hint] of Object.entries(data.hints ?? {})) data.hints![id] = hash(hint)
  return data
}
export function button(page: Page, name: RegExp) {
  return page
    .getByRole('button', { name })
    .or(page.getByRole('menuitem', { name }))
    .or(page.getByRole('tab', { name }))
    .or(page.getByRole('link', { name }))
}
export function checkTarget(data: Visible, account: string, c: Command, open = true) {
  ensure(
    data.recognized &&
      data.account === account.toLowerCase() &&
      data.folder === c.source &&
      data.rows.some((r) => r.id === c.id && r.displayName === c.name) &&
      (!open || (data.thread === c.id && data.title === c.name)),
    'Không xác minh được tài khoản, hộp thư hoặc hội thoại. Kiểm tra Chrome.',
  )
}
export function attachment(encoded: string) {
  const match = /^data:image\/(png|jpeg);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(encoded)
  ensure(match, 'Chỉ nhận PNG hoặc JPEG.')
  const buffer = Buffer.from(match[2], 'base64')
  const png = match[1] === 'png'
  const magic = png ? '89504e470d0a1a0a' : 'ffd8ff'
  ensure(
    buffer.length <= 3 * 1024 * 1024 &&
      buffer.length > 24 &&
      buffer.toString('hex', 0, magic.length / 2) === magic &&
      buffer.toString('base64') === match[2],
    'Ảnh không hợp lệ hoặc quá 3 MB.',
  )
  return { buffer, mimeType: 'image/' + match[1], name: png ? 'image.png' : 'image.jpg' }
}
