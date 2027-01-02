import { z } from 'zod'
import { folder, orderId, threadId, hash, ensure } from './core'
import type { Conversation } from '@/types'
import type { Visible } from './instagram'

export const openSchema = z.strictObject({
  id: z.union([threadId, z.string().regex(/^view:[0-9a-f-]{36}$/)]),
  key: z.uuid(), source: folder,
  intent: z.strictObject({ client: z.uuid(), sequence: z.int().positive() }).optional(),
  version: z.string().regex(/^[a-f0-9]{64}$/),
  order: z.strictObject({ id: orderId, version: z.string().length(64) }).optional(),
})
export type OpenRequest = z.infer<typeof openSchema>

// The client must still be viewing the preview used for the requested click.
export function previewVersion(row: Conversation) {
  return hash([row.id, row.folder, row.displayName, row.lastMessagePreview, row.lastMessageTimeLabel,
    row.lastMessageAt, row.unread])
}

export function uniqueTarget(state: Visible, account: string, request: OpenRequest) {
  ensure(account && state.recognized && !state.loading && !state.accountConflict &&
    state.account === account.toLowerCase() && state.folder === request.source, 'Chưa xác minh được nguồn Instagram.')
  const row = state.rows.find(r => r.id === request.id)
  ensure(row && previewVersion(row) === request.version, 'Danh sách đã thay đổi. Hãy chọn lại hội thoại.')
  ensure(!row.readOnly || (row.lastMessagePreview && row.lastMessageTimeLabel &&
    state.rows.filter(r => r.displayName === row.displayName).length === 1),
    'Không phân biệt được khách. Hãy chọn trực tiếp trong Instagram.')
  return row
}

export function activeRow(state: Visible) {
  if (!state.recognized || !state.thread || !state.title || state.rowEvidence === 'ambiguous') return
  if (state.selectedRow && /^\d+$/.test(state.selectedRow) && state.selectedRow !== state.thread) return
  const candidates = state.rows.filter(r => r.displayName === state.title &&
    (r.id === state.thread || (r.readOnly && r.id === state.selectedRow)))
  if (candidates.length === 1) return candidates[0]
}

// At most one running DOM operation. Waiting requests share its completion,
// and only the last one may enter CommandQueue. Never retry a click.
export class LatestNavigation {
  private ticket = 0
  private running?: Promise<void>
  get busy() { return !!this.running }

  async run<T>(work: (current: () => void) => Promise<T>) {
    const ticket = ++this.ticket
    const current = () => ensure(ticket === this.ticket, '[IG_SUPERSEDED] Đã chọn hội thoại khác.')
    if (this.running) await this.running
    current()
    const result = work(current)
    const done = result.then(() => {}, () => {})
    this.running = done
    try {
      return await result
    } finally {
      if (this.running === done) this.running = undefined
    }
  }
}
