import type { NotificationType } from './notification'
import type { InboxFolder } from './inbox'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface SheetsSettings {
  sheetUrl: string
  tabName: string
  appsScriptUrl: string
}

export interface SpeechSettings {
  /** Master switch for voice notifications. */
  enabled: boolean
  voiceURI: string
  /** 0..1 */
  volume: number
  /** 0.5..2 */
  rate: number
  readMessageContent: boolean
}

export interface NotificationTypeSettings {
  /** Show in-app notification. */
  notify: boolean
  /** Read aloud (requires master speech switch). */
  speak: boolean
}

export interface ReminderSettings {
  /** Minutes after "seen" without reply before the conversation is flagged "Chưa phản hồi". */
  unansweredMinutes: number
  /** Minutes before the delivery time to remind, e.g. [30, 15, 5]. */
  deliveryReminderMinutes: number[]
}

export interface AppSettings {
  version: 1
  instagramAccount?: string
  sheets: SheetsSettings
  speech: SpeechSettings
  notificationTypes: Record<NotificationType, NotificationTypeSettings>
  reminders: ReminderSettings
  theme: ThemePreference
}

/** Browser Agent connection state for each Instagram source tab. */
export type AgentConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'login_required'
  | 'lost'
  | 'error'

export interface AgentSourceState {
  source: InboxFolder
  status: AgentConnectionStatus
  errorCode?: string
  message?: string
  updatedAt: string
}

export type SheetsConnectionStatus = 'not_configured' | 'idle' | 'checking' | 'mock' | 'connected' | 'error'

export interface SheetsConnectionState {
  status: SheetsConnectionStatus
  message?: string
  checkedAt?: string
}

export interface VoiceOption {
  voiceURI: string
  name: string
  lang: string
  isDefault: boolean
}
