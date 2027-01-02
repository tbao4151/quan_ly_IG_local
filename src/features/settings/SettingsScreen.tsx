import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  ExternalLink,
  Link2,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Volume2,
  X,
} from 'lucide-react'
import { InstagramData } from './InstagramData'
import { toast } from 'sonner'
import type {
  AgentConnectionStatus,
  AppSettings,
  InboxFolder,
  NotificationType,
  SheetsConnectionStatus,
  ThemePreference,
} from '@/types'
import {
  DEFAULT_DELIVERY_REMINDERS,
  DEFAULT_SHEETS_CONFIG,
  sanitizeMilestones,
  validateSettings,
} from '@/domain/settingsRules'
import { NOTIFICATION_TYPE_LABELS, NOTIFICATION_TYPES } from '@/domain/notificationRules'
import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
} from '@/components/ui'
import {
  applyThemeToDom,
  useAgentStore,
  useOrdersStore,
  useSettingsStore,
} from '@/stores'
import { getServices } from '@/services/registry'
import { formatDateTime } from '@/utils/date'
import { isAppsScriptUrl } from '@/domain/settingsRules'
import { cn } from '@/utils/cn'

const AGENT_SOURCE_LABELS: Record<InboxFolder, { title: string; subtitle: string }> = {
  primary: {
    title: 'Instagram Chính',
    subtitle: 'Tab giám sát tin nhắn tư vấn, khách mới và báo giá',
  },
  general: {
    title: 'Instagram Chung',
    subtitle: 'Tab giám sát khách đã đặt hàng và đã xác nhận cọc',
  },
  requests: {
    title: 'Instagram Chờ / Spam',
    subtitle: 'Tab giám sát yêu cầu nhắn tin chưa được chấp nhận',
  },
}

const AGENT_STATUS_UI: Record<
  AgentConnectionStatus,
  { label: string; tone: 'slate' | 'sky' | 'emerald' | 'amber' | 'rose' }
> = {
  disconnected: { label: 'Chưa kết nối', tone: 'slate' },
  connecting: { label: 'Đang kết nối', tone: 'sky' },
  connected: { label: 'Đã kết nối', tone: 'emerald' },
  login_required: { label: 'Cần đăng nhập', tone: 'amber' },
  lost: { label: 'Mất kết nối', tone: 'amber' },
  error: { label: 'Lỗi', tone: 'rose' },
}

const SHEETS_STATUS_UI: Record<
  SheetsConnectionStatus,
  { label: string; tone: 'slate' | 'sky' | 'blue' | 'emerald' | 'rose' }
> = {
  not_configured: { label: 'Chưa cấu hình', tone: 'slate' },
  idle: { label: 'Chưa kiểm tra', tone: 'slate' },
  checking: { label: 'Đang kiểm tra...', tone: 'sky' },
  mock: { label: 'Chế độ mô phỏng (chưa kết nối thật)', tone: 'blue' },
  connected: { label: 'Đã kết nối', tone: 'emerald' },
  error: { label: 'Lỗi kết nối', tone: 'rose' },
}

const THEME_OPTIONS: { id: ThemePreference; label: string; desc: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light Mode', desc: 'Giao diện sáng rõ cho môi trường ban ngày', icon: Sun },
  { id: 'dark', label: 'Dark Mode', desc: 'Giao diện tối dịu mắt khi làm việc lâu', icon: Moon },
  { id: 'system', label: 'Theo hệ thống', desc: 'Tự động đồng bộ theo cài đặt Windows', icon: Monitor },
]

const DEFAULT_VOICE_VALUE = '__default__'

