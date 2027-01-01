import { useEffect } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { DemoToolsPopover } from '@/components/shared/DemoToolsPopover'
import { InboxScreen } from '@/features/inbox'
import { OrdersScreen } from '@/features/orders'
import { NotificationsScreen } from '@/features/notifications'
import { SettingsScreen } from '@/features/settings'
import {
  useAgentStore,
  useInboxStore,
  useNavigationStore,
  useNotificationsStore,
  useOrdersStore,
  useSettingsStore,
  applyThemeToDom,
} from '@/stores'
import { connectWorkspace } from './workspace'
import { getServices } from '@/services/registry'
import { getNow, onTimeOffsetChange } from '@/utils/clock'

const SHOW_DEMO_TOOLS =
  import.meta.env.DEV

export function App() {
  const activeScreen = useNavigationStore((s) => s.activeScreen)
  const theme = useSettingsStore((s) => s.settings.theme)

  useEffect(() => {
    applyThemeToDom(theme)
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyThemeToDom('system')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  useEffect(() => {
    const services = getServices()
    if (services.live) return connectWorkspace(services.live)
    void (async () => {
      await Promise.all([
        useOrdersStore.getState().loadInitial(),
        useInboxStore.getState().loadConversations(),
        useAgentStore.getState().load(),
        useNotificationsStore.getState().load(),
      ])
      await useNotificationsStore.getState().seedInitialIfEmpty()
    })()

    const unsubInbox = services.inbox.subscribe((event) => {
      useInboxStore.getState().applyEvent(event)
      if (event.type === 'message.received') {
        const preview =
          event.message.kind === 'image' ? '[Hình ảnh]' : (event.message.text ?? '')
        void useNotificationsStore.getState().handleIncomingMessage(event.conversation.id, preview)
      }
    })
    const unsubAgent = services.browserAgent.subscribe((state) => {
      useAgentStore.getState().applyState(state)
    })

    const reminderTimer = window.setInterval(() => {
      void useNotificationsStore.getState().evaluateReminders(getNow(), { speak: true })
    }, 30_000)
    const unsubClock = onTimeOffsetChange(() => {
      void useNotificationsStore.getState().evaluateReminders(getNow(), { speak: false })
    })

    return () => {
      unsubInbox()
      unsubAgent()
      unsubClock()
      window.clearInterval(reminderTimer)
    }
  }, [])

  return (
    <AppShell sidebarFooter={SHOW_DEMO_TOOLS ? <DemoToolsPopover /> : undefined}>
      {activeScreen === 'inbox' ? (
        <InboxScreen />
      ) : activeScreen === 'orders' ? (
        <OrdersScreen />
      ) : activeScreen === 'notifications' ? (
        <NotificationsScreen />
      ) : (
        <SettingsScreen />
      )}
    </AppShell>
  )
}
