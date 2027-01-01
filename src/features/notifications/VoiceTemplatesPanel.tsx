import { toast } from 'sonner'
import { Settings, Volume2 } from 'lucide-react'
import type { NotificationType } from '@/types'
import {
  buildSpeechText,
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPES,
  type SpeechTemplateInput,
} from '@/domain/notificationRules'
import { Badge, Button, Switch } from '@/components/ui'
import { useNavigationStore, useSettingsStore } from '@/stores'

const SAMPLE_INPUTS: Record<NotificationType, SpeechTemplateInput> = {
  ordered_message: {
    customerName: 'Thu Hà',
    content: 'Khoảng mấy giờ shop giao tới vậy ạ?',
  },
  consulting_message: {
    customerName: 'Ngọc Anh',
    content: 'Shop ơi mẫu hoa hồng đỏ 20 bông còn không ạ?',
  },
  unanswered: {
    customerName: 'Minh Thư',
    minutes: 12,
  },
  delivery_reminder: {
    customerName: 'Trần Mai',
    minutes: 15,
  },
  aftercare_message: {
    customerName: 'Lan Phương',
    content: 'Hoa đẹp lắm shop ơi, cảm ơn shop nhiều nha!',
  },
}

export function VoiceTemplatesPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const voices = useSettingsStore(s=>s.voices)
  const speechSupported = useSettingsStore((s) => s.speechSupported)
  const lastSpokenText = useSettingsStore((s) => s.lastSpokenText)
  const saveSettings = useSettingsStore((s) => s.saveSettings)
  const speakNotification = useSettingsStore((s) => s.speakNotification)
  const setScreen = useNavigationStore((s) => s.setScreen)

  const handleToggleReadContent = async (checked: boolean) => {
    await saveSettings({
      ...settings,
      speech: { ...settings.speech, readMessageContent: checked },
    })
  }

  const handleSpeakSample = async (type: NotificationType) => {
    const spoken = await speakNotification(type, SAMPLE_INPUTS[type], { force: true })
    if (spoken) {
      toast.info(
        speechSupported && voices.length
          ? `Đang đọc mẫu: "${spoken}"`
          : `Chưa có giọng đọc tiếng Việt ngoại tuyến. Mẫu "${spoken}"`,
      )
    }
  }

  return (
    <aside
      aria-label="Mẫu thông báo giọng nói tiếng Việt"
      data-testid="voice-templates-panel"
      className="flex h-full w-[310px] xl:w-[345px] shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3.5 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            Thông báo giọng nói
          </h2>
        </div>
        <Badge tone={settings.speech.enabled ? 'emerald' : 'slate'}>
          {settings.speech.enabled ? 'Đang bật' : 'Đang tắt'}
        </Badge>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
          <div>
            <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
              Đọc kèm nội dung tin nhắn
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Áp dụng cho tin nhắn mới từ khách
            </div>
          </div>
          <Switch
            checked={settings.speech.readMessageContent}
            data-testid="voice-panel-read-content-switch"
            aria-label="Đọc kèm nội dung tin nhắn"
            onCheckedChange={(c) => void handleToggleReadContent(c)}
          />
        </div>

        <div className="space-y-2">
          <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
            Các mẫu đọc tiếng Việt (nhấn để đọc thử)
          </div>
          {NOTIFICATION_TYPES.map((type) => {
            const sampleText = buildSpeechText(
              type,
              SAMPLE_INPUTS[type],
              settings.speech.readMessageContent,
            )
            return (
              <div
                key={type}
                className="rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {NOTIFICATION_TYPE_LABELS[type]}
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    data-testid={`speak-sample-${type}`}
                    onClick={() => void handleSpeakSample(type)}
                  >
                    <Volume2 className="h-3 w-3" />
                    Đọc thử
                  </Button>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">
                  &ldquo;{sampleText}&rdquo;
                </p>
              </div>
            )
          })}
        </div>

        {lastSpokenText && (
          <div
            data-testid="last-spoken-preview"
            className="rounded-md border border-blue-200 bg-blue-50/70 p-2.5 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200"
          >
            <div className="font-semibold">Câu đọc gần nhất:</div>
            <p className="mt-0.5 leading-relaxed">&ldquo;{lastSpokenText}&rdquo;</p>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 p-2.5 dark:border-slate-800">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setScreen('settings')}
        >
          <Settings className="h-3.5 w-3.5" />
          Cấu hình giọng đọc, âm lượng & mốc nhắc
        </Button>
      </div>
    </aside>
  )
}
