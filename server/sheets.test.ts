// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { GoogleGrid } from './google'
import { Sheets } from './sheets'
import { EXPECTED_HEADERS } from '@/domain/sheetMapping'
import { createDefaultSettings } from '@/domain/settingsRules'

const config = createDefaultSettings().sheets
const formatted = (formattedValue: string) => ({ formattedValue })
function fixture() {
  const b = {
    formattedValue: 'FALSE',
    dataValidation: { condition: { type: 'BOOLEAN' } },
    effectiveValue: { boolValue: false },
  }
  const d = {
    formattedValue: 'Mới',
    dataValidation: { condition: { type: 'ONE_OF_LIST', values: [{ userEnteredValue: 'Đã giao' }] } },
  }
  const row = {
    values: [
      formatted('01/01/2027'),
      b,
      {},
      d,
      {},
      formatted('A'),
      {},
      formatted('Test'),
      {},
      formatted('01/01/2027'),
      formatted('09h30'),
      {},
      {},
      {},
      {},
      {},
      formatted('100.000'),
      { formattedValue: '200.000 ₫', userEnteredValue: { formulaValue: '=M3-Q3' } },
    ],
  }
  const rows = [{ values: Object.values(EXPECTED_HEADERS).map(formatted) }, row]
  const sheet = {
    properties: { title: config.tabName },
    data: [{ startRow: 1, rowData: rows }],
    merges: [{ startRowIndex: 2, endRowIndex: 4, startColumnIndex: 0, endColumnIndex: 1 }],
  }
  const read = vi.fn(async () => ({ sheets: [sheet] }))
  const write = vi.fn(async (_cfg: typeof config, _address: string, value: string | boolean) => {
    if (typeof value === 'boolean') b.effectiveValue.boolValue = value
    else d.formattedValue = value
  })
  const service = new Sheets({ read, write }, config, vi.fn())
  return { service, rows, sheet, read, write, b, d, row }
}
it('keeps formatted currency independent of raw numeric values and the R formula', async () => {
  const { service, row } = fixture()
  Object.assign(row.values[12], { formattedValue: '380.000', effectiveValue: { numberValue: 380 } })
  Object.assign(row.values[15], { formattedValue: '25.000', effectiveValue: { numberValue: 25000 } })
  Object.assign(row.values[16], { formattedValue: '200.000', effectiveValue: { numberValue: 200 } })
  await service.sync()
  expect(service.orders[0]).toMatchObject({
    price: 380, priceText: '380.000', shippingFee: 25000, shippingFeeText: '25.000',
    deposit: 200, depositText: '200.000', remainingText: '200.000 ₫',
  })
})
it('accepts the short header template only at the verified column positions', async () => {
  const { service, rows } = fixture()
  for (const [column, label] of Object.entries({
    H: 'Tên',
    J: 'Ngày',
    K: 'Giờ',
    T: 'Nội dung',
    V: 'vốn (Phụ kiện)',
    W: 'Vốn (Hoa)',
  })) {
    rows[0].values[column.charCodeAt(0) - 65] = formatted(label)
  }
  await service.sync()
  expect(service.orders[0].customerName).toBe('Test')
  rows[0].values[7] = formatted('Thông tin')
  await expect(service.sync()).rejects.toThrow('cột H')
})
it('rechecks a unique active order and its deposit without editing the sheet', async () => {
  const { service, row, rows, write } = fixture()
  const c = {
    id: '123',
    displayName: 'Test',
    folder: 'primary',
    unread: false,
    lastMessageAt: '',
    lastMessagePreview: '',
    lastMessageDirection: 'unknown',
    instagramUrl: '',
  } as const
  await service.sync()
  const version = service.orders[0].version!
  await service.confirm(c, { id: 'code:A', version })
  await expect(service.confirm({ ...c, displayName: 'Tést' }, { id: 'code:A', version })).rejects.toThrow()
  const second = structuredClone(row)
  second.values[5] = formatted('B')
  rows.push(second)
  await expect(service.confirm(c, { id: 'code:A', version })).rejects.toThrow()
  rows.pop()
  Object.assign(row.values[16], formatted('0'))
  await expect(service.confirm(c, { id: 'code:A', version })).rejects.toThrow()
  expect(write).not.toHaveBeenCalled()
})
it('coalesces sync, maps A:W and resolves shifted codes before single B/D writes', async () => {
  const { service, rows, read, write } = fixture()
  await Promise.all([service.sync(), service.sync()])
  expect(read).toHaveBeenCalledTimes(1)
  const order = service.orders[0]
  expect(order).toMatchObject({ remaining: 200000, deposit: 100000, receiveTime: '09:30', packed: false })
  rows.splice(1, 0, { values: [] })
  const packed = await service.update({ id: order.id, version: order.version!, field: 'packed', value: true })
  expect(write).toHaveBeenCalledWith(config, "'T12_26'!B4", true)
  await service.update({ id: packed.id, version: packed.version!, field: 'status', value: 'Đã giao' })
  expect(write).toHaveBeenLastCalledWith(config, "'T12_26'!D4", 'Đã giao')
  expect(read).toHaveBeenCalledTimes(5)
})
it.each(['duplicate', 'header', 'tab', 'formula', 'invalid', 'deleted', 'changed', 'merged', 'no-rule'])(
  'blocks %s',
  async (mode) => {
    const { service, rows, write, sheet, row, d } = fixture()
    await service.sync()
    const order = service.orders[0]
    if (mode === 'duplicate') rows.push(row)
    if (mode === 'header') rows[0].values[7] = formatted('X')
    if (mode === 'tab') sheet.properties.title = 'Other'
    if (mode === 'formula') Object.assign(d, { userEnteredValue: { formulaValue: '=A1' } })
    if (mode === 'changed') d.formattedValue = 'Đã giao'
    if (mode === 'merged') sheet.merges[0].endColumnIndex = 4
    if (mode === 'deleted') rows.pop()
    if (mode === 'no-rule') d.dataValidation.condition.type = 'ONE_OF_RANGE'
    await expect(
      service.update({
        id: order.id,
        version: order.version!,
        field: 'status',
        value: mode === 'invalid' ? 'X' : 'Đã giao',
      }),
    ).rejects.toThrow()
    expect(write).not.toHaveBeenCalled()
  },
)
it('keeps stale cache but blocks edits after unknown result', async () => {
  const { service, write } = fixture()
  await service.sync()
  write.mockRejectedValueOnce(new Error())
  const input = { id: 'code:A', version: service.orders[0].version!, field: 'packed', value: true } as const
  await expect(service.update(input)).rejects.toThrow('Chưa xác minh')
  await expect(service.update(input)).rejects.toThrow('đồng bộ')
  expect(write).toHaveBeenCalledTimes(1)
  expect(service.orders).toHaveLength(1)
})
it('runs a fresh manual read after an older sync and preserves the latest good snapshot on failure', async () => {
  const { service, read, rows, row, sheet } = fixture()
  const old = structuredClone(sheet)
  let resume!: () => void
  const gate = new Promise<void>(resolve => { resume = resolve })
  read.mockImplementationOnce(async () => { await gate; return { sheets: [old] } })
  const started = service.sync()
  const manual = service.sync(true)
  const duplicate = service.sync(true)
  expect(read).toHaveBeenCalledTimes(1)
  const added = structuredClone(row)
  added.values[5] = formatted('B')
  rows.push({ values: [] }, added)
  resume()
  await Promise.all([started, manual, duplicate])
  expect(read).toHaveBeenCalledTimes(2)
  expect(service.orders.map(o => o.rowNumber)).toEqual([3, 5])
  const good = service.snapshot
  read.mockRejectedValueOnce(Error('offline'))
  await expect(service.sync(true)).rejects.toThrow()
  expect(service.snapshot.revision).toBeGreaterThan(good.revision)
  expect(service.snapshot.state.status).toBe('error')
  expect(service.snapshot.orders).toEqual(good.orders)
  expect(service.snapshot.syncedAt).toBe(good.syncedAt)
})

it('only retries reads and refuses arbitrary ranges', async () => {
  const token = vi.fn(async () => 'test')
  const http = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
  const grid = new GoogleGrid(token, http, 0)
  await grid.read(config)
  expect(token).toHaveBeenCalledWith(true)
  for (const address of ['A3', 'E3', 'R3', 'B1', 'D3:D4', 'B3!D4'])
    await expect(grid.write(config, "'T12_26'!" + address, true)).rejects.toThrow()
  await expect(grid.write(config, "'T12_26'!B3", true)).rejects.toThrow()
  expect(http).toHaveBeenCalledTimes(4)
})
