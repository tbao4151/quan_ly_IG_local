import { useState } from 'react'
import { FlaskConical, MessageSquare, Timer } from 'lucide-react'
import { toast } from 'sonner'
import type { AgentConnectionStatus, InboxFolder } from '@/types'
import { DEMO_INCOMING_TEXTS } from '@/mocks/dataset'
import {
  MockBrowserAgentService,
  MockGoogleSheetsService,
  MockInboxService,
} from '@/services/mock'
import { getServices } from '@/services/registry'
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui'
import { useInboxStore, useNotificationsStore } from '@/stores'
import { advanceTime, getNow, getTimeOffset, setTimeOffset } from '@/utils/clock'

const AGENT_DEMO_STATES: { status: AgentConnectionStatus; label: string }[] = [
  { status: 'disconnected', label: 'Chưa kết nối' },
  { status: 'connecting', label: 'Đang kết nối' },
  { status: 'connected', label: 'Đã kết nối (Demo)' },
  { status: 'login_required', label: 'Cần đăng nhập' },
  { status: 'lost', label: 'Mất kết nối' },
  { status: 'error', label: 'Lỗi Agent' },
]

/**
 * Development-only Demo Tools (Section 12).
 * Excluded from production builds unless VITE_ENABLE_DEMO_TOOLS=true.
 */
export function DemoToolsPopover() {
  const conversations = useInboxStore((s) => s.conversations)
  const selectedId = useInboxStore((s) => s.selectedConversationId)
  const [targetConvId, setTargetConvId] = useState<string>('')
  const [msgIdx, setMsgIdx] = useState(0)
  const [agentSource, setAgentSource] = useState<InboxFolder>('primary')

  const services = getServices()
  const inboxSvc = services.inbox instanceof MockInboxService ? services.inbox : null
  const agentSvc =
    services.browserAgent instanceof MockBrowserAgentService ? services.browserAgent : null
  const sheetsSvc =
    services.sheets instanceof MockGoogleSheetsService ? services.sheets : null

  if (!inboxSvc) return null

  const effectiveConvId =
    targetConvId && conversations.some((c) => c.id === targetConvId)
      ? targetConvId
      : selectedId ?? conversations[0]?.id ?? ''

  const handleSimulateIncoming = () => {
    if (!effectiveConvId) return
    const text = DEMO_INCOMING_TEXTS[msgIdx % DEMO_INCOMING_TEXTS.length]
    setMsgIdx((n) => n + 1)
    inboxSvc.simulateIncoming(effectiveConvId, text)
    const conv = conversations.find((c) => c.id === effectiveConvId)
    toast.info(`Demo: Tin nhắn đến từ ${conv?.displayName ?? 'khách hàng'}`)
  }

  const handleShiftClock = async (minutes: number) => {
    advanceTime(minutes)
    const created = await useNotificationsStore
      .getState()
      .evaluateReminders(getNow(), { speak: true })
    toast.info(
      created > 0
        ? `Demo: Đã tua +${minutes} phút (${created} nhắc việc mới).`
        : `Demo: Đã tua thời gian +${minutes} phút.`,
    )
  }

  const handleResetClock = () => {
    setTimeOffset(0)
    toast.info('Demo: Đã đặt lại đồng hồ về thời gian thực.')
  }

  const offsetMin = Math.round(getTimeOffset() / 60_000)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="demo-tools-trigger"
          className="flex h-7 w-full items-center justify-center gap-1.5 rounded border border-dashed border-slate-300 bg-white/70 px-2 text-[11px] font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-700 cursor-pointer dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:text-blue-300"
        >
          <FlaskConical className="h-3 w-3 shrink-0" />
          <span className="truncate">Demo Tools</span>
          {offsetMin > 0 && (
            <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              +{offsetMin}p
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent side="right" align="end" className="w-80 space-y-3 p-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Công cụ giả lập (chỉ hiển thị ở Dev)
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            DEV
          </span>
        </div>

        {/* 1. Simulate incoming message */}
        <div className="space-y-1.5">
          <div className="text-[11.5px] font-medium text-slate-700 dark:text-slate-300">
            1. Giả lập khách nhắn tin mới
          </div>
          <div className="flex items-center gap-1.5">
            <Select value={effectiveConvId} onValueChange={setTargetConvId}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Chọn khách..." />
              </SelectTrigger>
              <SelectContent>
                {conversations.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="primary"
              size="sm"
              data-testid="demo-send-incoming-btn"
              onClick={handleSimulateIncoming}
            >
              <MessageSquare className="h-3 w-3" />
              Nhắn đến
            </Button>
          </div>
        </div>

        {/* 2. Simulate time passing */}
        <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              2. Tua thời gian (nhắc việc / chưa phản hồi)
            </span>
            <span className="tabular-nums text-slate-500">+{offsetMin} phút</span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="outline"
              size="xs"
              data-testid="demo-advance-5m"
              onClick={() => void handleShiftClock(5)}
            >
              <Timer className="h-3 w-3" />
              +5 phút
            </Button>
            <Button
              variant="outline"
              size="xs"
              data-testid="demo-advance-15m"
              onClick={() => void handleShiftClock(15)}
            >
              +15 phút
            </Button>
            <Button
              variant="outline"
              size="xs"
              onClick={() => void handleShiftClock(30)}
            >
              +30 phút
            </Button>
            {offsetMin > 0 && (
              <Button variant="ghost" size="xs" onClick={handleResetClock}>
                Đặt lại
              </Button>
            )}
          </div>
        </div>

        {/* 3. Simulate Browser Agent connection states */}
        {agentSvc && (
          <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <div className="text-[11.5px] font-medium text-slate-700 dark:text-slate-300">
              3. Trạng thái kết nối Browser Agent
            </div>
            <Select
              value={agentSource}
              onValueChange={(v) => setAgentSource(v as InboxFolder)}
            >
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="primary">Instagram Chính</SelectItem>
                <SelectItem value="general">Instagram Chung</SelectItem>
                <SelectItem value="requests">Instagram Chờ / Spam</SelectItem>
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-1">
              {AGENT_DEMO_STATES.map((st) => (
                <Button
                  key={st.status}
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    agentSvc.demoSetStatus(agentSource, st.status)
                    toast.info(`Demo Agent (${agentSource}): ${st.label}`)
                  }}
                >
                  {st.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* 4. Simulate transient service failure */}
        {sheetsSvc && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
            <span className="text-slate-500">Kiểm thử trạng thái lỗi:</span>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  const s = getServices().inbox
                  if (s instanceof MockInboxService) s.demoFailNextSend()
                  toast.warning('Lần gửi tin kế tiếp sẽ giả lập lỗi.')
                }}
              >
                Lỗi gửi tin
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  const s = getServices().sheets
                  if (s instanceof MockGoogleSheetsService) s.demoFailNextRead()
                  toast.warning('Lần đồng bộ Sheets kế tiếp sẽ giả lập lỗi.')
                }}
              >
                Lỗi Sheets
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
