import { create } from 'zustand'
import { STORAGE_KEYS } from '@/services/mock'

export type AppScreen = 'inbox' | 'orders' | 'notifications' | 'settings'

interface LayoutPersisted {
  leftWidth: number
  rightWidth: number
  rightCollapsed: boolean
}

const DEFAULT_LAYOUT: LayoutPersisted = {
  leftWidth: 268,
  rightWidth: 308,
  rightCollapsed: false,
}

function loadLayout(): LayoutPersisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.layout)
    if (!raw) return DEFAULT_LAYOUT
    const parsed = JSON.parse(raw) as Partial<LayoutPersisted>
    return {
      leftWidth: clamp(Number(parsed.leftWidth) || DEFAULT_LAYOUT.leftWidth, 230, 380),
      rightWidth: clamp(Number(parsed.rightWidth) || DEFAULT_LAYOUT.rightWidth, 270, 420),
      rightCollapsed: Boolean(parsed.rightCollapsed),
    }
  } catch {
    return DEFAULT_LAYOUT
  }
}

function saveLayout(layout: LayoutPersisted): void {
  try {
    localStorage.setItem(STORAGE_KEYS.layout, JSON.stringify(layout))
  } catch {
    // ignore storage errors
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export interface NavigationState {
  activeScreen: AppScreen
  inboxLeftWidth: number
  inboxRightWidth: number
  inboxRightCollapsed: boolean
  highlightedOrderId: string | null
  setScreen: (screen: AppScreen) => void
  setInboxLeftWidth: (width: number) => void
  setInboxRightWidth: (width: number) => void
  toggleInboxRightPanel: () => void
  setInboxRightCollapsed: (collapsed: boolean) => void
  setHighlightedOrderId: (orderId: string | null) => void
  resetLayoutState: () => void
}

export const useNavigationStore = create<NavigationState>((set, get) => {
  const initial = loadLayout()
  return {
    activeScreen: 'inbox',
    inboxLeftWidth: initial.leftWidth,
    inboxRightWidth: initial.rightWidth,
    inboxRightCollapsed: initial.rightCollapsed,
    highlightedOrderId: null,
    setScreen: (activeScreen) => set({ activeScreen }),
    setInboxLeftWidth: (width) => {
      const inboxLeftWidth = clamp(Math.round(width), 230, 380)
      set({ inboxLeftWidth })
      const s = get()
      saveLayout({ leftWidth: inboxLeftWidth, rightWidth: s.inboxRightWidth, rightCollapsed: s.inboxRightCollapsed })
    },
    setInboxRightWidth: (width) => {
      const inboxRightWidth = clamp(Math.round(width), 270, 420)
      set({ inboxRightWidth })
      const s = get()
      saveLayout({ leftWidth: s.inboxLeftWidth, rightWidth: inboxRightWidth, rightCollapsed: s.inboxRightCollapsed })
    },
    toggleInboxRightPanel: () => {
      const inboxRightCollapsed = !get().inboxRightCollapsed
      set({ inboxRightCollapsed })
      const s = get()
      saveLayout({ leftWidth: s.inboxLeftWidth, rightWidth: s.inboxRightWidth, rightCollapsed: inboxRightCollapsed })
    },
    setInboxRightCollapsed: (inboxRightCollapsed) => {
      set({ inboxRightCollapsed })
      const s = get()
      saveLayout({ leftWidth: s.inboxLeftWidth, rightWidth: s.inboxRightWidth, rightCollapsed: inboxRightCollapsed })
    },
    setHighlightedOrderId: (highlightedOrderId) => set({ highlightedOrderId }),
    resetLayoutState: () => {
      const loaded = loadLayout()
      set({
        activeScreen: 'inbox',
        inboxLeftWidth: loaded.leftWidth,
        inboxRightWidth: loaded.rightWidth,
        inboxRightCollapsed: loaded.rightCollapsed,
        highlightedOrderId: null,
      })
    },
  }
})
