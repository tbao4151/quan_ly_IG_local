import { randomUUID } from 'node:crypto'
import { hash } from './core'
import type { Visible } from './instagram'
import type { OpenRequest } from './navigation'
import type { InboxFolder } from '@/types'

// Correlate only within this backend lifetime. Never log raw URLs, IDs or text.
const salt = randomUUID()
const alias = (value?: string) => value ? hash([salt, value]).slice(0, 12) : null
export interface NavigationReport {
  source: InboxFolder
  requested: string | null
  sequence: number | null
  page: number
  windowId: number | null
  activePage: number | null
  expectedThread: string | null
  thread: string | null
  selectedRow: string | null
  rowEvidence?: string
  header: 'match' | 'missing' | 'mismatch'
  visible: boolean
  focused: boolean
  result: string
  ms: Record<string, number>
}

export class NavigationTrace {
  private started = performance.now()
  private ms: Record<string, number> = {}
  constructor(private input: OpenRequest) {}
  mark(step: string) {
    this.ms[step] ??= Math.round(performance.now() - this.started)
  }
  report(page: number, windowId: number | null, activePage: number | null, state: Visible | undefined, expected: string | undefined,
    headerMatch: boolean, result: string): NavigationReport {
    this.mark('total')
    return {
      source: this.input.source, sequence: this.input.intent?.sequence ?? null,
      requested: alias(this.input.id), page, windowId, activePage,
      expectedThread: alias(expected), thread: alias(state?.thread), selectedRow: alias(state?.selectedRow),
      rowEvidence: state?.rowEvidence,
      header: !state?.title ? 'missing' : headerMatch ? 'match' : 'mismatch',
      focused: !!state?.focused, visible: !!state?.visible,
      result, ms: this.ms,
    }
  }
}
export const navigationIssues = {
  IG_PAGE_CHANGED: 'Tab Instagram đang hiển thị đã thay đổi.',
  IG_OPEN_TIMEOUT: 'Instagram chưa chuyển đến hội thoại đã chọn.',
  IG_HEADER_MISSING: 'Đã mở hội thoại nhưng không tìm thấy tiêu đề Instagram.',
  IG_HEADER_MISMATCH: 'Tiêu đề hội thoại không khớp với dòng đã chọn.',
  IG_THREAD_MISMATCH: 'Mã hội thoại trên Instagram không khớp với yêu cầu.',
  IG_SELECTION_MISSING: 'Đã mở hội thoại nhưng chưa xác định được dòng tương ứng.',
  IG_SOURCE_CHANGED: 'Chưa xác minh được tài khoản hoặc nguồn hộp thư.',
}
export type NavigationIssue = keyof typeof navigationIssues
export function navigationIssue(state: Visible, active: boolean, expected: string | undefined,
  name: string | undefined, sourceVerified: boolean): NavigationIssue {
  if (!active || !state.visible) return 'IG_PAGE_CHANGED'
  if (!sourceVerified) return 'IG_SOURCE_CHANGED'
  if (!state.thread) return 'IG_OPEN_TIMEOUT'
  if (expected && expected !== state.thread) return 'IG_THREAD_MISMATCH'
  if (!state.title) return 'IG_HEADER_MISSING'
  if (name && state.title !== name) return 'IG_HEADER_MISMATCH'
  return 'IG_SELECTION_MISSING'
}
