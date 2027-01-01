import { toast } from 'sonner'
import { create } from 'zustand'
import type {
  AppSettings,
  NotificationType,
  SheetsConnectionState,
  SheetsSettings,
  ThemePreference,
  VoiceOption,
} from '@/types'
import { getServices } from '@/services/registry'
import { buildSpeechText, type SpeechTemplateInput } from '@/domain/notificationRules'

export function applyThemeToDom(theme: ThemePreference): void {
  if (typeof document === 'undefined') return
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', isDark)
}

export interface SettingsState {
  settings: AppSettings
  manualLinks: Record<string, string>
  sheetsConnection: SheetsConnectionState
  voices: VoiceOption[]
  speechSupported: boolean
  saving: boolean
  lastSpokenText: string | null
  reloadFromStorage: () => void
  saveSettings: (next: AppSettings) => Promise<AppSettings>
  setTheme: (theme: ThemePreference) => Promise<void>
  linkConversationOrder: (conversationId: string, orderId: string | null) => void
  testSheetsConnection: (config?: SheetsSettings) => Promise<SheetsConnectionState>
  loadVoices: () => Promise<void>
  speakNotification: (
    type: NotificationType,
    input: SpeechTemplateInput,
    options?: { force?: boolean; settingsOverride?: AppSettings },
  ) => Promise<string | null>
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialSettings = getServices().settings.load()
  const initialLinks = getServices().settings.loadManualLinks()
  applyThemeToDom(initialSettings.theme)

  return {
    settings: initialSettings,
    manualLinks: initialLinks,
    sheetsConnection: getServices().live
      ? { status: 'idle' }
      : {
          status: initialSettings.sheets.sheetUrl.trim() ? 'mock' : 'not_configured',
          message: initialSettings.sheets.sheetUrl.trim()
            ? 'Đang sử dụng dữ liệu mô phỏng (chưa kết nối Google Sheets thật).'
            : 'Chưa cấu hình đường dẫn Google Sheets. Đang hiển thị dữ liệu mẫu mô phỏng.',
        },
    voices: [],
    speechSupported: getServices().speech.isSupported(),
    saving: false,
    lastSpokenText: null,

    reloadFromStorage: () => {
      const settings = getServices().settings.load()
      const manualLinks = getServices().settings.loadManualLinks()
      applyThemeToDom(settings.theme)
      set({
        settings,
        manualLinks,
        speechSupported: getServices().speech.isSupported(),
        sheetsConnection: getServices().live
          ? get().sheetsConnection
          : {
              status: settings.sheets.sheetUrl.trim() ? 'mock' : 'not_configured',
              message: settings.sheets.sheetUrl.trim()
                ? 'Đang sử dụng dữ liệu mô phỏng (chưa kết nối Google Sheets thật).'
                : 'Chưa cấu hình đường dẫn Google Sheets. Đang hiển thị dữ liệu mẫu mô phỏng.',
            },
      })
    },

    saveSettings: async (next) => {
      set({ saving: true })
      try {
        const saved = await getServices().settings.save(next)
        applyThemeToDom(saved.theme)
        set((state) => ({
          settings: saved,
          saving: false,
          sheetsConnection:
            getServices().live || state.sheetsConnection.status === 'checking'
              ? state.sheetsConnection
              : {
                  status: saved.sheets.sheetUrl.trim() ? 'mock' : 'not_configured',
                  message: saved.sheets.sheetUrl.trim()
                    ? 'Đã lưu cấu hình. Đang sử dụng dữ liệu mô phỏng cho đến khi Backend được tích hợp.'
                    : 'Chưa cấu hình đường dẫn Google Sheets. Đang hiển thị dữ liệu mẫu mô phỏng.',
                  checkedAt: state.sheetsConnection.checkedAt,
                },
        }))
        return saved
      } catch (err) {
        set({ saving: false })
        throw err
      }
    },

    setTheme: async (theme) => {
      const current = get().settings
      await get().saveSettings({ ...current, theme })
    },

    linkConversationOrder: (conversationId, orderId) => {
      const next = { ...get().manualLinks }
      if (orderId) next[conversationId] = orderId
      else delete next[conversationId]
      const saved = getServices().settings.saveManualLinks(next)
      if (saved) {
        void saved
          .then(() => {
            set({ manualLinks: next })
            if (orderId) toast.success('Đã liên kết đơn hàng đã chọn với hội thoại.')
          })
          .catch(() => toast.error('Không lưu được liên kết. Hãy kiểm tra lại đơn.'))
        return
      }
      set({ manualLinks: next })
      if (orderId) toast.success('Đã liên kết đơn hàng đã chọn với hội thoại.')
    },

    testSheetsConnection: async (config) => {
      const target = config ?? get().settings.sheets
      set({ sheetsConnection: { status: 'checking', message: 'Đang kiểm tra cấu hình Google Sheets...' } })
      try {
        const result = await getServices().sheets.testConnection(target)
        set({ sheetsConnection: result })
        return result
      } catch (err) {
        const failed: SheetsConnectionState = {
          status: 'error',
          message: err instanceof Error ? err.message : 'Kiểm tra kết nối thất bại.',
        }
        set({ sheetsConnection: failed })
        return failed
      }
    },

    loadVoices: async () => {
      const speech = getServices().speech
      const supported = speech.isSupported()
      const voices = supported ? await speech.getVoices() : []
      set({ voices, speechSupported: supported })
    },

    speakNotification: async (type, input, options) => {
      const activeSettings = options?.settingsOverride ?? get().settings
      const typeCfg = activeSettings.notificationTypes[type]
      if (!options?.force && (!activeSettings.speech.enabled || !typeCfg?.speak)) {
        return null
      }
      const text = buildSpeechText(type, input, activeSettings.speech.readMessageContent)
      set({ lastSpokenText: text })
      const speech = getServices().speech
      if (speech.isSupported()) {
        if (options?.force) speech.cancel()
        void speech.speak(text, {
          voiceURI: activeSettings.speech.voiceURI,
          volume: activeSettings.speech.volume,
          rate: activeSettings.speech.rate,
        })
      }
      return text
    },
  }
})
