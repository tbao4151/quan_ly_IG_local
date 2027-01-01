import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import { TooltipProvider } from '@/components/ui'
import { Sidebar } from './Sidebar'
import { useSettingsStore } from '@/stores'

export function AppShell({
  children,
  sidebarFooter,
}: {
  children: ReactNode
  sidebarFooter?: ReactNode
}) {
  const theme = useSettingsStore((s) => s.settings.theme)

  return (
    <TooltipProvider>
      <div
        data-testid="app-shell"
        className="flex h-screen w-screen overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]"
      >
        <Sidebar footerSlot={sidebarFooter} />
        <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
      <Toaster
        position="bottom-right"
        theme={theme}
        richColors
        closeButton
        toastOptions={{
          className: 'text-[12.5px]',
        }}
      />
    </TooltipProvider>
  )
}
