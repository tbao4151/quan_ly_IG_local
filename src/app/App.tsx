import { useEffect } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { InboxScreen } from '@/features/inbox'
import { OrdersScreen } from '@/features/orders'
import { NotificationsScreen } from '@/features/notifications'
import {
  useAgentStore,
  useInboxStore,
  useNavigationStore,
  useNotificationsStore,
  useOrdersStore,
  useSettingsStore,
  applyThemeToDom,
} from '@/stores'
import { getServices } from '@/services/registry'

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

    return () => {
      unsubInbox()
      unsubAgent()
    }
  }, [])

  return (
    <AppShell>
      {activeScreen === 'inbox' ? (
        <InboxScreen />
      ) : activeScreen === 'orders' ? (
        <OrdersScreen />
      ) : activeScreen === 'notifications' ? (
        <NotificationsScreen />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
          Màn hình đang chọn: {activeScreen}
        </div>
      )}
    </AppShell>
  )
}
