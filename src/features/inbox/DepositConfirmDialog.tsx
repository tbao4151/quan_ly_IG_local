import type { Order } from '@/types'
import { ConfirmDialog } from '@/components/ui'
import { formatDateVi } from '@/utils/date'
import { formatVnd } from '@/utils/format'

export function DepositConfirmDialog({
  native,
  open,
  onOpenChange,
  customerName,
  order,
  loading,
  onConfirm,
}: {
  native?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  customerName: string
  order: Order | null
  loading: boolean
  onConfirm: () => Promise<void>
}) {
  if (!order) return null

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Xác nhận đã nhận cọc và chuyển sang Chung"
      description={native
        ? 'CRM sẽ kiểm tra lại đơn và mở đúng hội thoại. Bạn thực hiện chuyển sang Chung trong Instagram.'
        : `Sau khi xác nhận, hội thoại của "${customerName}" sẽ được chuyển từ hộp thư Chính sang Chung trên Instagram.`}
      confirmLabel={native ? 'Xác nhận cọc, mở Instagram' : 'Xác nhận cọc, chuyển Chung'}
      confirmVariant="emerald"
      loading={loading}
      onConfirm={onConfirm}
    >
      <div
        data-testid="deposit-confirm-summary"
        className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">Tên khách trên Sheets:</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {order.customerName}
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="shrink-0 text-slate-500 dark:text-slate-400">Mẫu hoa:</span>
          <span className="text-right font-medium text-slate-800 dark:text-slate-200">
            {order.description}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">Thời gian nhận:</span>
          <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {order.receiveTime} • {formatDateVi(order.receiveDate)}
          </span>
        </div>
        <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Giá hoa / Tiền ship:</span>
            <span className="tabular-nums text-slate-700 dark:text-slate-200">
              {order.priceText ?? formatVnd(order.price)} / {order.shippingFeeText ?? formatVnd(order.shippingFee)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Số tiền đã cọc:
            </span>
            <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {order.depositText ?? formatVnd(order.deposit)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Còn lại trên Sheets:</span>
            <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {order.remainingText ?? formatVnd(order.remaining)}
            </span>
          </div>
        </div>
      </div>
    </ConfirmDialog>
  )
}
