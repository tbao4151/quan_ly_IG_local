import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { mapSheetRows, cellAddress, validateHeaders } from '@/domain/sheetMapping'
import { buildConversationView } from '@/domain/classification'
import type { Conversation, SheetRow, SheetsSettings, SheetsConnectionState, Order } from '@/types'
import { ensure, hash, iso, safeMessage, SafeError, changeSchema, type Change, type Publish } from './core'
import type { GoogleGrid } from './google'

const condition = z.object({
  type: z.string(),
  values: z.array(z.object({ userEnteredValue: z.string().max(150).optional() })).optional(),
})
const cell = z.object({
  formattedValue: z.string().max(50000).optional(),
  effectiveValue: z
    .object({
      numberValue: z.number().optional(),
      boolValue: z.boolean().optional(),
      errorValue: z.unknown().optional(),
    })
    .optional(),
  userEnteredValue: z.object({ formulaValue: z.string().optional() }).optional(),
  dataValidation: z.object({ condition }).optional(),
})
const grid = z.object({
  properties: z.object({ title: z.string() }),
  merges: z
    .array(
      z.object({
        startRowIndex: z.int().default(0),
        endRowIndex: z.int(),
        startColumnIndex: z.int().default(0),
        endColumnIndex: z.int(),
      }),
    )
    .default([]),
  data: z
    .array(
      z.object({
        startRow: z.literal(1),
        rowData: z.array(z.object({ values: z.array(cell).max(23).default([]) })).min(1),
      }),
    )
    .length(1),
})
function parse(raw: unknown, config: SheetsSettings) {
  const result = z.object({ sheets: z.array(grid).length(1) }).safeParse(raw)
  ensure(result.success, 'Không nhận diện được dữ liệu A2:W. Kiểm tra tab và kiểu ô.')
  const sheet = result.data.sheets[0]
  ensure(sheet.properties.title === config.tabName, 'Sai tab Google Sheets.')
  const rows: SheetRow[] = sheet.data[0].rowData.map(({ values }, i) => ({
    rowNumber: i + 2,
    cells: Object.fromEntries(
      values.map((c, index) => {
        const col = String.fromCharCode(65 + index)
        const numeric = 'AJKMNPQRVW'.includes(col)
        return [
          col,
          (i && numeric ? c.effectiveValue?.numberValue : undefined) ??
            (col === 'B' ? c.effectiveValue?.boolValue : undefined) ??
            c.formattedValue ??
            null,
        ]
      }),
    ),
  }))
  const bad = validateHeaders(rows[0].cells)
  ensure(!bad.length, 'Sai tiêu đề dòng 2 ở cột ' + bad.join(', ') + '.')
  const orders = mapSheetRows(rows)
  const options = new Set<string>(),
    codes = new Set<string>()
  for (const o of orders) {
    ensure(!o.code || !codes.has(o.code), 'Mã đơn trùng. Kiểm tra cột F trước khi đồng bộ.')
    if (o.code) codes.add(o.code)
    const cells = sheet.data[0].rowData[o.rowNumber - 2].values
    const allowed = (idx: number) =>
      !cells[idx]?.userEnteredValue?.formulaValue &&
      !cells[idx]?.effectiveValue?.errorValue &&
      !sheet.merges.some(
        (m) =>
          m.startRowIndex < o.rowNumber &&
          m.endRowIndex >= o.rowNumber &&
          m.startColumnIndex <= idx &&
          idx < m.endColumnIndex,
      )
    const d = cells[3]?.dataValidation?.condition,
      b = cells[1]?.dataValidation?.condition
    const statuses =
      d?.type === 'ONE_OF_LIST' && allowed(3)
        ? (d.values ?? []).flatMap((v) => {
            const s = v.userEnteredValue
            return s && s.trim() === s && !s.startsWith('=') ? [s] : []
          })
        : []
    for (const s of statuses) options.add(s)
    o.allowedStatuses = statuses
    o.canPack =
      b?.type === 'BOOLEAN' &&
      !b.values?.length &&
      allowed(1) &&
      (cells[1]?.effectiveValue?.boolValue !== undefined || !cells[1]?.formattedValue)
    o.priceText = cells[12]?.formattedValue
    o.shippingFeeText = cells[15]?.formattedValue
    o.depositText = cells[16]?.formattedValue
    o.remainingText = cells[17]?.formattedValue
    if (!cells[9]?.formattedValue && cells[9]?.effectiveValue?.numberValue === undefined) o.receiveDate = ''
    if (o.code && o.code.length <= 140 && !cells[5]?.effectiveValue?.errorValue) {
      o.version = hash([config.sheetUrl, config.tabName, { ...o, rowNumber: 0 }])
    }
  }
  return { orders, statusOptions: [...options] }
}

