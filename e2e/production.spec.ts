import { test, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { application } from '../server/application'
import { EXPECTED_HEADERS } from '../src/domain/sheetMapping'
import { DEFAULT_SHEETS_CONFIG } from '../src/domain/settingsRules'

test('production build, loopback session, verified writes, stale data and reconnect after restart', async ({
  page,
}) => {
  test.setTimeout(60000)
  const directory = mkdtempSync(join(tmpdir(), 'flower-e2e-'))
  mkdirSync(join(directory, 'config'))
  writeFileSync(join(directory, 'config', 'initial.json'), JSON.stringify(DEFAULT_SHEETS_CONFIG))
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const cell = (formattedValue: string) => ({ formattedValue })
  const packed = { effectiveValue: { boolValue: false }, dataValidation: { condition: { type: 'BOOLEAN' } } }
  const status = {
    formattedValue: 'Chưa làm',
    dataValidation: { condition: { type: 'ONE_OF_LIST', values: [{ userEnteredValue: 'Đã giao' }] } },
  }
  const text = '<img src=x onerror="window.UNSAFE=true">'
  const rows = [
    { values: Object.values(EXPECTED_HEADERS).map(cell) },
    {
      values: [
        cell(today),
        packed,
        {},
        status,
        {},
        cell('TEST'),
        {},
        cell('Test'),
        {},
        cell(today),
        cell('09:30'),
        {},
        {},
        {},
        {},
        {},
        {},
        cell('250.000 ₫'),
        cell('Thiệp'),
        cell(text),
      ],
    },
  ]
  let offline = false,
    reads = 0
  const writes: string[] = []
  const grid = {
    read: async () => {
      reads++
      if (offline) throw Error('private')
      return {
        sheets: [{ properties: { title: DEFAULT_SHEETS_CONFIG.tabName }, data: [{ startRow: 1, rowData: rows }] }],
      }
    },
    write: async (_cfg: unknown, address: string, value: boolean | string) => {
      writes.push(address)
      if (typeof value === 'boolean') packed.effectiveValue.boolValue = value
      else status.formattedValue = value
    },
  }
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const port = 5294
  const boot = async () => {
    // Start only the HTTP and SQLite layers. Never start the live browser lifecycle.
    const service = application({ directory, port, control: randomUUID(), root: 'dist', grid, log: () => {} })
    await service.app.listen({ port, host: '127.0.0.1' })
    await service.sheets.sync()
    return service
  }
  let service = await boot()
  try {
    await page.goto('http://127.0.0.1:' + port)
    await expect(page.getByTestId('screen-inbox')).toBeVisible()
    await expect(page.getByText('Bản mô phỏng')).toHaveCount(0)
    await expect(page.getByTestId('conv-item-c03')).toHaveCount(0)
    await page.getByTestId('nav-orders').click()
    const box = page.getByTestId('order-packed-code:TEST')
    await expect(box).toBeVisible()
    const began = performance.now()
    await box.click()
    await expect(box).toHaveAttribute('aria-checked', 'true')
    test
      .info()
      .annotations.push({
        type: 'order-fixture',
        description: JSON.stringify({ ms: performance.now() - began, reads }),
      })
    const select = page.getByTestId('order-status-code:TEST')
    await select.click()
    await page.getByRole('option', { name: 'Đã giao' }).click()
    await expect(select).toHaveText('Đã giao')
    expect(writes).toEqual(["'T12_26'!B3", "'T12_26'!D3"])
    expect(reads).toBe(5)
    await page.locator('[data-testid^=order-note-btn-]').click()
    await expect(page.getByTestId('note-modal-content')).toHaveText(text)
    await expect(page.getByTestId('note-modal-content').locator('img')).toHaveCount(0)
    await page.keyboard.press('Escape')
    offline = true
    await expect(service.sheets.sync()).rejects.toThrow()
    await expect(box).toBeDisabled()
    await expect(page.getByText(/Dữ liệu cũ, chỉ đọc/)).toBeVisible()
    offline = false
    await service.sheets.sync()
    await expect(box).toBeEnabled()
    await page.getByTestId('nav-notifications').click()
    await expect(page.getByTestId('screen-notifications')).toBeVisible()
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('input-sheet-tab')).toHaveValue('T12_26')
    await page.getByTestId('input-unanswered-minutes').fill('9')
    await page.getByTestId('settings-save-btn').click()
    await expect.poll(() => service.snapshot().settings.reminders.unansweredMinutes).toBe(9)
    await service.stop()
    await expect(page.getByText(/Mất kết nối backend/).first()).toBeVisible()
    service = await boot()
    await expect(page.getByText(/Đã đọc Google Sheets/).first()).toBeVisible({ timeout: 12000 })
    await page.reload()
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('input-unanswered-minutes')).toHaveValue('9')
    expect(errors).toEqual([])
  } finally {
    await service.stop()
  }
})
