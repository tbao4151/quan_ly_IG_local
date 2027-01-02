import { useState } from 'react'
import { RefreshCw, RotateCcw } from 'lucide-react'
import { Button, ConfirmDialog } from '@/components/ui'
import { useAgentStore } from '@/stores'
import { formatDateTime } from '@/utils/date'
import { FOLDER_SHORT_LABELS } from '@/domain/classification'

export function InstagramData() {
  const [open, setOpen] = useState(false)
  const cache = useAgentStore(s => s.cache)
  const sources = useAgentStore(s => s.sources)
  const last = useAgentStore(s => s.syncedAt)
  const busy = useAgentStore(s => s.requesting || s.syncing || Object.values(s.reconnecting).some(Boolean))
  const sync = useAgentStore(s => s.syncInbox)
  if (!cache) return null
  const offline = Object.values(sources).filter(s => s.status !== 'connected')
  const warning = offline.length
    ? 'Chưa kết nối ' + offline.map(s => FOLDER_SHORT_LABELS[s.source]).join(', ') + '. Cần kết nối đủ ba nguồn trước khi reset.'
    : null
  return (
    <section aria-labelledby="instagram-data-title" className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="instagram-data-title" className="text-[13.5px] font-semibold">Dữ liệu Instagram</h2>
        <span className="text-xs text-slate-500">{3 - offline.length}/3 nguồn kết nối · {last ? 'Đồng bộ lần cuối ' + formatDateTime(last) : 'Chưa đồng bộ đủ ba nguồn'}</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {([['Đã lưu', cache.total], ['Chính', cache.primary], ['Chung', cache.general],
          ['Chờ / Spam', cache.requests], ['Cache SQLite', cache.bytes.toLocaleString('vi-VN') + ' byte']] as const)
          .map(([label, value]) => (
            <div key={label} className="rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
      </dl>
      <p className="text-xs text-slate-500">Chỉ gồm các dòng từng quan sát được. Đồng bộ lại chỉ đọc danh sách Instagram đang tải.</p>
      {warning && <p className="text-xs text-amber-700 dark:text-amber-300">{warning}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void sync()}>
          <RefreshCw className="size-3.5" />{busy ? 'Đang đồng bộ…' : 'Đồng bộ lại Instagram'}
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setOpen(true)}>
          <RotateCcw className="size-3.5" />Reset cache hội thoại
        </Button>
      </div>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Reset cache hội thoại"
        description="Thao tác này sẽ xóa dữ liệu hội thoại được lưu cục bộ trong Flower CRM và tải lại từ Instagram. Tin nhắn Instagram, phiên đăng nhập và dữ liệu đơn hàng sẽ không bị ảnh hưởng."
        cancelLabel="Hủy" confirmLabel="Reset và đồng bộ lại" confirmVariant="destructive" loading={busy} confirmDisabled={!!warning}
        onConfirm={async () => {
          if (!warning) await sync(true)
          setOpen(false)
        }}>
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {warning ?? 'Các dòng ngoài danh sách Instagram đang tải sẽ cần được quan sát lại.'}
        </p>
      </ConfirmDialog>
    </section>
  )
}
