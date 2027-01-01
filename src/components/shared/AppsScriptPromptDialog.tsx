import { useState } from 'react'
import { ExternalLink, Settings } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Dialog, DialogContent } from '@/components/ui'
import { useNavigationStore, useSettingsStore } from '@/stores'
import { getServices } from '@/services/registry'
import { isHttpUrl } from '@/utils/browser'

/**
 * Shared handler for "Tạo đơn hàng" across Inbox and Orders screens.
 * Never displays an internal create-order form: it opens the configured Google Apps Script
 * Web App URL, or guides the user to Settings if not configured yet.
 */
export function useCreateOrderLauncher() {
  const [promptOpen, setPromptOpen] = useState(false)
  const appsScriptUrl = useSettingsStore((s) => s.settings.sheets.appsScriptUrl)
  const setScreen = useNavigationStore((s) => s.setScreen)

  const launchCreateOrder = async () => {
    const trimmed = appsScriptUrl.trim()
    if (!trimmed || !isHttpUrl(trimmed)) {
      setPromptOpen(true)
      return
    }
    await getServices().browserAgent.openExternal(trimmed)
    toast.success('Đã mở đường dẫn Google Apps Script tạo đơn hàng.')
  }

  const goToSettings = () => {
    setPromptOpen(false)
    setScreen('settings')
  }

  return { promptOpen, setPromptOpen, launchCreateOrder, goToSettings }
}

export function AppsScriptPromptDialog({
  open,
  onOpenChange,
  onGoToSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGoToSettings: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Chưa cấu hình đường dẫn Tạo đơn hàng"
        description="Đơn hàng mới được tạo trực tiếp qua Google Apps Script Web App của cửa hàng."
      >
        <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          Vui lòng vào <strong>Cài đặt &rarr; Google Sheets</strong> và nhập{' '}
          <strong>Đường dẫn Google Apps Script tạo đơn hàng</strong> để mở nhanh biểu mẫu tạo đơn từ
          Hộp thư và Đơn hàng.
        </p>
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button variant="outline" size="md" onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          <Button variant="primary" size="md" onClick={onGoToSettings}>
            <Settings className="h-3.5 w-3.5" />
            Mở Cài đặt
            <ExternalLink className="h-3 w-3 opacity-75" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
