import type { AppServices } from './interfaces'
import type {
  AppNotification,
  AppSettings,
  Conversation,
  Message,
  Order,
  AgentSourceState,
  SheetsConnectionState,
} from '@/types'
import { createDefaultSettings, isAppsScriptUrl } from '@/domain/settingsRules'
import { WebSpeechService } from './mock/localServices'
import type { Placement, DockState } from '../../server/native'
import type { Command } from '../../server/core'

interface Orders {
  revision?: number
  epoch?: string
  orders: Order[]
  statusOptions: string[]
  syncedAt: string | null
  state: SheetsConnectionState
}
interface Inbox {
  verifiedFolder?: Conversation['folder']
  cache?: Record<Conversation['folder'] | 'total' | 'bytes', number>
  syncedAt?: string
  syncing?: boolean
  revision?: number
  epoch?: string
  native?: boolean
  selected?: string | null
  unverified?: boolean
  verificationError?: string
  selectionVersion?: number
  counts?: Partial<Record<Conversation['folder'], { visible: number; loaded: number; observed: number }>>
  statuses: AgentSourceState[]
  conversations: Conversation[]
  messages: Message[]
}
export interface Snapshot {
  settings: AppSettings
  links: Record<string, string>
  items: AppNotification[]
  agent: Inbox
  sheets: Orders
}
export interface Update {
  id: number
  type: string
  at: string
  payload?: { item?: AppNotification; minutes?: number; preview?: string; key?: string }
}
export interface Live {
  openNative: (row: Conversation, order?: Order) => Promise<{ id: string; selectionVersion: number }>
  syncInbox: (reset?: boolean) => Promise<Inbox>
  refreshSelection: () => Promise<void>
  focusTab: (source: Conversation['folder']) => Promise<unknown>
  place: (placement: Placement) => Promise<{ state: DockState }>
  subscribe: (change: (patch: Partial<Snapshot>, event: Update) => void, lost: () => void) => () => void
  mark: (ids: string[]) => Promise<AppNotification[]>
  clear: () => Promise<AppNotification[]>
}
type Version = Pick<Orders, 'revision' | 'epoch'>
export function acceptsSnapshot(current: Version, next: Version, snapshot: boolean) {
  if (!current.epoch) return true
  if (current.epoch !== next.epoch) return snapshot
  return (next.revision ?? 0) >= (current.revision ?? 0)
}

export const acceptsOrders = acceptsSnapshot

