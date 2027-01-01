import { ExternalLink, Settings } from 'lucide-react'
import { Button, Dialog, DialogContent } from '@/components/ui'

export function AppsScriptPromptDialog({
  open,
  onOpenChange,
  onGoToSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGoToSettings: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Chưa cấu hình đường dẫn Tạo đơn hàng"
        description="Đơn hàng mới được tạo trực tiếp qua Google Apps Script Web App của cửa hàng."
      >
        <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          Vui lòng vào <strong>Cài đặt &rarr; Google Sheets</strong> và nhập{' '}
          <strong>Đường dẫn Google Apps Script tạo đơn hàng</strong> để mở nhanh biểu mẫu tạo đơn từ
          Hộp thư và Đơn hàng.
        </p>
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button variant="outline" size="md" onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          <Button variant="primary" size="md" onClick={onGoToSettings}>
            <Settings className="h-3.5 w-3.5" />
            Mở Cài đặt
            <ExternalLink className="h-3 w-3 opacity-75" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
