const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** Formats a VND amount with Vietnamese thousand separators: 1.250.000 */
export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return numberFormatter.format(value)
}

/** Formats a VND amount with currency suffix: 1.250.000 ₫ */
export function formatVnd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${numberFormatter.format(value)} ₫`
}

/**
 * Parses a money cell from Google Sheets ("1.250.000", "1,250,000", "1250000 đ", 1250000).
 * Returns null for empty / non-numeric cells. Negative values are preserved.
 */
export function parseMoney(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'boolean') return null
  const s = String(value).trim()
  if (!s || s === '-' || s === '—') return null
  const negative = /^-|^\(.*\)$/.test(s)
  const amount = s.replace(/^\((.*)\)$/, '$1').replace(/^-/,'').replace(/\s*(?:₫|đ|vnd)$/i, '')
  if (!/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(amount)) return null
  const n = Number(amount.replace(/[., ]/g, ''))
  return Number.isSafeInteger(n) ? (negative ? -n : n) : null
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase()
}

const AVATAR_COLORS = [
  'bg-sky-600', 'bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600',
  'bg-violet-600', 'bg-teal-600', 'bg-fuchsia-700', 'bg-slate-600', 'bg-orange-600',
]

export function avatarColor(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}
