import { useState } from 'react'
import { toast } from 'sonner'
import { useNavigationStore, useSettingsStore } from '@/stores'
import { getServices } from '@/services/registry'
import { isAppsScriptUrl } from '@/domain/settingsRules'

/**
 * Shared handler for "Tạo đơn hàng" across Inbox and Orders screens.
 * Opens the configured Google Apps Script Web App URL, or prompts the user to open Settings.
 */
export function useCreateOrderLauncher() {
  const [promptOpen, setPromptOpen] = useState(false)
  const appsScriptUrl = useSettingsStore((s) => s.settings.sheets.appsScriptUrl)
  const setScreen = useNavigationStore((s) => s.setScreen)

  const launchCreateOrder = async () => {
    const trimmed = appsScriptUrl.trim()
    if (!trimmed || !isAppsScriptUrl(trimmed)) {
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
