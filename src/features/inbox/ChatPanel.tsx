import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import {
  ArrowRightLeft,
  Check,
  ExternalLink,
  Image as ImageIcon,
  MailOpen,
  MessageSquare,
  Paperclip,
  Send,
  Timer,
} from 'lucide-react'
import { toast } from 'sonner'
import type { InboxFolder, Message, OutgoingMessageInput } from '@/types'
import { FOLDER_SHORT_LABELS, GROUP_LABELS, type ConversationView } from '@/domain/classification'
import { Avatar, EmptyState } from '@/components/shared'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SimpleTooltip,
  Skeleton,
  Textarea,
} from '@/components/ui'
import { formatClock, formatDaySeparator, formatDurationShort, toISODate } from '@/utils/date'
import { getServices } from '@/services/registry'
import { cn } from '@/utils/cn'

const QUICK_REPLIES = [
  {
    label: 'Chào & tư vấn',
    text: 'Dạ shop chào bạn ạ. Bạn đang tìm mẫu hoa tặng dịp gì và tầm ngân sách khoảng bao nhiêu để shop gửi mẫu phù hợp nhé?',
  },
  {
    label: 'Báo ship & giờ giao',
    text: 'Dạ bạn cho shop xin địa chỉ nhận hoa, tên + SĐT người nhận và khung giờ giao để shop kiểm tra phí ship chính xác ạ.',
  },
  {
    label: 'Hướng dẫn cọc',
    text: 'Dạ để chốt đơn, bạn vui lòng chuyển khoản cọc trước khoảng 50% giá trị đơn hàng giúp shop nhé. Nhận được cọc shop sẽ lên đơn ngay ạ.',
  },
  {
    label: 'Đã nhận cọc',
    text: 'Dạ shop đã nhận được tiền cọc và hoàn tất lên đơn cho bạn rồi ạ. Shop sẽ chuẩn bị hoa tươi và giao đúng giờ hẹn!',
  },
  {
    label: 'Hậu mãi & bảo quản',
    text: 'Dạ cảm ơn bạn đã đặt hoa tại shop! Bạn châm thêm nước sạch mỗi ngày và để hoa nơi thoáng mát, tránh nắng trực tiếp để hoa tươi lâu hơn nhé.',
  },
]

const MOCK_ATTACHMENTS = [
  { name: 'Mẫu bó hồng đỏ', url: '/mock/bouquet-red.svg' },
  { name: 'Mẫu bó pastel', url: '/mock/bouquet-pastel.svg' },
  { name: 'Mẫu bó hướng dương', url: '/mock/bouquet-sunflower.svg' },
  { name: 'Biên lai xác nhận mẫu', url: '/mock/transfer-receipt.svg' },
]

const FOLDER_BADGE_TONE: Record<InboxFolder, 'blue' | 'emerald' | 'amber'> = {
  primary: 'blue',
  general: 'emerald',
  requests: 'amber',
}

type PendingFolderAction = 'accept' | 'to_general' | 'to_primary' | null

