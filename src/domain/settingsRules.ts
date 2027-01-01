import type { AppSettings, NotificationType, NotificationTypeSettings } from '@/types'

export const DEFAULT_UNANSWERED_MINUTES = 5
export const DEFAULT_DELIVERY_REMINDERS = [30, 15, 5]

export const DEFAULT_SHEETS_CONFIG = {
  sheetUrl:
    'https://docs.google.com/spreadsheets/d/1QPXlZgk5rWOo4wEYvsHY9-gbzQc2CmrUqL6hWkHY3yQ/edit?usp=sharing',
  tabName: 'T12_26',
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbzMq-G9KeQHg4tDDFuZybgBpE7ykmfIaNgFNAPgwrLjEJrtADR-on2vSnbAKpAipJu_/exec',
} as const

const allTypes = (value: NotificationTypeSettings): Record<NotificationType, NotificationTypeSettings> => ({
  ordered_message: { ...value },
  consulting_message: { ...value },
  unanswered: { ...value },
  delivery_reminder: { ...value },
  aftercare_message: { ...value },
})

export function createDefaultSettings(): AppSettings {
  return {
    version: 1,
    sheets: {
      sheetUrl: DEFAULT_SHEETS_CONFIG.sheetUrl,
      tabName: DEFAULT_SHEETS_CONFIG.tabName,
      appsScriptUrl: DEFAULT_SHEETS_CONFIG.appsScriptUrl,
    },
    speech: { enabled: true, voiceURI: '', volume: 0.9, rate: 1, readMessageContent: false },
    notificationTypes: allTypes({ notify: true, speak: true }),
    reminders: {
      unansweredMinutes: DEFAULT_UNANSWERED_MINUTES,
      deliveryReminderMinutes: [...DEFAULT_DELIVERY_REMINDERS],
    },
    theme: 'system',
  }
}

/** Merges persisted (possibly partial / older) settings with defaults. */
export function normalizeSettings(input: unknown): AppSettings {
  const d = createDefaultSettings()
  if (!input || typeof input !== 'object') return d
  const s = input as Partial<AppSettings>
  const reminders = { ...d.reminders, ...(s.reminders ?? {}) }
  const unanswered = Number(reminders.unansweredMinutes)
  return {
    version: 1,
    sheets: { ...d.sheets, ...(s.sheets ?? {}) },
    speech: { ...d.speech, ...(s.speech ?? {}) },
    notificationTypes: Object.fromEntries(
      (Object.keys(d.notificationTypes) as NotificationType[]).map((t) => [
        t,
        { ...d.notificationTypes[t], ...(s.notificationTypes?.[t] ?? {}) },
      ]),
    ) as AppSettings['notificationTypes'],
    reminders: {
      unansweredMinutes: Number.isFinite(unanswered) && unanswered > 0 ? unanswered : DEFAULT_UNANSWERED_MINUTES,
      deliveryReminderMinutes: Array.isArray(reminders.deliveryReminderMinutes)
        ? sanitizeMilestones(reminders.deliveryReminderMinutes)
        : [...DEFAULT_DELIVERY_REMINDERS],
    },
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'system' ? s.theme : d.theme,
  }
}

export function sanitizeMilestones(values: unknown[]): number[] {
  return [...new Set(values.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 24 * 60))].sort((a, b) => b - a)
}

export interface SettingsValidation {
  sheetUrl?: string
  appsScriptUrl?: string
  tabName?: string
  unansweredMinutes?: string
  deliveryReminderMinutes?: string
}

const isUrl = (v: string) => {
  try {
    const u = new URL(v)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export function validateSettings(s: AppSettings): SettingsValidation {
  const errors: SettingsValidation = {}
  const sheetUrl = s.sheets.sheetUrl.trim()
  if (sheetUrl && !isUrl(sheetUrl)) errors.sheetUrl = 'Đường dẫn không hợp lệ.'
  else if (sheetUrl && !/docs\.google\.com\/spreadsheets\//.test(sheetUrl))
    errors.sheetUrl = 'Đường dẫn cần có dạng https://docs.google.com/spreadsheets/...'
  const script = s.sheets.appsScriptUrl.trim()
  if (script && !isUrl(script)) errors.appsScriptUrl = 'Đường dẫn không hợp lệ.'
  if (sheetUrl && !s.sheets.tabName.trim()) errors.tabName = 'Nhập tên tab chứa dữ liệu đơn hàng.'
  if (!Number.isInteger(s.reminders.unansweredMinutes) || s.reminders.unansweredMinutes < 1 || s.reminders.unansweredMinutes > 240)
    errors.unansweredMinutes = 'Nhập số phút từ 1 đến 240.'
  if (s.reminders.deliveryReminderMinutes.length === 0)
    errors.deliveryReminderMinutes = 'Cần ít nhất một mốc nhắc.'
  return errors
}

export function isAppsScriptUrl(v: string): boolean {
  return /^https:\/\/script\.google\.com\//.test(v.trim())
}
