/**
 * Order domain types. Source of truth: Google Sheets (one row = one order).
 * See docs/DATA_MAPPING.md for the column mapping.
 */

/** Raw cell values of a sheet row, keyed by column letter A..W. */
export type SheetColumn =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L'
  | 'M' | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W'

export type SheetCellValue = string | number | boolean | null

export interface SheetRow {
  /** 1-based row number on the sheet (header = row 2, data starts at row 3). */
  rowNumber: number
  cells: Partial<Record<SheetColumn, SheetCellValue>>
}

/** Order status is a free string: the real list comes from the Sheets dropdown. */
export type OrderStatus = string

export interface Order {
  version?: string
  allowedStatuses?: string[]
  canPack?: boolean
  priceText?: string
  depositText?: string
  shippingFeeText?: string
  remainingText?: string
  /** Internal identifier. Uses Mã đơn (column F) when present, otherwise `row-<n>`. Never shown in the table. */
  id: string
  rowNumber: number
  /** A - group date (ISO yyyy-mm-dd). Forward-filled from merged cells. */
  groupDate: string
  /** B - Gói (packed checkbox). */
  packed: boolean
  /** C - STT (kept internally, not displayed). */
  index: string
  /** D - Tình trạng. */
  status: OrderStatus
  /** E - Day. */
  day: string
  /** F - Mã đơn (internal only). */
  code: string
  /** G - MXH (internal only). */
  social: string
  /** H - Tên khách (Instagram display name, used for matching). */
  customerName: string
  /** I - Mô tả mẫu hoa. */
  description: string
  /** J - Ngày nhận (ISO yyyy-mm-dd). */
  receiveDate: string
  /** K - Giờ nhận (HH:mm as written on sheet). */
  receiveTime: string
  /** L - Thông tin (recipient name / phone / address, raw multi-line text). */
  info: string
  /** M - Giá. */
  price: number | null
  /** N - Phụ phí (internal only). */
  surcharge: number | null
  /** O - Ship (delivery method). */
  shippingMethod: string
  /** P - Tiền ship. */
  shippingFee: number | null
  /** Q - Cọc. */
  deposit: number | null
  /** R - Còn lại (provided by the sheet, never recomputed by the frontend). */
  remaining: number | null
  /** S - Note ("No" or a note type). */
  note: string
  /** T - Nội dung Note. */
  noteContent: string
  /** U - Ghi chú (internal only). */
  remark: string
  /** V - Vốn phụ kiện (internal only). */
  accessoryCost: number | null
  /** W - Vốn hoa (internal only). */
  flowerCost: number | null
}

export type OrderFilter = 'all' | 'unpacked' | 'undelivered' | 'delivered'

export interface RecipientInfo {
  name: string
  phone: string
  address: string
  /** Original lines, preserved without modification. */
  lines: string[]
}

export type StatusTone = 'slate' | 'amber' | 'sky' | 'blue' | 'emerald' | 'rose' | 'violet'