export class Sheets {
  orders: Order[] = []
  statusOptions: string[] = []
  state: SheetsConnectionState = { status: 'idle' }
  syncedAt: string | null = null
  private readonly epoch = randomUUID()
  private revision = 0
  private queued = false
  private syncing?: Promise<void>
  private busy = false
  constructor(
    private grid: Pick<GoogleGrid, 'read' | 'write'>,
    public config: SheetsSettings,
    private publish: Publish,
  ) {}
  get fresh() {
    return this.state.status === 'connected' && !!this.syncedAt && Date.now() - Date.parse(this.syncedAt) < 90000
  }
  get snapshot() {
    return { epoch: this.epoch, revision: this.revision,
      orders: this.orders, statusOptions: this.statusOptions, state: this.state, syncedAt: this.syncedAt }
  }
  get locked() {
    return !!this.syncing || this.busy
  }
  reset(config: SheetsSettings) {
    ensure(!this.locked, 'Đang đồng bộ. Vui lòng chờ.')
    this.config = config
    this.syncedAt = null
    this.orders = []
    this.statusOptions = []
    this.state = { status: 'idle' }
    this.changed()
  }
  async test(config: SheetsSettings) {
    ensure(!this.locked, 'Đang đồng bộ.')
    this.busy = true
    try {
      parse(await this.grid.read(config), config)
      return { status: 'connected', checkedAt: iso(), message: 'Đã kiểm tra tiêu đề và quyền đọc.' }
    } finally {
      this.busy = false
    }
  }
  private changed() {
    this.revision++
    this.publish('orders.synced')
  }
  sync(manual = false) {
    const running = this.syncing
    if (running && (!manual || this.queued)) return running
    ensure(!this.busy, 'Đang xử lý đơn hàng.')
    // A manual request during an older read must see a new read, even after failure.
    this.queued = !!running
    const read = () => {
      this.queued = false
      return this.read()
    }
    const next = (running ? running.then(read, read) : read()).finally(() => {
      if (this.syncing === next) this.syncing = undefined
    })
    this.syncing = next
    return next
  }
  private async read() {
    try {
      const result = parse(await this.grid.read(this.config), this.config)
      Object.assign(this, result)
      this.syncedAt = iso()
      this.state = { status: 'connected', checkedAt: this.syncedAt, message: 'Đã đọc Google Sheets.' }
    } catch (err) {
      this.state = {
        status: this.config.sheetUrl ? 'error' : 'not_configured',
        message: safeMessage(err),
        checkedAt: iso(),
      }
      throw err
    } finally {
      this.changed()
    }
  }
  private find(id: string, version?: string) {
    const order = this.orders.find((o) => o.id === id)
    ensure(
      order?.version && (!version || order.version === version),
      'Đơn đã thay đổi hoặc thiếu mã. Đồng bộ và kiểm tra lại.',
    )
    return order
  }
  async confirm(conv: Conversation, order: { id: string; version: string }) {
    ensure(this.fresh && !this.locked, 'Cần đồng bộ Sheets trước khi xác nhận cọc.')
    await this.sync()
    const current = this.find(order.id, order.version)
    const view = buildConversationView(conv, this.orders, {}, new Date(), 5)
    ensure(view.canConfirmDeposit && view.match.order === current, 'Không còn khớp duy nhất một đơn có cọc.')
  }
  async update(input: Change) {
    const { id, version, field, value } = changeSchema.parse(input)
    ensure(!this.locked && this.fresh, 'Cần đồng bộ Google Sheets trước khi sửa.')
    this.busy = true
    try {
      await this.read()
      const before = this.find(id, version)
      ensure(
        field === 'packed'
          ? before.canPack && typeof value === 'boolean'
          : typeof value === 'string' && before.allowedStatuses?.includes(value),
        'Ô bị khóa hoặc giá trị ngoài danh sách cho phép.',
      )
      if (before[field] === value) return before
      try {
        await this.grid.write(this.config, cellAddress(this.config.tabName, field, before.rowNumber), value)
        await this.read()
        const after = this.find(id)
        ensure(
          after.rowNumber === before.rowNumber &&
            after.customerName === before.customerName &&
            after[field] === value,
        )
        return after
      } catch {
        const error = new SafeError('Chưa xác minh được kết quả ghi. Kiểm tra Sheets trước khi cập nhật tiếp.')
        this.state = { status: 'error', message: error.message, checkedAt: iso() }
        this.changed()
        throw error
      }
    } finally {
      this.busy = false
    }
  }
}
