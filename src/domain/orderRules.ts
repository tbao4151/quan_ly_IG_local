import { parseMoney } from '@/utils/format'
import type { Order, OrderFilter, RecipientInfo, StatusTone } from '@/types'

const fold = (s: string) => s.normalize('NFC').trim().toLocaleLowerCase('vi-VN').replace(/\s+/g, ' ')

/**
 * Status values that mean "delivered". The real list comes from the Sheets dropdown;
 * Backend must confirm these values with the actual sheet (see docs/BUSINESS_RULES.md).
 */
export const DELIVERED_STATUSES = ['Đã giao']
export const CANCELLED_STATUSES = ['Đã hủy', 'Đã huỷ', 'Hủy', 'Huỷ']

const deliveredSet = new Set(DELIVERED_STATUSES.map(fold))
const cancelledSet = new Set(CANCELLED_STATUSES.map(fold))

export function isDeliveredStatus(status: string): boolean {
  return deliveredSet.has(fold(status))
}

export function isCancelledStatus(status: string): boolean {
  return cancelledSet.has(fold(status))
}

export const isDeliveredOrder = (o: Order) => isDeliveredStatus(o.status)
export const isCancelledOrder = (o: Order) => isCancelledStatus(o.status)
/** Active = still being processed (not delivered, not cancelled). */
export const isActiveOrder = (o: Order) => !isDeliveredOrder(o) && !isCancelledOrder(o)

/** Column S: "No" (or empty) means there is no note content to show. */
export function hasNote(order: Pick<Order, 'note'>): boolean {
  const n = fold(order.note ?? '')
  return n !== '' && n !== 'no'
}

export function statusTone(status: string): StatusTone {
  const s = fold(status)
  if (!s) return 'slate'
  if (isCancelledStatus(status) || s.includes('hủy') || s.includes('huỷ')) return 'rose'
  if (isDeliveredStatus(status)) return 'emerald'
  if (s.includes('đang giao')) return 'blue'
  if (s.includes('đã làm') || s.includes('xong')) return 'sky'
  if (s.includes('đang làm')) return 'amber'
  if (s.includes('chưa')) return 'slate'
  return 'violet'
}

export function orderMatchesFilter(order: Order, filter: OrderFilter): boolean {
  switch (filter) {
    case 'unpacked':
      return !order.packed && !isCancelledOrder(order)
    case 'undelivered':
      return isActiveOrder(order)
    case 'delivered':
      return isDeliveredOrder(order)
    default:
      return true
  }
}

export function orderMatchesSearch(order: Order, query: string): boolean {
  const q = fold(query)
  if (!q) return true
  return [order.customerName, order.description, order.info, order.shippingMethod, order.status, order.receiveTime]
    .some((v) => fold(v ?? '').includes(q))
}

/** Orders displayed for a given day, preserving the original sheet order. */
export function ordersForDate(orders: Order[], isoDate: string): Order[] {
  return orders.filter((o) => (o.groupDate || o.receiveDate) === isoDate).sort((a, b) => a.rowNumber - b.rowNumber)
}

/** Sum of the "Còn lại" values as given by the sheet (the frontend never recomputes per-order remaining). */
export function sumRemaining(orders: Order[]): number {
  return orders.reduce((acc, o) => (isCancelledOrder(o) ? acc : acc + (parseMoney(o.remainingText) ?? o.remaining ?? 0)), 0)
}

export function countByFilter(orders: Order[]): Record<OrderFilter, number> {
  return {
    all: orders.length,
    unpacked: orders.filter((o) => orderMatchesFilter(o, 'unpacked')).length,
    undelivered: orders.filter((o) => orderMatchesFilter(o, 'undelivered')).length,
    delivered: orders.filter((o) => orderMatchesFilter(o, 'delivered')).length,
  }
}

const PHONE_RE = /(?:\+?84|0)(?:[\s.-]?\d){8,10}/

/**
 * Splits column L ("Thông tin") into recipient name / phone / address for display in the
 * inbox panel. Original lines are always kept so no data is lost.
 */
export function parseRecipientInfo(info: string): RecipientInfo {
  const lines = (info ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  let name = ''
  let phone = ''
  const rest: string[] = []
  for (const raw of lines) {
    const address = /^(?:địa chỉ(?: giao hàng)?|đc|address)\s*[:：-]\s*/iu
    if (address.test(raw)) {
      const value = raw.replace(address, '')
      if (value) rest.push(value)
      continue
    }
    const line = raw.replace(/^(?:tên(?: người nhận)?|người nhận|name)\s*[:：-]\s*/iu, '')
      .replace(/(?:^|\s)(?:s[đd]t|điện thoại|số điện thoại|phone|tel)\s*[:：-]?\s*/iu, ' ').trim()
    if (!line) continue
    const m = line.match(PHONE_RE)
    if (!phone && m) {
      phone = m[0].trim()
      const remainder = line.replace(m[0], '').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '')
      if (remainder) {
        if (!name) name = remainder
        else rest.push(remainder)
      }
      continue
    }
    if (!name) name = line
    else rest.push(line)
  }
  return { name, phone, address: rest.join(', '), lines }
}

/** Exact 12 columns displayed in the Orders table (Section 7.2), in strict order. */
export const ORDER_TABLE_COLUMNS = [
  'Gói',
  'Tình trạng',
  'Tên',
  'Mô tả',
  'Giờ',
  'Thông tin',
  'Ship',
  'Giá',
  'Tiền ship',
  'Cọc',
  'Còn lại',
  'Note',
] as const

export function isPickupMethod(method: string): boolean {
  const s = fold(method)
  return s.includes('tự') || s.includes('lấy') || s.includes('pickup')
}