export function SettingsScreen() {
  const savedSettings = useSettingsStore((s) => s.settings)
  const sheetsConnection = useSettingsStore((s) => s.sheetsConnection)
  const voices = useSettingsStore((s) => s.voices)
  const speechSupported = useSettingsStore((s) => s.speechSupported)
  const saving = useSettingsStore((s) => s.saving)
  const saveSettings = useSettingsStore((s) => s.saveSettings)
  const testSheetsConnection = useSettingsStore((s) => s.testSheetsConnection)
  const loadVoices = useSettingsStore((s) => s.loadVoices)
  const speakNotification = useSettingsStore((s) => s.speakNotification)

  const lastSyncAt = useOrdersStore((s) => s.lastSyncAt)
  const syncingOrders = useOrdersStore((s) => s.syncing)
  const syncOrders = useOrdersStore((s) => s.syncOrders)

  const agentSources = useAgentStore((s) => s.sources)
  const reconnecting = useAgentStore((s) => s.reconnecting)
  const reconnectAgent = useAgentStore((s) => s.reconnect)
  const reconnectAllAgents = useAgentStore((s) => s.reconnectAll)

  const [edited, setEdited] = useState<AppSettings | null>(null)
  const draft = edited ?? savedSettings
  const setDraft = (next: AppSettings) => setEdited(next)
  const [newMilestoneInput, setNewMilestoneInput] = useState('')
  const [sampleType, setSampleType] = useState<NotificationType>('ordered_message')

  useEffect(() => {
    void loadVoices()
  }, [loadVoices])

  const errors = useMemo(() => validateSettings(draft), [draft])
  const hasErrors = Object.keys(errors).length > 0
  const isDirty = useMemo(
    () => edited !== null && JSON.stringify(edited) !== JSON.stringify(savedSettings),
    [edited, savedSettings],
  )

  const handleThemeSelect = async (theme: ThemePreference) => {
    applyThemeToDom(theme)
    try { await saveSettings({ ...savedSettings, theme }) } catch {
      applyThemeToDom(savedSettings.theme)
      toast.error('Chưa lưu được giao diện.')
      return
    }
    if (edited) setEdited({ ...edited, theme })
  }

  const handleSave = async () => {
    const validation = validateSettings(draft)
    if (Object.keys(validation).length > 0) {
      toast.error('Vui lòng kiểm tra lại các trường cấu hình chưa hợp lệ.')
      return
    }
    try { await saveSettings(draft) } catch(err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được cấu hình.')
      return
    }
    setEdited(null)
    toast.success('Đã lưu cấu hình ứng dụng.')
  }

  const handleResetUnsaved = () => {
    setEdited(null)
    applyThemeToDom(savedSettings.theme)
    toast.info('Đã hoàn tác các thay đổi chưa lưu.')
  }

  const handleTestSheets = async () => {
    if (errors.sheetUrl || errors.tabName) {
      toast.error(errors.sheetUrl ?? errors.tabName ?? 'Thông tin Google Sheets chưa hợp lệ.')
      return
    }
    const res = await testSheetsConnection(draft.sheets)
    if (res.status === 'mock') {
      toast.info(res.message ?? 'Đang dùng dữ liệu mô phỏng.')
    } else if (res.status === 'not_configured') {
      toast.warning(res.message ?? 'Chưa nhập đường dẫn Google Sheets.')
    } else if (res.status === 'error') {
      toast.error(res.message ?? 'Kiểm tra kết nối thất bại.')
    }
  }

  const handleAddMilestone = () => {
    const n = Number(newMilestoneInput.trim())
    if (!Number.isInteger(n) || n < 1 || n > 240) {
      toast.error('Mốc nhắc giao hoa cần là số nguyên từ 1 đến 240 phút.')
      return
    }
    const next = sanitizeMilestones([...draft.reminders.deliveryReminderMinutes, n])
    setDraft({
      ...draft,
      reminders: { ...draft.reminders, deliveryReminderMinutes: next },
    })
    setNewMilestoneInput('')
  }

  const handleRemoveMilestone = (minute: number) => {
    if (draft.reminders.deliveryReminderMinutes.length <= 1) {
      toast.warning('Cần giữ lại ít nhất một mốc nhắc trước giờ giao hoa.')
      return
    }
    setDraft({
      ...draft,
      reminders: {
        ...draft.reminders,
        deliveryReminderMinutes: draft.reminders.deliveryReminderMinutes.filter(
          (m) => m !== minute,
        ),
      },
    })
  }

  const handleTestSpeech = async () => {
    const spoken = await speakNotification(
      sampleType,
      {
        customerName: 'Thu Hà',
        minutes: draft.reminders.unansweredMinutes,
        content: 'Shop nhớ giao đúng 13h giúp mình nhé.',
      },
      { force: true, settingsOverride: draft },
    )
    if (spoken) {
      toast.info(
        speechSupported && voices.length
          ? `Đọc thử giọng nói: "${spoken}"`
          : `Chưa có giọng tiếng Việt ngoại tuyến. Mẫu "${spoken}"`,
      )
    }
  }

  const sheetsStatusBadge = SHEETS_STATUS_UI[sheetsConnection.status]

  return (
    <div
      data-testid="screen-settings"
      className="flex h-full w-full flex-col overflow-hidden bg-slate-50/60 dark:bg-slate-950"
    >
      {/* Top sticky action bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <h1 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            Cài đặt hệ thống
          </h1>
          {isDirty ? (
            <Badge tone="amber">Có thay đổi chưa lưu</Badge>
          ) : (
            <Badge tone="slate">Đã đồng bộ cấu hình local</Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isDirty && (
            <Button variant="outline" size="sm" onClick={handleResetUnsaved}>
              Hoàn tác
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            data-testid="settings-save-btn"
            disabled={saving || hasErrors}
            onClick={() => void handleSave()}
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
          </Button>
        </div>
      </header>

      {/* Horizontal-optimized 2-column desktop content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {/* 9.1 Google Sheets */}
          <section
            aria-labelledby="settings-sheets-heading"
            data-testid="settings-section-sheets"
            className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h2
                  id="settings-sheets-heading"
                  className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100"
                >
                  Google Sheets & Tạo đơn hàng
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nguồn dữ liệu nghiệp vụ chính thức cho đơn hàng, trạng thái gói hoa và thanh toán.
                </p>
              </div>
              <Badge data-testid="sheets-connection-badge" tone={sheetsStatusBadge.tone}>
                {sheetsStatusBadge.label}
              </Badge>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="input-sheet-url"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Đường dẫn Google Sheets
                </label>
                <Input
                  id="input-sheet-url"
                  data-testid="input-sheet-url"
                  value={draft.sheets.sheetUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      sheets: { ...draft.sheets, sheetUrl: e.target.value },
                    })
                  }
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
                {errors.sheetUrl && (
                  <p className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400">
                    {errors.sheetUrl}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="input-sheet-tab"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Tên tab chứa dữ liệu
                  </label>
                  <Input
                    id="input-sheet-tab"
                    data-testid="input-sheet-tab"
                    value={draft.sheets.tabName}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        sheets: { ...draft.sheets, tabName: e.target.value },
                      })
                    }
                    placeholder="Ví dụ: T12_26 hoặc T01_27"
                  />
                  {errors.tabName && (
                    <p className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400">
                      {errors.tabName}
                    </p>
                  )}
                </div>

                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Đồng bộ gần nhất
                  </span>
                  <div className="flex h-8 items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <span className="truncate tabular-nums">
                      {lastSyncAt ? formatDateTime(lastSyncAt) : 'Chưa đồng bộ'}
                    </span>
                    <button
                      type="button"
                      disabled={syncingOrders}
                      onClick={() =>
                        void syncOrders().then(() =>
                          toast.success('Đã đọc lại dữ liệu Google Sheets.'),
                        ).catch(err=>toast.error(err.message))
                      }
                      className="ml-2 shrink-0 font-medium text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      Đồng bộ
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-apps-script-url"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Đường dẫn Google Apps Script tạo đơn hàng
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="input-apps-script-url"
                    data-testid="input-apps-script-url"
                    value={draft.sheets.appsScriptUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        sheets: { ...draft.sheets, appsScriptUrl: e.target.value },
                      })
                    }
                    placeholder="https://script.google.com/macros/s/.../exec"
                  />
                  <Button
                    variant="outline"
                    size="md"
                    data-testid="btn-test-open-apps-script"
                    disabled={!isAppsScriptUrl(draft.sheets.appsScriptUrl) || (!getServices().isMock && draft.sheets.appsScriptUrl !== savedSettings.sheets.appsScriptUrl)}
                    onClick={() =>
                      void getServices().browserAgent.openExternal(draft.sheets.appsScriptUrl.trim())
                    }
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Mở thử
                  </Button>
                </div>
                {errors.appsScriptUrl && (
                  <p className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400">
                    {errors.appsScriptUrl}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-slate-600 dark:text-slate-300">
                  {sheetsConnection.message ??
                    'Nhấn kiểm tra kết nối để xác nhận định dạng cấu hình Google Sheets.'}
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        sheets: getServices().isMock ? { ...DEFAULT_SHEETS_CONFIG } : savedSettings.sheets,
                      })
                    }
                  >
                    Khôi phục mặc định
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="btn-test-sheets"
                    disabled={sheetsConnection.status === 'checking'}
                    onClick={() => void handleTestSheets()}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Kiểm tra kết nối
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* 9.2 Chrome Browser Agent */}
          <section
            aria-labelledby="settings-agent-heading"
            data-testid="settings-section-agent"
            className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h2
                  id="settings-agent-heading"
                  className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100"
                >
                  Chrome Browser Agent (Instagram)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Trạng thái giám sát 3 tab hộp thư Instagram chạy trực tiếp trên trình duyệt Chrome.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                data-testid="btn-reconnect-all-agents"
                onClick={() =>
                  void reconnectAllAgents().then(() =>
                    toast.info(
                      getServices().isMock ? 'Chế độ mô phỏng: chưa có tiến trình Browser Agent thật để giữ kết nối.' : 'Đã kiểm tra lại. Xem trạng thái từng tab.',
                    ),
                  )
                }
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Kết nối lại tất cả
              </Button>
            </div>

            {getServices().live && <label className="mt-2 block text-xs">
              Tên tài khoản Instagram của shop (không có @)
              <Input value={draft.instagramAccount ?? ''} maxLength={30} autoComplete="off"
                onChange={e=>setDraft({...draft,instagramAccount:e.target.value.trim().replace(/^@/,'')})}/>
            </label>}
            <div className="mt-3 space-y-2">
              {(['primary', 'general', 'requests'] as InboxFolder[]).map((source) => {
                const state = agentSources[source]
                const statusInfo = AGENT_STATUS_UI[state.status]
                const busy = reconnecting[source] || state.status === 'connecting'
                return (
                  <div
                    key={source}
                    data-testid={`agent-source-${source}`}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                          {AGENT_SOURCE_LABELS[source].title}
                        </span>
                        <Badge
                          data-testid={`agent-status-badge-${source}`}
                          tone={statusInfo.tone}
                        >
                          {statusInfo.label}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {state.message || AGENT_SOURCE_LABELS[source].subtitle}
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      data-testid={`btn-reconnect-${source}`}
                      onClick={() =>
                        void reconnectAgent(source).then((res) =>
                          toast.info(`${AGENT_SOURCE_LABELS[source].title}: ${res.message}`),
                        )
                      }
                    >
                      <RefreshCw className={busy ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
                      Kết nối lại
                    </Button>
                  </div>
                )
              })}
            </div>

            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              Ứng dụng <strong>không</strong> yêu cầu nhập mật khẩu Instagram, Cookie, Access Token
              hay API Key của Meta. Đăng nhập trực tiếp trong Chrome, lưu tên tài khoản rồi nhấn Kết nối lại.
              Mở hội thoại có thể khiến Instagram đánh dấu đã xem.
            </div>
          </section>

          <InstagramData />

          {/* 9.3 Notifications & Voice */}
          <section
            aria-labelledby="settings-voice-heading"
            data-testid="settings-section-voice"
            className="rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h2
                  id="settings-voice-heading"
                  className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100"
                >
                  Thông báo, Giọng nói tiếng Việt & Nhắc việc
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cấu hình đọc giọng nói, thời gian cảnh báo chưa phản hồi và các mốc nhắc trước giờ giao hoa.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Thông báo giọng nói toàn hệ thống
                </span>
                <Switch
                  checked={draft.speech.enabled}
                  data-testid="switch-master-speech"
                  aria-label="Bật hoặc tắt thông báo giọng nói toàn hệ thống"
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, speech: { ...draft.speech, enabled: checked } })
                  }
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Per-type matrix (5 types) */}
              <div className="space-y-2 lg:col-span-6">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Bật / tắt theo từng loại thông báo
                </div>
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {NOTIFICATION_TYPES.map((type) => {
                    const cfg = draft.notificationTypes[type]
                    return (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {NOTIFICATION_TYPE_LABELS[type]}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600 dark:text-slate-400">
                            <span>Thông báo</span>
                            <Switch
                              checked={cfg.notify}
                              aria-label={`Bật thông báo ${NOTIFICATION_TYPE_LABELS[type]}`}
                              onCheckedChange={(notify) =>
                                setDraft({
                                  ...draft,
                                  notificationTypes: {
                                    ...draft.notificationTypes,
                                    [type]: { ...cfg, notify },
                                  },
                                })
                              }
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600 dark:text-slate-400">
                            <span>Giọng nói</span>
                            <Switch
                              checked={cfg.speak}
                              disabled={!draft.speech.enabled}
                              aria-label={`Bật giọng nói ${NOTIFICATION_TYPE_LABELS[type]}`}
                              onCheckedChange={(speak) =>
                                setDraft({
                                  ...draft,
                                  notificationTypes: {
                                    ...draft.notificationTypes,
                                    [type]: { ...cfg, speak },
                                  },
                                })
                              }
                            />
                          </label>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Voice, sliders, and reminder timings */}
              <div className="space-y-3 lg:col-span-6">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Giọng đọc tiếng Việt
                    </label>
                    <Select
                      value={draft.speech.voiceURI || DEFAULT_VOICE_VALUE}
                      onValueChange={(val) =>
                        setDraft({
                          ...draft,
                          speech: {
                            ...draft.speech,
                            voiceURI: val === DEFAULT_VOICE_VALUE ? '' : val,
                          },
                        })
                      }
                    >
                      <SelectTrigger aria-label="Chọn giọng đọc tiếng Việt">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DEFAULT_VOICE_VALUE}>
                          Mặc định hệ thống (ưu tiên tiếng Việt)
                        </SelectItem>
                        {voices.map((v) => (
                          <SelectItem key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Mẫu đọc thử
                    </label>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Select
                        value={sampleType}
                        onValueChange={(val) => setSampleType(val as NotificationType)}
                      >
                        <SelectTrigger
                          aria-label="Chọn mẫu thông báo để đọc thử"
                          className="min-w-0 flex-1"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {NOTIFICATION_TYPES.map((t) => (
                            <SelectItem key={t} value={t}>
                              {NOTIFICATION_TYPE_LABELS[t]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        size="md"
                        data-testid="settings-speak-test-btn"
                        className="shrink-0"
                        onClick={() => void handleTestSpeech()}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Đọc thử
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 p-2.5 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Âm lượng
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {Math.round(draft.speech.volume * 100)}%
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      aria-label="Âm lượng giọng đọc"
                      value={[Math.round(draft.speech.volume * 100)]}
                      onValueChange={([v]) =>
                        setDraft({
                          ...draft,
                          speech: { ...draft.speech, volume: (v ?? 90) / 100 },
                        })
                      }
                    />
                  </div>

                  <div className="rounded-md border border-slate-200 p-2.5 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Tốc độ đọc
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {draft.speech.rate.toFixed(2)}x
                      </span>
                    </div>
                    <Slider
                      min={60}
                      max={160}
                      step={5}
                      aria-label="Tốc độ giọng đọc"
                      value={[Math.round(draft.speech.rate * 100)]}
                      onValueChange={([v]) =>
                        setDraft({
                          ...draft,
                          speech: { ...draft.speech, rate: (v ?? 100) / 100 },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                  <div>
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      Đọc kèm nội dung tin nhắn của khách
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Khi tắt, hệ thống chỉ đọc tên khách và loại thông báo
                    </div>
                  </div>
                  <Switch
                    checked={draft.speech.readMessageContent}
                    data-testid="switch-read-message-content"
                    aria-label="Đọc kèm nội dung tin nhắn"
                    onCheckedChange={(readMessageContent) =>
                      setDraft({
                        ...draft,
                        speech: { ...draft.speech, readMessageContent },
                      })
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="input-unanswered-minutes"
                      className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Thời gian nhắc chưa phản hồi (phút)
                    </label>
                    <Input
                      id="input-unanswered-minutes"
                      data-testid="input-unanswered-minutes"
                      type="number"
                      min={1}
                      max={240}
                      value={draft.reminders.unansweredMinutes}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          reminders: {
                            ...draft.reminders,
                            unansweredMinutes: Number(e.target.value),
                          },
                        })
                      }
                    />
                    {errors.unansweredMinutes && (
                      <p className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400">
                        {errors.unansweredMinutes}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Mốc nhắc trước giờ giao hoa (phút)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            reminders: {
                              ...draft.reminders,
                              deliveryReminderMinutes: [...DEFAULT_DELIVERY_REMINDERS],
                            },
                          })
                        }
                        className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                      >
                        Mặc định (30, 15, 5)
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {draft.reminders.deliveryReminderMinutes.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                        >
                          {m} phút
                          <button
                            type="button"
                            aria-label={`Xóa mốc ${m} phút`}
                            onClick={() => handleRemoveMilestone(m)}
                            className="rounded hover:text-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={1}
                          max={240}
                          value={newMilestoneInput}
                          onChange={(e) => setNewMilestoneInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleAddMilestone()
                            }
                          }}
                          placeholder="+ phút"
                          aria-label="Thêm mốc phút nhắc giao hoa"
                          className="h-7 w-20 text-xs"
                        />
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label="Thêm mốc nhắc"
                          onClick={handleAddMilestone}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 9.4 Theme */}
          <section
            aria-labelledby="settings-theme-heading"
            data-testid="settings-section-theme"
            className="rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 pb-2 dark:border-slate-800">
              <h2
                id="settings-theme-heading"
                className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100"
              >
                Giao diện hiển thị
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn chế độ màu phù hợp với môi trường làm việc. Không gian hiển thị luôn sử dụng toàn màn hình.
              </p>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon
                const active = draft.theme === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`theme-option-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => void handleThemeSelect(opt.id)}
                    className={cn(
                      'flex items-start gap-2.5 rounded-md border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                      active
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60',
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
                        active
                          ? 'border-blue-600 bg-blue-700 text-white dark:border-blue-400 dark:bg-blue-600'
                          : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                        {opt.label}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
