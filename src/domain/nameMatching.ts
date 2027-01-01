/**
 * Name normalisation and matching between the Instagram display name and
 * Google Sheets column H ("Tên khách"). Recipient names (column L) are never used.
 */
import type { Order } from '@/types'
import { isActiveOrder, isDeliveredOrder } from './orderRules'

const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g

/**
 * Normalises a name for comparison:
 * - Unicode NFC (Vietnamese text may arrive as NFD from some keyboards / exports)
 * - removes zero-width characters
 * - collapses all whitespace (incl. NBSP) to single spaces and trims
 * - lower-cases with Vietnamese locale
 * Diacritics are preserved on purpose: "Lan" and "Lân" are different customers.
 */
export function normalizeName(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(/[\s\u00A0]+/g, ' ')
    .trim()
    .toLocaleLowerCase('vi-VN')
}

export function namesMatch(a: string, b: string): boolean {
  const na = normalizeName(a)
  return na !== '' && na === normalizeName(b)
}

export type OrderMatchStatus = 'matched' | 'ambiguous' | 'none'

export interface OrderMatch {
  status: OrderMatchStatus
  /** The order linked to the conversation (auto-matched or manually chosen). */
  order?: Order
  /** Every order whose column H matches the display name, in sheet order. */
  candidates: Order[]
  /** True when the user picked the order manually. */
  manual: boolean
}

/**
 * Finds the order for a conversation.
 * 1. A manual selection (stored locally) wins if the order still exists and still matches the name.
 * 2. Exactly one active order -> matched.
 * 3. More than one active order -> ambiguous (user must choose; never pick randomly).
 * 4. No active order: exactly one delivered order -> matched; several -> ambiguous.
 * 5. Otherwise (only cancelled / other): exactly one -> matched; several -> ambiguous; none -> none.
 */
export function matchOrdersForName(displayName: string, orders: Order[], manualOrderId?: string): OrderMatch {
  const target = normalizeName(displayName)
  const candidates = target ? orders.filter((o) => normalizeName(o.customerName) === target) : []

  if (manualOrderId) {
    const manual = candidates.find((o) => o.id === manualOrderId)
    if (manual && (isActiveOrder(manual) || !candidates.some(isActiveOrder))) return { status: 'matched', order: manual, candidates, manual: true }
  }

  if (candidates.length === 0) return { status: 'none', candidates, manual: false }

  const active = candidates.filter(isActiveOrder)
  if (active.length === 1) return { status: 'matched', order: active[0], candidates, manual: false }
  if (active.length > 1) return { status: 'ambiguous', candidates, manual: false }

  const delivered = candidates.filter(isDeliveredOrder)
  if (delivered.length === 1) return { status: 'matched', order: delivered[0], candidates, manual: false }
  if (delivered.length > 1) return { status: 'ambiguous', candidates, manual: false }

  if (candidates.length === 1) return { status: 'matched', order: candidates[0], candidates, manual: false }
  return { status: 'ambiguous', candidates, manual: false }
}
