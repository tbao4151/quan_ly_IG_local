/** Date helpers. All ISO dates are local calendar dates (yyyy-mm-dd). */

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const WEEKDAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function isValidISODate(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && toISODate(parseISODate(iso)) === iso
}

/** 01/01/2027 */
export function formatDateVi(iso: string): string {
  if (!iso) return ''
  const d = parseISODate(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** 01/01 */
export function formatDayMonth(iso: string): string {
  const d = parseISODate(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

export function weekdayVi(iso: string): string {
  return WEEKDAYS[parseISODate(iso).getDay()]
}

export function weekdayShortVi(iso: string): string {
  return WEEKDAYS_SHORT[parseISODate(iso).getDay()]
}

export const WEEKDAY_HEADERS_MON_FIRST = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/**
 * Parses a date cell from Google Sheets. Supports dd/MM/yyyy, d/M/yyyy, ISO and
 * Google Sheets serial numbers (days since 1899-12-30).
 */
export function parseSheetDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' && Number.isFinite(value)) {
    const base = new Date(1899, 11, 30)
    base.setDate(base.getDate() + Math.floor(value))
    return toISODate(base)
  }
  const s = String(value).trim()
  const vn = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (vn) {
    const day = Number(vn[1])
    const month = Number(vn[2])
    let year = Number(vn[3])
    if (year < 100) year += 2000
    const result = `${year}-${pad(month)}-${pad(day)}`
    return isValidISODate(result) ? result : ''
  }
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (iso) {
    const result = `${iso[1]}-${pad(Number(iso[2]))}-${pad(Number(iso[3]))}`
    return isValidISODate(result) ? result : ''
  }
  return ''
}

/** Normalises a time cell ("9:00", "09h30", "9h", 0.375) to HH:mm. Returns the raw text if unknown. */
export function parseSheetTime(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' && Number.isFinite(value)) {
    const total = Math.round((value % 1) * 24 * 60)
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
  }
  const s = String(value).trim()
  const m = s.match(/^(\d{1,2})\s*(?:[:hH]\s*(\d{1,2})?)?$/)
  if (m) return `${pad(Number(m[1]))}:${pad(Number(m[2] ?? 0))}`
  return s
}

/** Combines an ISO date and an HH:mm time into a Date, or null if time is not parseable. */
export function combineDateTime(iso: string, time: string): Date | null {
  const m = time.match(/^(\d{1,2}):(\d{2})/)
  if (!isValidISODate(iso) || !m || Number(m[1]) > 23 || Number(m[2]) > 59 || m[0] !== time) return null
  const d = parseISODate(iso)
  d.setHours(Number(m[1]), Number(m[2]), 0, 0)
  return d
}

export function formatClock(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function isSameDay(a: Date, b: Date): boolean {
  return toISODate(a) === toISODate(b)
}

/** Short timestamp for lists: HH:mm today, "Hôm qua", weekday within 6 days, else dd/MM. */
export function formatListTime(value: string, now: Date): string {
  const d = new Date(value)
  if (isSameDay(d, now)) return formatClock(d)
  const diffDays = Math.round((parseISODate(toISODate(now)).getTime() - parseISODate(toISODate(d)).getTime()) / 86_400_000)
  if (diffDays === 1) return 'Hôm qua'
  if (diffDays > 1 && diffDays < 7) return weekdayShortVi(toISODate(d))
  return formatDayMonth(toISODate(d))
}

/** Label for message day separators. */
export function formatDaySeparator(value: string, now: Date): string {
  const iso = toISODate(new Date(value))
  const todayIso = toISODate(now)
  if (iso === todayIso) return 'Hôm nay'
  if (iso === addDays(todayIso, -1)) return 'Hôm qua'
  return `${weekdayVi(iso)}, ${formatDateVi(iso)}`
}

export function minutesBetween(from: Date | string, to: Date | string): number {
  const a = typeof from === 'string' ? new Date(from).getTime() : from.getTime()
  const b = typeof to === 'string' ? new Date(to).getTime() : to.getTime()
  return Math.floor((b - a) / 60_000)
}

/** "12 phút", "1 giờ 5 phút", "2 ngày" */
export function formatDuration(minutes: number): string {
  if (minutes < 1) return 'dưới 1 phút'
  if (minutes < 60) return `${minutes} phút`
  if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h} giờ ${m} phút` : `${h} giờ`
  }
  return `${Math.floor(minutes / (60 * 24))} ngày`
}

/** Compact duration for badges: "12p", "1g05", "2 ngày" */
export function formatDurationShort(minutes: number): string {
  if (minutes < 60) return `${Math.max(minutes, 0)} phút`
  if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h} giờ ${m}p` : `${h} giờ`
  }
  return `${Math.floor(minutes / (60 * 24))} ngày`
}

export function formatRelative(value: string, now: Date): string {
  const minutes = minutesBetween(value, now)
  if (minutes < 1) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 60 * 24 && isSameDay(new Date(value), now)) return `${Math.floor(minutes / 60)} giờ trước`
  return `${formatClock(value)} ${formatDayMonth(toISODate(new Date(value)))}`
}

export function formatDateTime(value: string): string {
  const d = new Date(value)
  return `${formatClock(d)} ${formatDateVi(toISODate(d))}`
}
