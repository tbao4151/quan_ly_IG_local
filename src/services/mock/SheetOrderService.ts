import type { Order, OrderStatus } from '@/types'
import type { GoogleSheetsService, OrderService } from '../interfaces'
import { mapSheetRows, COLUMN_MAP } from '@/domain/sheetMapping'
import { nowIso } from '@/utils/clock'

/**
 * Order service on top of a GoogleSheetsService. This class is transport-agnostic and
 * can be reused by the real implementation (only the sheets adapter changes).
 */
export class SheetOrderService implements OrderService {
  private cache: Order[] = []

  constructor(private readonly sheets: GoogleSheetsService) {}

  async listOrders(): Promise<Order[]> {
    const rows = await this.sheets.readRows()
    this.cache = mapSheetRows(rows)
    return this.cache.map((o) => ({ ...o }))
  }

  async sync(): Promise<{ orders: Order[]; syncedAt: string }> {
    const orders = await this.listOrders()
    return { orders, syncedAt: this.sheets.getLastSyncAt() ?? nowIso() }
  }

  getStatusOptions(): Promise<OrderStatus[]> {
    return this.sheets.readStatusOptions()
  }

  private find(orderId: string): Order {
    const order = this.cache.find((o) => o.id === orderId)
    if (!order) throw new Error('Không tìm thấy đơn hàng. Hãy đồng bộ lại Google Sheets.')
    return order
  }

  async updateStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const order = this.find(orderId)
    await this.sheets.writeCell(order.rowNumber, COLUMN_MAP.status, status)
    order.status = status
    return { ...order }
  }

  async setPacked(orderId: string, packed: boolean): Promise<Order> {
    const order = this.find(orderId)
    await this.sheets.writeCell(order.rowNumber, COLUMN_MAP.packed, packed)
    order.packed = packed
    return { ...order }
  }
}