export function ChatPanel({
  view,
  messages,
  loadingMessages,
  sending, queued,
  moving,
  now,
  onSendMessage,
  onMarkAsUnread,
  onAcceptRequest,
  onMoveToGeneral,
  onMoveToPrimary,
}: {
  view: ConversationView | null
  messages: Message[]
  loadingMessages: boolean
  sending: boolean
  queued: boolean
  moving: boolean
  now: Date
  onSendMessage: (input: OutgoingMessageInput) => Promise<void>
  onMarkAsUnread: () => Promise<void>
  onAcceptRequest: () => Promise<void>
  onMoveToGeneral: () => Promise<void>
  onMoveToPrimary: () => Promise<void>
}) {
  const [draft, setDraft] = useState('')
  const [attachment,setAttachment]=useState<{name:string;url:string}|null>(null)
  const [attachOpen, setAttachOpen] = useState(false)
  const [previewImg, setPreviewImg] = useState<{ url: string; alt: string } | null>(null)
  const [folderDialog, setFolderDialog] = useState<PendingFolderAction>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const convId = view?.conversation.id
  const msgCount = messages.length

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [convId, msgCount])

  if (!view) {
    return (
      <section className="flex h-full min-w-0 flex-1 items-center justify-center bg-slate-50/50 dark:bg-slate-950">
        <EmptyState
          icon={<MessageSquare className="h-4 w-4" />}
          title="Chưa chọn hội thoại"
          description="Chọn một khách hàng ở danh sách bên trái để xem nội dung trao đổi và đơn hàng liên kết."
        />
      </section>
    )
  }

  const { conversation: conv, group, unansweredMinutes } = view
  if (conv.readOnly) {
    return (
      <section className="flex h-full min-w-0 flex-1 items-center justify-center bg-slate-50/50 dark:bg-slate-950">
        <EmptyState
          icon={<MessageSquare className="h-4 w-4" />}
          title="Chỉ xem trước hội thoại"
          description="Instagram không hiển thị mã hội thoại. Bạn có thể đối chiếu đơn ở đây và trả lời trực tiếp trong Chrome Agent."
        />
      </section>
    )
  }
  const isRequest = conv.folder === 'requests'

  const submitText = async () => {
    const trimmed = draft.trim()
    if ((!trimmed && !attachment) || sending || isRequest || loadingMessages) return
    setDraft('')
    try {
      await onSendMessage(attachment ? {image:attachment} : { text: trimmed })
      setAttachment(null)
      if(!getServices().isMock) toast.success('Đã xác minh tin gửi trên Instagram.')
    } catch (err) {
      const message=err instanceof Error ? err.message : 'Gửi tin nhắn thất bại.'
      if(message.includes('Chưa xác định')){
        setAttachment(null)
        toast.error(message,{duration:15000})
      }else{
        setDraft(trimmed)
        toast.error(message)
      }
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !e.repeat && !attachment) {
      e.preventDefault()
      void submitText()
    }
  }

  const sendMockImage = async (name: string, url: string) => {
    setAttachOpen(false)
    if (isRequest) return
    try {
      await onSendMessage({ image: { name, url } })
      toast.success(`Đã gửi hình ảnh "${name}" (mô phỏng).`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không gửi được hình ảnh.')
    }
  }

  const handleLocalFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if(!['image/png','image/jpeg'].includes(file.type)||file.size>3*1024*1024||draft.trim()) {
      toast.error('Chọn JPEG hoặc PNG tối đa 3 MB. Gửi văn bản riêng.')
      return
    }
    const reader=new FileReader()
    reader.onload=()=>setAttachment({name:file.name,url:String(reader.result)})
    reader.onerror=()=>toast.error('Không đọc được ảnh.')
    reader.readAsDataURL(file)
    setAttachOpen(false)
  }

  const handleOpenInstagram = async () => {
    await getServices().browserAgent.openThread(conv).catch(err=>toast.error(err.message))
    if (getServices().isMock) {
      toast.info(
        `Chế độ mô phỏng: khi kết nối Browser Agent, Chrome sẽ chuyển tới hội thoại của ${conv.displayName} (${conv.instagramUrl}).`,
      )
    }
  }

  const handleConfirmFolderAction = async () => {
    if (!folderDialog) return
    try {
      if (folderDialog === 'accept') {
        await onAcceptRequest()
        toast.success(`Đã chấp nhận hội thoại của ${conv.displayName} vào hộp thư Chính.`)
      } else if (folderDialog === 'to_general') {
        await onMoveToGeneral()
        toast.success(`Đã chuyển ${conv.displayName} từ Chính sang Chung.`)
      } else if (folderDialog === 'to_primary') {
        await onMoveToPrimary()
        toast.success(`Đã chuyển ${conv.displayName} từ Chung về Chính.`)
      }
      setFolderDialog(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không chuyển được hộp thư.')
    }
  }

  const dialogCopy =
    folderDialog === 'accept'
      ? {
          title: `Chấp nhận tin nhắn của ${conv.displayName}?`,
          description:
            'Hội thoại sẽ được chấp nhận từ mục Tin nhắn chờ / Spam vào hộp thư Chính trên Instagram để shop có thể trả lời khách.',
          confirmLabel: 'Chấp nhận vào Chính',
        }
      : folderDialog === 'to_general'
        ? {
            title: `Chuyển ${conv.displayName} sang hộp thư Chung?`,
            description:
              'Browser Agent sẽ chuyển hội thoại từ Chính sang Chung trên Instagram. Hộp thư Chung thường dành cho khách đã chốt đơn và xác nhận cọc.',
            confirmLabel: 'Chuyển sang Chung',
          }
        : {
            title: `Chuyển ${conv.displayName} về hộp thư Chính?`,
            description:
              'Browser Agent sẽ đưa hội thoại từ Chung quay lại hộp thư Chính trên Instagram để tiếp tục tư vấn hoặc xử lý.',
            confirmLabel: 'Chuyển về Chính',
          }

  return (
    <section
      aria-label="Nội dung hội thoại"
      data-testid="chat-panel"
      className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-950"
    >
      {/* Header */}
      <div className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={conv.displayName} src={conv.avatarUrl} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2
                data-testid="chat-customer-name"
                className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-slate-100"
              >
                {conv.displayName}
              </h2>
              <Badge
                data-testid="chat-folder-badge"
                tone={FOLDER_BADGE_TONE[conv.folder]}
              >
                Hộp thư: {FOLDER_SHORT_LABELS[conv.folder]}
              </Badge>
              <Badge tone="slate" className="hidden 2xl:inline-flex">
                {GROUP_LABELS[group]}
              </Badge>
              {conv.unread && <Badge tone="blue">Chưa đọc</Badge>}
            </div>
            {unansweredMinutes !== null && (
              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                <Timer className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  Đã xem nhưng chưa phản hồi {formatDurationShort(unansweredMinutes)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <SimpleTooltip
            content="Gọi chức năng Mark as unread gốc của Instagram qua Chrome Browser Agent"
            side="bottom"
          >
            <Button
              variant="outline"
              size="sm"
              data-testid="btn-mark-unread"
              disabled={conv.unread}
              onClick={() =>
                void onMarkAsUnread().then(() =>
                  toast.success(
                    `Đã đánh dấu chưa đọc hội thoại của ${conv.displayName}. Thao tác này không thu hồi trạng thái đã xem.`,
                  ),
                ).catch(err=>toast.error(err.message))
              }
            >
              <MailOpen className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Đánh dấu chưa đọc</span>
              <span className="hidden lg:inline 2xl:hidden">Chưa đọc</span>
            </Button>
          </SimpleTooltip>

          {conv.folder === 'requests' && (
            <Button
              variant="primary"
              size="sm"
              data-testid="btn-accept-request"
              disabled={moving}
              onClick={() => setFolderDialog('accept')}
            >
              <Check className="h-3.5 w-3.5" />
              Chấp nhận vào Chính
            </Button>
          )}

          {conv.folder === 'primary' && (
            <Button
              variant="outline"
              size="sm"
              data-testid="btn-move-to-general"
              disabled={moving}
              onClick={() => setFolderDialog('to_general')}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Chuyển sang</span> Chung
            </Button>
          )}

          {conv.folder === 'general' && (
            <Button
              variant="outline"
              size="sm"
              data-testid="btn-move-to-primary"
              disabled={moving}
              onClick={() => setFolderDialog('to_primary')}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Chuyển về</span> Chính
            </Button>
          )}

          <SimpleTooltip content="Mở hội thoại trực tiếp trên tab Instagram Chrome" side="bottom">
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="btn-open-instagram"
              aria-label="Mở hội thoại trên Instagram"
              onClick={() => void handleOpenInstagram()}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Request banner */}
      {isRequest && (
        <div
          data-testid="request-banner"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <span>
            Tin nhắn đang nằm trong <strong>Tin nhắn chờ / Spam</strong>. Cần chấp nhận vào hộp thư
            Chính trước khi gửi phản hồi.
          </span>
          <Button
            variant="primary"
            size="xs"
            disabled={moving}
            onClick={() => setFolderDialog('accept')}
          >
            Chấp nhận ngay
          </Button>
        </div>
      )}

      {/* Messages scroll area */}
      <div
        ref={listRef}
        data-testid="chat-messages-scroll"
        className="flex-1 min-h-0 overflow-y-auto bg-slate-50/60 px-4 py-3 dark:bg-slate-950"
      >
        {loadingMessages ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-10 w-56 rounded-lg" />
            <Skeleton className="ml-auto h-10 w-64 rounded-lg" />
            <Skeleton className="h-14 w-60 rounded-lg" />
          </div>
        ) : messages.length === 0 ? (
          <EmptyState
            title="Chưa có tin nhắn"
            description="Nội dung hội thoại sẽ xuất hiện tại đây khi đồng bộ từ Instagram."
          />
        ) : (
          <div className="space-y-2.5">
            {messages.map((msg, idx) => {
              const prev = messages[idx - 1]
              const showDay =
                !!msg.sentAt && (!prev || !prev.sentAt || toISODate(new Date(prev.sentAt)) !== toISODate(new Date(msg.sentAt)))
              const outgoing = msg.direction === 'outgoing'

              return (
                <div key={msg.id}>
                  {showDay && (
                    <div className="my-2.5 flex items-center justify-center">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                        {formatDaySeparator(msg.sentAt, now)}
                      </span>
                    </div>
                  )}

                  <div
                    data-testid={`chat-message-${msg.direction}`}
                    className={cn(
                      'flex flex-col',
                      outgoing ? 'items-end' : 'items-start',
                    )}
                  >
                    {msg.kind === 'image' && msg.imageUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImg({
                            url: msg.imageUrl!,
                            alt: msg.imageAlt || 'Hình ảnh đính kèm',
                          })
                        }
                        className="group overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs transition hover:border-blue-400 cursor-pointer dark:border-slate-700 dark:bg-slate-900"
                      >
                        <img
                          src={msg.imageUrl}
                          alt={msg.imageAlt || 'Hình ảnh tin nhắn'}
                          className="max-h-48 w-auto max-w-[240px] object-cover"
                        />
                        {msg.imageAlt && (
                          <div className="border-t border-slate-100 px-2.5 py-1 text-left text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                            {msg.imageAlt}
                          </div>
                        )}
                      </button>
                    ) : (
                      <div
                        className={cn(
                          'max-w-[78%] rounded-lg px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-2xs',
                          outgoing
                            ? 'bg-blue-700 text-white dark:bg-blue-600'
                            : 'border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100',
                        )}
                      >
                        {msg.text}
                      </div>
                    )}
                    <span className="mt-0.5 px-1 text-[10.5px] text-slate-400 tabular-nums dark:text-slate-500">
                      {outgoing ? 'Shop • ' : ''}
                      {msg.status==='unknown' ? 'Chưa xác định • ' : msg.status==='failed' ? 'Gửi thất bại • ' : ''}
                      {msg.sentAt ? formatClock(msg.sentAt) : '—'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick replies + Composer */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        {!isRequest && (
          <div className="mb-1.5 flex items-center gap-1 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Mẫu nhanh:
            </span>
            {QUICK_REPLIES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setDraft((cur) => (cur.trim() ? `${cur.trimEnd()}\n${tpl.text}` : tpl.text))
                  textareaRef.current?.focus()
                }}
                className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-blue-700 dark:hover:text-blue-300"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            className="hidden"
            onChange={handleLocalFile}
          />
          <Popover open={attachOpen} onOpenChange={setAttachOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                disabled={isRequest || sending}
                data-testid="btn-attach-image"
                aria-label="Đính kèm hình ảnh"
              >
                <Paperclip className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-64 p-2">
              {getServices().isMock && <><div className="mb-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                Gửi hình ảnh (mô phỏng)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MOCK_ATTACHMENTS.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => void sendMockImage(item.name, item.url)}
                    className="flex flex-col items-center gap-1 rounded border border-slate-200 p-1.5 text-center text-[11px] hover:border-blue-500 hover:bg-blue-50/40 cursor-pointer dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <img src={item.url} alt={item.name} className="h-12 w-full rounded object-cover" />
                    <span className="line-clamp-1 font-medium">{item.name}</span>
                  </button>
                ))}
              </div></>}
              <Button
                variant="subtle"
                size="sm"
                className="mt-2 w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Chọn tệp ảnh từ máy tính...
              </Button>
            </PopoverContent>
          </Popover>

          {attachment && <Button variant="outline" size="sm" onClick={()=>setAttachment(null)}>Bỏ ảnh {attachment.name.slice(0,20)}</Button>}
          <Textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            disabled={isRequest || !!attachment || sending || loadingMessages}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            data-testid="chat-composer-input"
            placeholder={
              isRequest
                ? 'Chấp nhận tin nhắn chờ vào Chính để trả lời khách...'
                : 'Nhập tin nhắn... (Enter để gửi, Shift + Enter để xuống dòng)'
            }
            className="min-h-[38px] max-h-28 flex-1 resize-none py-1.5 text-[13px]"
          />

          <Button
            variant="primary"
            size="md"
            disabled={isRequest || sending || loadingMessages || (!draft.trim() && !attachment)}
            data-testid="chat-send-btn"
            onClick={() => void submitText()}
            className="h-[38px] px-3.5"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{queued ? 'Chờ gửi' : sending ? 'Đang gửi' : 'Gửi'}</span>
          </Button>
        </div>
      </div>

      {/* Folder transition confirmation dialog */}
      <ConfirmDialog
        open={folderDialog !== null}
        onOpenChange={(open) => !open && setFolderDialog(null)}
        title={dialogCopy.title}
        description={dialogCopy.description}
        confirmLabel={dialogCopy.confirmLabel}
        loading={moving}
        onConfirm={handleConfirmFolderAction}
      />

      {/* Image preview modal */}
      <Dialog open={previewImg !== null} onOpenChange={(o) => !o && setPreviewImg(null)}>
        <DialogContent title={previewImg?.alt ?? 'Xem hình ảnh'} className="max-w-lg">
          {previewImg && (
            <img
              src={previewImg.url}
              alt={previewImg.alt}
              className="mx-auto max-h-[70vh] rounded border border-slate-200 object-contain dark:border-slate-700"
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
