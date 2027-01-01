import type { AppNotification, AppSettings, VoiceOption } from '@/types'
import type { NotificationService, SettingsService, SpeakOptions, SpeechService } from '../interfaces'
import { normalizeSettings } from '@/domain/settingsRules'

export const STORAGE_KEYS = {
  settings: 'flower-crm.settings.v1',
  manualLinks: 'flower-crm.manual-links.v1',
  notifications: 'flower-crm.notifications.v1',
  layout: 'flower-crm.layout.v1',
} as const

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or unavailable - ignore, settings stay in memory
  }
}

/** Settings stored locally in the browser profile (localStorage). */
export class LocalSettingsService implements SettingsService {
  load(): AppSettings {
    return normalizeSettings(readJson(STORAGE_KEYS.settings))
  }

  async save(settings: AppSettings): Promise<AppSettings> {
    const normalized = normalizeSettings(settings)
    writeJson(STORAGE_KEYS.settings, normalized)
    return normalized
  }

  loadManualLinks(): Record<string, string> {
    return readJson<Record<string, string>>(STORAGE_KEYS.manualLinks) ?? {}
  }

  saveManualLinks(links: Record<string, string>): void {
    writeJson(STORAGE_KEYS.manualLinks, links)
  }
}

const MAX_NOTIFICATIONS = 300
const MAX_KEYS = 1000

export class LocalNotificationService implements NotificationService {
  async load(): Promise<{ items: AppNotification[]; firedKeys: string[] }> {
    const data = readJson<{ items: AppNotification[]; firedKeys: string[] }>(STORAGE_KEYS.notifications)
    return { items: data?.items ?? [], firedKeys: data?.firedKeys ?? [] }
  }

  async save(state: { items: AppNotification[]; firedKeys: string[] }): Promise<void> {
    writeJson(STORAGE_KEYS.notifications, {
      items: state.items.slice(0, MAX_NOTIFICATIONS),
      firedKeys: state.firedKeys.slice(-MAX_KEYS),
    })
  }
}

/**
 * Speech via the browser Web Speech API (works in Chrome on Windows with installed
 * Vietnamese voices, e.g. "Microsoft An"). Falls back to a silent no-op when unsupported.
 */
export class WebSpeechService implements SpeechService {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  }

  async getVoices(): Promise<VoiceOption[]> {
    if (!this.isSupported()) return []
    const synth = window.speechSynthesis
    let voices = synth.getVoices()
    if (voices.length === 0) {
      voices = await new Promise<SpeechSynthesisVoice[]>((resolve) => {
        const done = () => {
          clearTimeout(timer)
          synth.removeEventListener('voiceschanged',done)
          resolve(synth.getVoices())
        }
        const timer=setTimeout(done,1500)
        synth.addEventListener('voiceschanged', done, { once: true })
      })
    }
    return voices.filter(v=>v.localService && isVi(v.lang))
      .map((v) => ({ voiceURI: v.voiceURI, name: v.name, lang: v.lang, isDefault: v.default }))
      .sort((a, b) => Number(isVi(b.lang)) - Number(isVi(a.lang)) || a.name.localeCompare(b.name))
  }

  async speak(text: string, options: SpeakOptions = {}): Promise<void> {
    if (!this.isSupported() || !text.trim()) return
    const synth = window.speechSynthesis
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'vi-VN'
    const voices = synth.getVoices().filter(v=>v.localService && isVi(v.lang))
    const voice =
      voices.find((v) => v.voiceURI === options.voiceURI) ?? voices.find((v) => isVi(v.lang))
    if (!voice) return
    utter.voice = voice
    utter.volume = clamp(options.volume ?? 1, 0, 1)
    utter.rate = clamp(options.rate ?? 1, 0.5, 2)
    await new Promise<void>((resolve) => {
      const timer=setTimeout(()=>{synth.cancel();resolve()},30000)
      utter.onend = utter.onerror = () => {clearTimeout(timer);resolve()}
      synth.speak(utter)
    })
  }

  cancel(): void {
    if (this.isSupported()) window.speechSynthesis.cancel()
  }
}

const isVi = (lang: string) => lang.toLowerCase().startsWith('vi')
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
