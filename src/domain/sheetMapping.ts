/**
 * Google Sheets <-> Order adapter.
 * The sheet layout must NOT be changed; this adapter only reads it and describes
 * which cells the app is allowed to write (B "Gói" and D "Tình trạng").
 */
import type { Order, SheetCellValue, SheetColumn, SheetRow } from '@/types'
import { parseSheetDate, parseSheetTime } from '@/utils/date'
import { parseMoney } from '@/utils/format'

export const SHEET_LAYOUT = {
  /** Row containing the column headers. */
  headerRow: 2,
  /** First data row. */
  firstDataRow: 3,
  firstColumn: 'A' as SheetColumn,
  lastColumn: 'W' as SheetColumn,
}

export const COLUMN_MAP = {
  groupDate: 'A',
  packed: 'B',
  index: 'C',
  status: 'D',
  day: 'E',
  code: 'F',
  social: 'G',
  customerName: 'H',
  description: 'I',
  receiveDate: 'J',
  receiveTime: 'K',
  info: 'L',
  price: 'M',
  surcharge: 'N',
  shippingMethod: 'O',
  shippingFee: 'P',
  deposit: 'Q',
  remaining: 'R',
  note: 'S',
  noteContent: 'T',
  remark: 'U',
  accessoryCost: 'V',
  flowerCost: 'W',
} as const satisfies Record<
  Exclude<keyof Order, 'id' | 'rowNumber' | 'version' | 'allowedStatuses' | 'canPack' | 'remainingText' | 'priceText' | 'depositText' | 'shippingFeeText'>,
  SheetColumn
>

/** Expected header texts on row 2 (used by Backend to validate the sheet before syncing). */
export const EXPECTED_HEADERS: Record<SheetColumn, string> = {
  A: 'Ngày',
  B: 'Gói',
  C: 'STT',
  D: 'Tình trạng',
  E: 'Day',
  F: 'Mã đơn',
  G: 'MXH',
  H: 'Tên khách',
  I: 'Mô tả',
  J: 'Ngày nhận',
  K: 'Giờ nhận',
  L: 'Thông tin',
  M: 'Giá',
  N: 'Phụ phí',
  O: 'Ship',
  P: 'Tiền ship',
  Q: 'Cọc',
  R: 'Còn lại',
  S: 'Note',
  T: 'Nội dung Note',
  U: 'Ghi chú',
  V: 'Vốn phụ kiện',
  W: 'Vốn hoa',
}

/** Cells the app may write. Everything else (formulas, formats, merged cells) is read-only. */
export const WRITABLE_FIELDS = ['packed', 'status'] as const
export type WritableField = (typeof WRITABLE_FIELDS)[number]

const text = (v: SheetCellValue | undefined) => (v === null || v === undefined ? '' : String(v)).trim()

export function parseCheckbox(v: SheetCellValue | undefined): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  const s = text(v).toLowerCase()
  return s === 'true' || s === 'x' || s === '1' || s === '✓' || s === 'có'
}

function isEmptyRow(row: SheetRow): boolean {
  const c = row.cells
  return !text(c.H) && !text(c.I) && !text(c.D) && !text(c.F)
}

/**
 * Maps raw sheet rows (data rows only, header excluded) to orders.
 * - Column A is forward-filled because the date cell is merged across the day block.
 * - Empty rows are skipped.
 * - The original row order is preserved (the sheet is already sorted by receive time).
 */
export function mapSheetRows(rows: SheetRow[]): Order[] {
  let currentGroupDate = ''
  const orders: Order[] = []
  for (const row of [...rows].sort((a, b) => a.rowNumber - b.rowNumber)) {
    if (row.rowNumber < SHEET_LAYOUT.firstDataRow) continue
    const c = row.cells
    const rawGroup = parseSheetDate(c.A)
    if (rawGroup) currentGroupDate = rawGroup
    if (isEmptyRow(row)) continue
    const code = text(c.F)
    const receiveDate = parseSheetDate(c.J)
    orders.push({
      id: code ? `code:${code}` : `row:${row.rowNumber}`,
      rowNumber: row.rowNumber,
      groupDate: currentGroupDate || receiveDate,
      packed: parseCheckbox(c.B),
      index: text(c.C),
      status: text(c.D),
      day: text(c.E),
      code,
      social: text(c.G),
      customerName: text(c.H),
      description: text(c.I),
      receiveDate: receiveDate || currentGroupDate,
      receiveTime: parseSheetTime(c.K),
      info: c.L === null || c.L === undefined ? '' : String(c.L),
      price: parseMoney(c.M),
      surcharge: parseMoney(c.N),
      shippingMethod: text(c.O),
      shippingFee: parseMoney(c.P),
      deposit: parseMoney(c.Q),
      remaining: parseMoney(c.R),
      note: text(c.S) || 'No',
      noteContent: c.T === null || c.T === undefined ? '' : String(c.T),
      remark: text(c.U),
      accessoryCost: parseMoney(c.V),
      flowerCost: parseMoney(c.W),
    })
  }
  return orders
}

/** A1 notation for a writable cell, e.g. `'Đơn hàng'!B15`. */
export function cellAddress(tabName: string, field: WritableField, rowNumber: number): string {
  const safeTab = `'${tabName.replace(/'/g, "''")}'`
  return `${safeTab}!${COLUMN_MAP[field]}${rowNumber}`
}

// Verified short labels on the shop template. Match by position, especially A and J.
const SHORT_HEADERS: Partial<Record<SheetColumn, string>> = {
  H: 'Tên',
  J: 'Ngày',
  K: 'Giờ',
  T: 'Nội dung',
  V: 'Vốn (Phụ kiện)',
  W: 'Vốn (Hoa)',
}

export function validateHeaders(headerRow: Partial<Record<SheetColumn, SheetCellValue>>): SheetColumn[] {
  const norm = (s: string) => s.normalize('NFC').trim().toLowerCase()
  return (Object.keys(EXPECTED_HEADERS) as SheetColumn[]).filter((col) => {
    const actual = norm(text(headerRow[col]))
    const short = SHORT_HEADERS[col]
    return actual !== norm(EXPECTED_HEADERS[col]) && (!short || actual !== norm(short))
  })
}
