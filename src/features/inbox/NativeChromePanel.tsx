import { useEffect, useRef, useState } from 'react'
import { getServices } from '@/services/registry'
import { useAgentStore, useInboxStore } from '@/stores'
import type { DockState, Placement } from '../../../server/native'

const notices: Record<DockState, string> = {
  opening: 'Đang kết nối cửa sổ Chrome Agent…',
  docked: 'Đã ghép cửa sổ Instagram.',
  small: 'Vùng hội thoại quá hẹp hoặc tỷ lệ hiển thị đã thay đổi. Hãy mở rộng vùng giữa.',
  hidden: 'Chrome Agent đang ẩn.',
  separate: 'Instagram đang mở trong cửa sổ Chrome riêng.',
  failed: 'Không thể ghép cửa sổ an toàn. Kiểm tra Chrome Agent hoặc mở riêng.',
}

function measurePanel(panel: HTMLElement): Placement {
  if (document.hidden || document.querySelector('[role=dialog], [role=alertdialog], [role=menu], [role=listbox], dialog[open]'))
    return { mode: 'hide' }
  const r = panel.getBoundingClientRect()
  const scale = window.devicePixelRatio
  const pixels = (n: number) => Math.round(n * scale)
  const x = Math.ceil(r.left * scale), y = Math.ceil(r.top * scale)
  if (r.left <= 0 || r.top <= 0 || r.width <= 0 || r.height <= 0) return { mode: 'hide' }
  // A sibling HWND is above every HTML layer. Keep toasts on a free side
  // even when the order panel is collapsed.
  const right = window.innerWidth - r.right
  const useLeft = right < 220
  const style = document.documentElement.style
  style.setProperty('--crm-toast-space', (useLeft ? r.left : right) + 'px')
  style.setProperty('--crm-toast-end', (useLeft ? window.innerWidth - r.left : 0) + 'px')
  return {
    mode: 'place', x, y, width: Math.floor(r.right * scale) - x, height: Math.floor(r.bottom * scale) - y,
    viewportWidth: pixels(window.innerWidth), viewportHeight: pixels(window.innerHeight),
  }
}

export function NativeChromePanel() {
  const panel = useRef<HTMLElement>(null)
  const [state, setState] = useState<DockState>('opening')
  const [detached, setDetached] = useState(false)
  const sources = useAgentStore(s => s.sources)
  const pending = useInboxStore(s => s.loadingMessagesId)
  const issue = Object.values(sources).find(s => ['login_required', 'error', 'lost'].includes(s.status))
  useEffect(() => {
    const live = getServices().live
    const el = panel.current
    if (!live || !el) return
    let closed = false, timer = 0, last = '', busy = false, dirty = false
    const submit = async (force = false) => {
      if (closed) return
      if (busy) { dirty = true; return }
      const layout = detached ? { mode: 'detach' as const } : measurePanel(el)
      const signature = JSON.stringify(layout)
      if (!force && last === signature) return
      last = signature
      busy = true
      try {
        const result = await live.place(layout)
        if (!closed) setState(result.state)
      } catch {
        if (!closed) setState('failed')
      } finally {
        busy = false
        if (dirty) { dirty = false; void submit(true) }
      }
    }
    const change = () => {
      if (timer) return
      timer = window.requestAnimationFrame(() => { timer = 0; void submit() })
    }
    const resize = new ResizeObserver(change)
    resize.observe(el)
    const modal = new MutationObserver(change)
    modal.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'data-state'] })
    const heartbeat = window.setInterval(() => void submit(true), 1800)
    window.addEventListener('resize', change)
    const visibility = () => void submit(true)
    document.addEventListener('visibilitychange', visibility)
    void submit()
    return () => {
      closed = true
      document.documentElement.style.removeProperty('--crm-toast-space')
      document.documentElement.style.removeProperty('--crm-toast-end')
      resize.disconnect()
      modal.disconnect()
      clearInterval(heartbeat)
      cancelAnimationFrame(timer)
      window.removeEventListener('resize', change)
      document.removeEventListener('visibilitychange', visibility)
      void live.place({ mode: 'hide' }).catch(() => {})
    }
  }, [detached])
  return (
    <div className="flex min-w-0 flex-1 flex-col">
    <section ref={panel} data-testid="native-chrome" className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-sm text-slate-500">
      <p role="status">{pending ? 'Đang mở hội thoại…' : issue?.message ?? notices[state]}</p>
      {issue && <p>{notices[state]}</p>}
      {issue && <button type="button" className="underline" onClick={() => void useAgentStore.getState().reconnectAll()}>Kết nối lại</button>}
    </section>
    <div className="flex h-6 shrink-0 items-center justify-between gap-2 px-2 text-xs text-slate-500">
      <span className="truncate">{pending ? 'Đang xác minh hội thoại…' : issue?.message ?? notices[state]}</span>
      {state !== 'separate' && <button className="shrink-0 underline" type="button" onClick={() => setDetached(true)}>Mở Instagram trong cửa sổ riêng</button>}
      {detached && <button className="shrink-0 underline" type="button" onClick={() => setDetached(false)}>Ghép lại</button>}
    </div>
    </div>
  )
}
