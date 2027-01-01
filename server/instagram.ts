import type { Page } from 'playwright'
import type { Conversation, Message, InboxFolder } from '@/types'
import { ensure, SafeError, type Command } from './core'

export const instagram = 'https://www.instagram.com'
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
  account: string
  folder?: InboxFolder
  rows: Conversation[]
  thread?: string
  title?: string
  messages: Message[]
  blocked: boolean
  recognized: boolean
}
export async function inspect(page: Page, origin = instagram): Promise<Visible> {
  const url = new URL(page.url())
  ensure(url.origin === origin, 'Tab không còn ở Instagram.')
  if (/^\/(accounts|challenge|checkpoint|captcha|auth_platform)\//.test(url.pathname)) throw new Verification()
  const data = await page.evaluate((expected): Visible => {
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
    const profile = list(document, 'a[href]').filter(
      (el) =>
        /^(Profile|Trang cá nhân|Hồ sơ)$/i.test(label(el)) ||
        el.querySelector('img[alt="Profile"],img[alt="Trang cá nhân"]'),
    )
    const account =
      profile.length === 1 ? profile[0].getAttribute('href')?.match(/^\/([\w.]{1,30})\/?$/)?.[1] || '' : ''
    const selected = list(document, '[aria-selected=true],[aria-current=page],[aria-pressed=true],h1,h2').map(
      label,
    )
    const matches = [
      ['primary', /^(Primary|Chính)$/i],
      ['general', /^(General|Chung)$/i],
      ['requests', /^(Message requests|Requests|Tin nhắn (đang )?chờ)$/i],
    ] as const
    const active = matches.filter(([, pattern]) => selected.some((s) => pattern.test(s)))
    const folder = active.length === 1 ? active[0][0] : undefined
    const thread = location.pathname.match(/^\/direct\/t\/(\d{1,40})\/?$/)?.[1]
    const headings = list(
      document,
      'main header h1,main header h2,main header [role=heading],main header a[href],[role=main] header [role=heading]',
    )
    const title = headings.length === 1 ? headings[0].innerText.trim() : undefined
    const time = (node: Element) => {
      const stamp = node.querySelector('time[datetime]')?.getAttribute('datetime')
      return stamp && /^\d{4}-\d\d-\d\dT/.test(stamp) && Number.isFinite(Date.parse(stamp))
        ? new Date(stamp).toISOString()
        : ''
    }
    const rows: Conversation[] = []
    const anchors = list(document, 'a[href*="/direct/t/"]').slice(0, 100)
    for (const a of anchors) {
      const link = new URL(a.getAttribute('href')!, location.href)
      const id = link.pathname.match(/^\/direct\/t\/(\d{1,40})\/?$/)?.[1]
      const lines = a.innerText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      const name = lines[0]
      if (!id || !folder || link.origin !== expected || !name || name.length > 180 || link.search || link.hash)
        continue
      const preview = (lines[1] || '').slice(0, 280)
      const unread =
        !!list(a, '[aria-label="Unread"],[aria-label="Chưa đọc"]').length ||
        /^(Unread|Chưa đọc)(,|:|$)/i.test(label(a))
      const outgoing = /^(You|Bạn):\s/i.test(preview)
      rows.push({
        id,
        displayName: name,
        folder,
        unread,
        lastMessageAt: time(a),
        lastMessagePreview: preview,
        lastMessageDirection: outgoing ? 'outgoing' : unread && preview ? 'incoming' : 'unknown',
        instagramUrl: link.href,
      })
    }
    const messages: Message[] = []
    if (thread && title) {
      const nodes = list(
        document,
        'main [role=log] [role=row],main [role=grid] [role=row],[role=main] [role=listitem]',
      ).slice(-60)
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
    const empty = list(document, 'h2,p,[role=status]').some((n) =>
      /^(No messages|No requests|No message requests|Không có tin nhắn|Không có yêu cầu nào)$/i.test(
        n.innerText.trim(),
      ),
    )
    return {
      account,
      folder,
      rows,
      thread,
      title,
      messages,
      blocked,
      recognized:
        !!folder &&
        !!account &&
        location.pathname.startsWith('/direct/') &&
        (rows.length > 0 || empty) &&
        rows.length === anchors.length &&
        new Set(rows.map((r) => r.id)).size === rows.length,
    }
  }, origin)
  if (data.blocked) throw new Verification()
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
      data.account === account &&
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
