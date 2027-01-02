import { setTimeout as wait } from 'node:timers/promises'
import type { InboxFolder } from '@/types'
import type { Visible } from './instagram'

const messages = {
  IG_DRAFT: 'Hoàn tất bản nháp trong Instagram trước khi kết nối lại.',
  IG_ACCOUNT_MISSING: 'Nhập và lưu tên tài khoản Instagram của shop trong Cài đặt.',
  IG_ACCOUNT_SELECTOR: 'Không tìm thấy tên tài khoản trong tiêu đề hoặc liên kết hồ sơ.',
  IG_ACCOUNT_CONFLICT: 'Tiêu đề hộp thư và liên kết hồ sơ cho biết hai tài khoản khác nhau.',
  IG_ACCOUNT_MISMATCH: 'Tài khoản trong Chrome khác tài khoản shop đã lưu.',
  IG_LOADING: 'Hộp thư Instagram chưa tải xong. Chờ trang tải rồi kết nối lại.',
  IG_FOLDER_SELECTOR: 'Không xác định được thẻ hộp thư đang chọn.',
  IG_FOLDER_MISMATCH: 'Thẻ Instagram đang mở không đúng nguồn. Chọn lại Chính hoặc Chung trong CRM để kiểm tra.',
  IG_ROWS_SELECTOR: 'Không nhận diện đầy đủ danh sách hoặc trạng thái trống của hộp thư.',
  IG_BROWSER: 'Không khởi động được Chrome Agent. Kiểm tra cửa sổ và hồ sơ riêng.',
  IG_DOM: 'Không đọc được giao diện Instagram. Kiểm tra tab rồi kết nối lại.',
  IG_TAB_LOST: 'Tab đã đóng hoặc rời Instagram. Nhấn Kết nối lại.',
  IG_LOGIN_REQUIRED: 'Đăng nhập hoặc xác minh trực tiếp trong Chrome rồi nhấn Kết nối lại.',
}
export type InboxError = keyof typeof messages

export class InboxFailure extends Error {
  constructor(readonly code: InboxError) {
    super(messages[code])
  }
}

export function inboxError(e: unknown): InboxError {
  if (e instanceof InboxFailure) return e.code
  if (e instanceof Error && e.name === 'TimeoutError') return 'IG_LOADING'
  return 'IG_DOM'
}

export function validateInbox(state: Visible, account: string, folder: InboxFolder): InboxError | undefined {
  if (!account) return 'IG_ACCOUNT_MISSING'
  if (state.accountConflict) return 'IG_ACCOUNT_CONFLICT'
  if (state.account && state.account !== account.toLowerCase()) return 'IG_ACCOUNT_MISMATCH'
  if (state.loading) return 'IG_LOADING'
  if (!state.account) return 'IG_ACCOUNT_SELECTOR'
  if (!state.folder) return 'IG_FOLDER_SELECTOR'
  if (state.folder !== folder) return 'IG_FOLDER_MISMATCH'
  if (!state.recognized) return 'IG_ROWS_SELECTOR'
}

// Wait for the app to hydrate. A tab may be aria-selected before its old rows disappear.
export async function waitForInbox(
  read: () => Promise<Visible>,
  account: string,
  folder: InboxFolder,
  select: () => Promise<void>,
  timeout = 8500,
) {
  const deadline = Date.now() + timeout
  let issue: InboxError | undefined
  let previous: string | undefined
  let selected = false
  let oldRows: string | undefined
  do {
    const state = await read()
    issue = validateInbox(state, account, folder)
    if (issue === 'IG_ACCOUNT_MISSING' || issue === 'IG_ACCOUNT_CONFLICT' || issue === 'IG_ACCOUNT_MISMATCH')
      throw new InboxFailure(issue)
    const signature = JSON.stringify(state.rows.map((r) => [r.id, r.displayName, r.lastMessagePreview]))
    if (issue === 'IG_FOLDER_MISMATCH' && state.recognized && !selected && folder !== 'requests' && state.folder !== 'requests') {
      oldRows = state.rows.length ? signature : undefined
      selected = true
      await select()
    }
    if (!issue && signature !== oldRows && previous === signature) return state
    previous = !issue ? signature : undefined
    await wait(250)
  } while (Date.now() < deadline)
  throw new InboxFailure(issue ?? 'IG_LOADING')
}
