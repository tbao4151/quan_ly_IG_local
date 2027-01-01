import { useState } from 'react'
import { Check, Copy, StickyNote } from 'lucide-react'
import { toast } from 'sonner'
import type { Order } from '@/types'
import { Badge, Button, Dialog, DialogContent } from '@/components/ui'
import { copyText } from '@/utils/browser'

export function NoteContentModal({
  order,
  open,
  onOpenChange,
}: {
  order: Pick<Order, 'customerName' | 'receiveTime' | 'note' | 'noteContent'> | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [copied, setCopied] = useState(false)

  if (!order) return null
  const content = order.noteContent?.trim() || '(Chưa có nội dung chi tiết trên cột T của Google Sheets)'

  const handleCopy = async () => {
    if (!order.noteContent?.trim()) {
      toast.info('Đơn hàng này chưa có nội dung Note ở cột T.')
      return
    }
    const ok = await copyText(order.noteContent)
    if (ok) {
      setCopied(true)
      toast.success('Đã sao chép nội dung Note.')
      window.setTimeout(() => setCopied(false), 1800)
    } else {
      toast.error('Không sao chép được vào bộ nhớ tạm.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={`Nội dung Note — ${order.customerName}`}
        description={`Giờ nhận: ${order.receiveTime || '—'}`}
        className="max-w-lg"
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <StickyNote className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>Loại Note:</span>
            <Badge tone="amber">{order.note}</Badge>
          </div>
        </div>
        <div
          data-testid="note-modal-content"
          className="max-h-64 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-3 text-[13px] leading-relaxed whitespace-pre-wrap text-slate-800 select-text dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {content}
        </div>
        <div className="mt-3.5 flex items-center justify-end gap-2">
          <Button variant="outline" size="md" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button variant="primary" size="md" onClick={() => void handleCopy()}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