export function createLiveServices(): AppServices {
  const defaults = createDefaultSettings()
  defaults.sheets = { sheetUrl: '', appsScriptUrl: '', tabName: '' }
  const state: Snapshot = {
    settings: defaults,
    links: {},
    items: [],
    agent: { statuses: [], conversations: [], messages: [] },
    sheets: { orders: [], statusOptions: [], syncedAt: null, state: { status: 'idle' } },
  }
  const navigationClient = crypto.randomUUID()
  let navigationSequence = 0
  let sendingKey: string | null = null
  let token = ''
  let online = false
  let onChange: ((patch: Partial<Snapshot>, event: Update) => void) | undefined
  const apply = (
    patch: Partial<Snapshot>,
    event: Update = { type: 'patch', id: 0, at: new Date().toISOString() },
  ) => {
    if (patch.agent && !acceptsSnapshot(state.agent, patch.agent, event.type === 'snapshot'))
      delete patch.agent
    if (patch.sheets && !acceptsOrders(state.sheets, patch.sheets, event.type === 'snapshot'))
      delete patch.sheets
    Object.assign(state, patch)
    onChange?.(patch, event)
  }
  async function request(path: string, body: unknown, signal?: AbortSignal) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Flower': path === '/session' ? 'bootstrap' : token },
      body: JSON.stringify(body),
      credentials: 'omit',
      redirect: 'error',
      signal: signal ?? AbortSignal.timeout(45000),
    })
    if (!response.ok) {
      const result = await response.json()
      throw new Error(result.error || 'Mất kết nối backend.')
    }
    return response
  }
  async function post<T>(path: string, body: unknown = {}): Promise<T> {
    if (!online) throw new Error('Đang kết nối lại backend. Vui lòng chờ.')
    const session = token
    const result = await (await request(path, body)).json()
    if (!online || session !== token) throw new Error('Phiên đã thay đổi. Kiểm tra lại kết quả.')
    return result
  }
  async function receive(event: Update, signal: AbortSignal) {
    const get = async <T>(url: string): Promise<T> => (await request(url, {})).json()
    let patch: Partial<Snapshot> = {}
    switch (event.type) {
      case 'snapshot':
      case 'settings.updated':
        patch = await get<Snapshot>('/snapshot')
        break
      case 'browser.status.changed':
      case 'conversation.updated':
        patch = { agent: await get<Inbox>('/inbox') }
        break
      case 'orders.synced':
        patch = { sheets: await get<Orders>('/orders') }
        break
      case 'notification.updated':
        patch = { items: await get<AppNotification[]>('/alerts') }
        break
      case 'message.send.started':
        if (event.payload?.key !== sendingKey) return
        break
      default:
        throw new Error('Sai phiên bản sự kiện.')
    }
    if (signal.aborted) return
    online = true
    apply(patch, event)
  }
  const subscribe: Live['subscribe'] = (change, lost) => {
    onChange = change
    let closed = false,
      retry = 500,
      timer: number,
      controller: AbortController
    const open = async () => {
      controller = new AbortController()
      const { signal } = controller
      let watchdog: number | undefined
      try {
        token = (await (await request('/session', {}, AbortSignal.timeout(6000))).json()).capability
        if (closed) return
        const reader = (await request('/events', {}, signal))
          .body!.pipeThrough(new TextDecoderStream())
          .getReader()
        let buffer = '',
          last = -1
        while (!closed) {
          watchdog = window.setTimeout(() => controller.abort(), 32000)
          const { value, done } = await reader.read()
          clearTimeout(watchdog)
          if (done) throw new Error()
          buffer += value
          const chunks = buffer.split('\n\n')
          buffer = chunks.pop()!
          for (const chunk of chunks) {
            const line = chunk.split('\n').find((s) => s.startsWith('data: '))
            if (!line) continue
            const event: Update = JSON.parse(line.slice(6))
            if (!Number.isSafeInteger(event.id) || event.id <= last) continue
            if (last >= 0 && event.id !== last + 1) event.type = 'snapshot'
            last = event.id
            await receive(event, signal)
            retry = 500
          }
        }
      } catch {
        controller.abort()
        if (!closed) {
          online = false
          lost()
          timer = window.setTimeout(open, retry)
          retry = Math.min(retry * 2, 15000)
        }
      } finally {
        clearTimeout(watchdog)
      }
    }
    void open()
    return () => {
      closed = true
      online = false
      onChange = undefined
      clearTimeout(timer)
      controller.abort()
    }
  }
  let connection: Promise<AgentSourceState[]> | undefined
  async function command(
    id: string,
    action: Command['action'],
    args: Partial<Pick<Command, 'text' | 'image' | 'order'>> = {},
  ) {
    const c = state.agent.conversations.find((row) => row.id === id)
    if (!c) throw new Error('Hội thoại không còn hiển thị.')
    if (c.readOnly) throw new Error('Instagram chỉ hiển thị bản xem trước. Hãy thao tác trực tiếp trong Chrome Agent.')
    const key = crypto.randomUUID()
    if (action === 'send') sendingKey = key
    try {
      const result = await post<{ conversation: Conversation; messages: Message[] }>('/command', {
        id,
        action,
        source: c.folder,
        name: c.displayName,
        key,
        ...args,
      })
      if (!result.conversation) throw new Error('Kiểm tra lại hội thoại trên Instagram.')
      return result
    } catch (err) {
      if (err instanceof TypeError || err instanceof DOMException)
        throw new Error('Chưa xác định kết quả. Kiểm tra Chrome trước khi thao tác lại.', { cause: err })
      throw err
    } finally {
      if (sendingKey === key) sendingKey = null
    }
  }
  const update = (order: Order, field: 'status' | 'packed', value: string | boolean) =>
    post<Order>('/order', { id: order.id, version: order.version, field, value })
  async function sync() {
    const sheets = await post<Orders>('/sync')
    apply({ sheets })
    const current = state.sheets
    if (!current.syncedAt || current.state.status !== 'connected')
      throw new Error(current.state.message ?? 'Chưa xác minh kết quả đồng bộ.')
    return { orders: current.orders, syncedAt: current.syncedAt }
  }
  const unsupported = async (): Promise<never> => {
    throw new Error('Không cho phép truy cập theo dòng.')
  }
  return {
    isMock: false,
    live: {
      place: (input) => post('/native', input),
      syncInbox: async (reset = false) => {
        const agent = reset ? await post<Inbox>('/inbox/reset', { confirm: true }) : await post<Inbox>('/inbox/sync')
        apply({ agent })
        return agent
      },
      refreshSelection: async () => {
        const agent = await post<Inbox>('/inbox')
        if ((agent.selectionVersion ?? 0) >= (state.agent.selectionVersion ?? 0)) apply({ agent })
      },
      focusTab: async (source) => {
        const intent = { client: navigationClient, sequence: ++navigationSequence }
        const { agent } = await post<{ agent: Inbox }>('/native/tab', { source, intent })
        if (intent.sequence !== navigationSequence) throw new Error('[IG_SUPERSEDED]')
        apply({ agent })
        if (state.agent.verifiedFolder !== source) throw new Error('Thẻ Instagram đã thay đổi. Hãy kiểm tra lại.')
      },
      openNative: (row, order) => post('/native/open', {
        key: crypto.randomUUID(), id: row.id, source: row.folder, version: row.previewVersion,
        intent: order ? undefined : { client: navigationClient, sequence: ++navigationSequence },
        order: order ? { id: order.id, version: order.version } : undefined,
      }),
      subscribe, mark: (ids) => post('/read', { ids }), clear: () => post('/clear', { confirm: true }),
    },
    speech: new WebSpeechService(),
    settings: {
      load: () => state.settings,
      loadManualLinks: () => state.links,
      save: async (settings) => {
        const saved = await post<AppSettings>('/settings', settings)
        state.settings = saved
        return saved
      },
      saveManualLinks: async (links) => {
        state.links = await post('/links', links)
      },
    },
    notifications: { load: async () => ({ items: state.items, firedKeys: [] }), save: unsupported },
    sheets: {
      readRows: unsupported,
      writeCell: unsupported,
      testConnection: (cfg) => post('/test-sheets', cfg),
      readStatusOptions: async () => state.sheets.statusOptions,
      getLastSyncAt: () => state.sheets.syncedAt,
    },
    orders: {
      listOrders: async () => state.sheets.orders,
      sync,
      getStatusOptions: async () => state.sheets.statusOptions,
      setPacked: (id, value, order) =>
        update(order ?? state.sheets.orders.find((o) => o.id === id)!, 'packed', value),
      updateStatus: (id, value, order) =>
        update(order ?? state.sheets.orders.find((o) => o.id === id)!, 'status', value),
    },
    browserAgent: {
      getStatuses: async () => state.agent.statuses,
      subscribe: () => () => {},
      reconnect: async (source) => {
        connection ??= post<AgentSourceState[]>('/connect').finally(() => {
          connection = undefined
        })
        return (await connection).find((s) => s.source === source)!
      },
      openThread: async (conv) => {
        await command(conv.id, 'focus')
      },
      openExternal: async (url) => {
        if (url !== state.settings.sheets.appsScriptUrl || !isAppsScriptUrl(url))
          throw new Error('Hãy lưu URL Apps Script hợp lệ trước.')
        window.open(url, '_blank', 'noopener,noreferrer')
        window.addEventListener('focus', () => void sync().catch(() => {}), { once: true })
      },
    },
    inbox: {
      listConversations: async () => state.agent.conversations,
      getMessages: async (id) => {
        if (state.agent.conversations.find((c) => c.id === id)?.readOnly) return []
        return (await command(id, 'open')).messages
      },
      markAsRead: async (id) => (await command(id, 'open')).conversation,
      markAsUnread: async (id) => (await command(id, 'unread')).conversation,
      acceptRequest: async (id) => (await command(id, 'accept')).conversation,
      moveToGeneral: async (id, order) =>
        (
          await (order
            ? command(id, 'deposit', { order: { id: order.id, version: order.version ?? '' } })
            : command(id, 'general'))
        ).conversation,
      moveToPrimary: async (id) => (await command(id, 'primary')).conversation,
      sendMessage: async (id, input) => {
        const result = await command(id, 'send', { text: input.text, image: input.image?.url })
        const sent = result.messages.at(-1)
        if (!sent || sent.status !== 'sent' || sent.direction !== 'outgoing')
          throw new Error('Chưa xác định kết quả. Kiểm tra Instagram.')
        return sent
      },
      subscribe: () => () => {},
    },
  }
}
