import { useState } from 'react'
import {
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Package,
  PanelRight,
  Phone,
  Plus,
  RefreshCw,
  StickyNote,
  TriangleAlert,
  Truck,
  User,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Order } from '@/types'
import type { ConversationView } from '@/domain/classification'
import {
  hasNote,
  isActiveOrder,
  parseRecipientInfo,
  statusTone,
} from '@/domain/orderRules'
import {
  AppsScriptPromptDialog,
  EmptyState,
  NoteContentModal,
} from '@/components/shared'
import { Badge, Button, SimpleTooltip } from '@/components/ui'
import { useCreateOrderLauncher } from '@/hooks/useCreateOrderLauncher'
import { formatDateVi } from '@/utils/date'
import { formatVnd } from '@/utils/format'
import { DepositConfirmDialog } from './DepositConfirmDialog'

export function OrderInfoPanel({
  width,
  view,
  verification,
  syncing,
  movingFolder,
  onCollapse,
  onSyncSheets,
  onSelectManualOrder,
  onOpenOrderInTable,
  onConfirmDepositMoveGeneral,
}: {
  width: number
  view: ConversationView | null
  verification?: string | null
  syncing: boolean
  movingFolder: boolean
  onCollapse: () => void
  onSyncSheets: () => Promise<void>
  onSelectManualOrder: (orderId: string | null) => void
  onOpenOrderInTable: (order: Order) => void
  onConfirmDepositMoveGeneral: () => Promise<void>
}) {
  const [noteOrder, setNoteOrder] = useState<Order | null>(null)
  const [depositOpen, setDepositOpen] = useState(false)
  const { promptOpen, setPromptOpen, launchCreateOrder, goToSettings } =
    useCreateOrderLauncher()

  const handleSync = async () => {
    try {
      await onSyncSheets()
      toast.success('Đã kiểm tra lại dữ liệu đơn hàng từ Google Sheets.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đồng bộ Google Sheets thất bại.')
    }
  }

  const handleDepositConfirm = async () => {
    try {
      await onConfirmDepositMoveGeneral()
      setDepositOpen(false)
      if (view?.conversation.previewVersion) toast.info('Đã kiểm tra cọc. Hãy chuyển sang Chung trực tiếp trong Instagram.')
      else toast.success('Đã xác nhận tiền cọc và chuyển hội thoại sang hộp thư Chung.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không chuyển được hộp thư.')
    }
  }

  return (
    <aside
      aria-label="Thông tin đơn hàng liên kết"
      data-testid="order-info-panel"
      style={{ width }}
      className="flex h-full shrink-0 flex-col overflow-hidden bg-white dark:bg-slate-900"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-1.5">
          <Package className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
          <h3 className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            Đơn hàng Google Sheets
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <SimpleTooltip content="Kiểm tra lại Google Sheets" side="bottom">
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={syncing}
              data-testid="btn-recheck-sheets-icon"
              aria-label="Kiểm tra lại Google Sheets"
              onClick={() => void handleSync()}
            >
              <RefreshCw className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
            </Button>
          </SimpleTooltip>
          <SimpleTooltip content="Thu gọn panel đơn hàng" side="bottom">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Thu gọn panel đơn hàng"
              onClick={onCollapse}
            >
              <PanelRight className="h-3.5 w-3.5" />
            </Button>
          </SimpleTooltip>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {verification ? (
          <p role="status" className="text-sm text-slate-500">{verification}</p>
        ) : !view ? (
          <EmptyState
            icon={<Package className="h-4 w-4" />}
            title="Chưa chọn khách hàng"
            description="Chọn hội thoại để đối chiếu tên hiển thị Instagram với cột H trên Google Sheets."
          />
        ) : view.match.status === 'ambiguous' ? (
          <div data-testid="order-match-ambiguous" className="space-y-3">
            <div className="rounded-md border border-amber-300 bg-amber-50/80 p-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Cần xác nhận đơn hàng thủ công</span>
              </div>
              <p className="mt-1 leading-relaxed">
                Có <strong>{view.match.candidates.length}</strong> đơn trên Google Sheets trùng tên
                khách <strong>&ldquo;{view.conversation.displayName}&rdquo;</strong> (cột H).{' '}
                {view.conversation.readOnly
                  ? 'Cần mã hội thoại để lưu liên kết đơn.'
                  : 'Chọn đúng đơn tương ứng với hội thoại này:'}
              </p>
            </div>

            <div className="space-y-2">
              {view.match.candidates.map((cand) => (
                <div
                  key={cand.id}
                  data-testid={`candidate-order-${cand.id}`}
                  className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {cand.receiveTime} • {formatDateVi(cand.receiveDate)}
                    </span>
                    <Badge tone={statusTone(cand.status)}>{cand.status}</Badge>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">{cand.description}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400">
                    <span>Cọc: {cand.depositText ?? formatVnd(cand.deposit)}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Còn lại: {cand.remainingText ?? formatVnd(cand.remaining)}
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-2 w-full"
                    disabled={view.conversation.readOnly}
                    onClick={() => {
                      onSelectManualOrder(cand.id)
                      toast.success('Đã liên kết đơn hàng đã chọn với hội thoại.')
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Chọn đơn này
                  </Button>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="md"
              className="w-full"
              disabled={syncing}
              onClick={() => void handleSync()}
            >
              <RefreshCw className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
              Kiểm tra lại Google Sheets
            </Button>
          </div>
        ) : view.match.status === 'none' || !view.match.order ? (
          <div data-testid="order-match-none" className="space-y-3">
            <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                Chưa có đơn khớp tên khách
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Không tìm thấy dòng nào trên cột H (Tên khách) khớp với tên hiển thị{' '}
                <strong>&ldquo;{view.conversation.displayName}&rdquo;</strong>.
              </p>
            </div>

            <div className="space-y-2">
              <Button
                variant="primary"
                size="md"
                data-testid="inbox-create-order-btn"
                className="w-full"
                onClick={() => void launchCreateOrder()}
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo đơn hàng
                <ExternalLink className="h-3 w-3 opacity-80" />
              </Button>
              <Button
                variant="outline"
                size="md"
                className="w-full"
                disabled={syncing}
                onClick={() => void handleSync()}
              >
                <RefreshCw className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
                Kiểm tra lại Google Sheets
              </Button>
            </div>
          </div>
        ) : (
          <MatchedOrderDetails
            view={view}
            order={view.match.order}
            syncing={syncing}
            movingFolder={movingFolder}
            onOpenDepositConfirm={() => setDepositOpen(true)}
            onOpenNote={() => setNoteOrder(view.match.order!)}
            onOpenInOrders={() => onOpenOrderInTable(view.match.order!)}
            onSync={() => void handleSync()}
            onCreateNewOrder={() => void launchCreateOrder()}
            onClearManualLink={() => onSelectManualOrder(null)}
          />
        )}
      </div>

      <NoteContentModal
        order={noteOrder}
        open={noteOrder !== null}
        onOpenChange={(open) => !open && setNoteOrder(null)}
      />

      <DepositConfirmDialog
        open={depositOpen}
        onOpenChange={setDepositOpen}
        native={!!view?.conversation.previewVersion}
        customerName={view?.conversation.displayName ?? ''}
        order={view?.match.order ?? null}
        loading={movingFolder}
        onConfirm={handleDepositConfirm}
      />

      <AppsScriptPromptDialog
        open={promptOpen}
        onOpenChange={setPromptOpen}
        onGoToSettings={goToSettings}
      />
    </aside>
  )
}

function MatchedOrderDetails({
  view,
  order,
  syncing,
  movingFolder,
  onOpenDepositConfirm,
  onOpenNote,
  onOpenInOrders,
  onSync,
  onCreateNewOrder,
  onClearManualLink,
}: {
  view: ConversationView
  order: Order
  syncing: boolean
  movingFolder: boolean
  onOpenDepositConfirm: () => void
  onOpenNote: () => void
  onOpenInOrders: () => void
  onSync: () => void
  onCreateNewOrder: () => void
  onClearManualLink: () => void
}) {
  const recipient = parseRecipientInfo(order.info)
  const noteAvailable = hasNote(order)
  const activeOrder = isActiveOrder(order)

  return (
    <div data-testid="order-match-details" className="space-y-3">
      {view.match.manual && view.match.candidates.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-[11.5px] text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
          <span>Đang chọn thủ công (1/{view.match.candidates.length} đơn trùng tên)</span>
          <button
            type="button"
            onClick={onClearManualLink}
            className="font-semibold underline hover:no-underline cursor-pointer"
          >
            Đổi đơn
          </button>
        </div>
      )}

      {/* Prominent Deposit Confirmation CTA when in Chính + deposit > 0 */}
      {view.canConfirmDeposit && (!view.conversation.readOnly || view.conversation.previewVersion) && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50/85 p-2.5 dark:border-emerald-800 dark:bg-emerald-950/50">
          <div className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
            Đơn hợp lệ đã có cọc <strong>{order.depositText ?? formatVnd(order.deposit)}</strong> trên Sheets.
          </div>
          <Button
            variant="emerald"
            size="md"
            data-testid="btn-confirm-deposit"
            disabled={movingFolder}
            className="mt-2 w-full"
            onClick={onOpenDepositConfirm}
          >
            <Check className="h-3.5 w-3.5" />
            Xác nhận đã cọc, chuyển Chung
          </Button>
        </div>
      )}

      {/* Prominent Receive Time & Remaining Balance hero cards */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md border border-blue-200 bg-blue-50/70 p-2.5 dark:border-blue-900/80 dark:bg-blue-950/45">
          <div className="flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-300">
            <Clock className="h-3 w-3" />
            <span>Giờ nhận hoa</span>
          </div>
          <div
            data-testid="order-panel-receive-time"
            className="mt-0.5 text-[16px] font-bold tracking-tight tabular-nums text-slate-950 dark:text-white"
          >
            {order.receiveTime || '—'}
          </div>
          <div className="text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-400">
            {formatDateVi(order.receiveDate)}
          </div>
        </div>

        <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-900/80 dark:bg-amber-950/45">
          <div className="flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
            <Wallet className="h-3 w-3" />
            <span>Còn phải thu</span>
          </div>
          <div
            data-testid="order-panel-remaining"
            className="mt-0.5 text-[15px] font-bold tracking-tight tabular-nums text-amber-950 dark:text-amber-200"
          >
            {order.remainingText ?? formatVnd(order.remaining)}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-400">
            Cọc: <span className="font-medium tabular-nums">{order.depositText ?? formatVnd(order.deposit)}</span>
          </div>
        </div>
      </div>

      {/* Status & Flower Description */}
      <div className="space-y-2 rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">Tên khách đặt:</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {order.customerName}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">Tình trạng đơn:</span>
          <div className="flex items-center gap-1.5">
            {order.packed && <Badge tone="blue">Đã gói</Badge>}
            <Badge tone={statusTone(order.status)}>{order.status}</Badge>
          </div>
        </div>
        <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Mô tả mẫu hoa
          </div>
          <p className="mt-0.5 text-[12.5px] font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {order.description}
          </p>
        </div>
      </div>

      {/* Delivery & Recipient */}
      <div className="space-y-1.5 rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Truck className="h-3.5 w-3.5" />
            Giao nhận:
          </span>
          <Badge tone="slate">{order.shippingMethod || '—'}</Badge>
        </div>

        {recipient.name && (
          <div className="flex items-start gap-1.5 pt-1 text-slate-800 dark:text-slate-200">
            <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="font-medium">{recipient.name}</span>
          </div>
        )}
        {recipient.phone && (
          <div className="flex items-center gap-1.5 text-slate-800 tabular-nums dark:text-slate-200">
            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{recipient.phone}</span>
          </div>
        )}
        {recipient.address && (
          <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="leading-snug">{recipient.address}</span>
          </div>
        )}
        {!recipient.name && !recipient.phone && recipient.lines.length > 0 && (
          <div className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">
            {recipient.lines.join('\n')}
          </div>
        )}
      </div>

      {/* Payment Breakdown */}
      <div className="space-y-1.5 rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Giá hoa:</span>
          <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">
            {order.priceText ?? formatVnd(order.price)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Tiền ship:</span>
          <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">
            {order.shippingFeeText ?? formatVnd(order.shippingFee)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Tiền cọc:</span>
          <span className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
            {order.depositText ?? formatVnd(order.deposit)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 font-semibold dark:border-slate-800">
          <span className="text-slate-700 dark:text-slate-200">Số tiền còn lại:</span>
          <span className="tabular-nums text-slate-950 dark:text-white">
            {order.remainingText ?? formatVnd(order.remaining)}
          </span>
        </div>
      </div>

      {/* Note Summary */}
      <div className="rounded-md border border-slate-200 p-2.5 text-xs dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <StickyNote className="h-3.5 w-3.5" />
            Note:
          </span>
          {noteAvailable ? (
            <Badge tone="amber">{order.note}</Badge>
          ) : (
            <span className="font-medium text-slate-500 dark:text-slate-400">No</span>
          )}
        </div>
        {noteAvailable && order.noteContent && (
          <p className="mt-1.5 line-clamp-2 rounded bg-slate-50 px-2 py-1 text-[11.5px] text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
            {order.noteContent}
          </p>
        )}
      </div>

      {/* Contextual Action Buttons */}
      <div className="space-y-1.5 pt-0.5">
        {noteAvailable && (
          <Button
            variant="subtle"
            size="md"
            data-testid="inbox-view-note-btn"
            className="w-full"
            onClick={onOpenNote}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Xem nội dung Note
          </Button>
        )}

        <Button
          variant="outline"
          size="md"
          data-testid="inbox-view-in-orders-btn"
          className="w-full"
          onClick={onOpenInOrders}
        >
          <Package className="h-3.5 w-3.5" />
          Xem trong Đơn hàng
        </Button>

        {!activeOrder && (
          <Button
            variant="outline"
            size="md"
            data-testid="inbox-create-order-btn"
            className="w-full"
            onClick={onCreateNewOrder}
          >
            <Plus className="h-3.5 w-3.5" />
            Tạo đơn hàng mới
            <ExternalLink className="h-3 w-3 opacity-75" />
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          className="w-full text-slate-600 dark:text-slate-400"
          disabled={syncing}
          onClick={onSync}
        >
          <RefreshCw className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          Kiểm tra lại Google Sheets
        </Button>
      </div>
    </div>
  )
}
