import type { OrderStatus, SheetRow, SheetsConnectionState, SheetsSettings } from '@/types'
import type { GoogleSheetsService } from '../interfaces'
import { createMockSheetRows, MOCK_STATUS_OPTIONS } from '@/mocks/dataset'
import { getNow, nowIso } from '@/utils/clock'
import { clone, delay } from './latency'

/**
 * In-memory mock of the Google Sheets tab. Data is regenerated on every page load.
 * It never reports a real "connected" state: connection tests return `mock`.
 */
export class MockGoogleSheetsService implements GoogleSheetsService {
  private rows: SheetRow[]
  private lastSyncAt: string | null = null
  /** Demo flag: makes the next read fail to preview the error state. */
  failNextRead = false

  constructor(now: Date = getNow()) {
    this.rows = createMockSheetRows(now)
  }

  async testConnection(config: SheetsSettings): Promise<SheetsConnectionState> {
    await delay(null, 700)
    if (!config.sheetUrl.trim()) {
      return { status: 'not_configured', message: 'Chưa nhập đường dẫn Google Sheets.', checkedAt: nowIso() }
    }
    return {
      status: 'mock',
      message: 'Cấu hình hợp lệ về định dạng. Đang dùng dữ liệu mô phỏng — chưa kết nối Google Sheets thật.',
      checkedAt: nowIso(),
    }
  }

  async readRows(): Promise<SheetRow[]> {
    await delay(null, 450)
    if (this.failNextRead) {
      this.failNextRead = false
      throw new Error('Không đọc được dữ liệu Google Sheets (mô phỏng lỗi mạng).')
    }
    this.lastSyncAt = nowIso()
    return clone(this.rows)
  }

  async writeCell(rowNumber: number, column: 'B' | 'D', value: string | boolean): Promise<void> {
    const row = this.rows.find((r) => r.rowNumber === rowNumber)
    if (!row) throw new Error(`Không tìm thấy dòng ${rowNumber} trên Google Sheets.`)
    row.cells[column] = value
    await delay(null, 180)
  }

  async readStatusOptions(): Promise<OrderStatus[]> {
    return delay([...MOCK_STATUS_OPTIONS])
  }

  getLastSyncAt(): string | null {
    return this.lastSyncAt
  }

  demoFailNextRead(): void {
    this.failNextRead = true
  }
}
