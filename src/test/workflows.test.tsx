import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/app/App'
import { createMockServices } from '@/services/mock'
import { setServices } from '@/services/registry'
import {
  useAgentStore,
  useInboxStore,
  useNavigationStore,
  useNotificationsStore,
  useOrdersStore,
  useSettingsStore,
} from '@/stores'
import { ORDER_TABLE_COLUMNS } from '@/domain/orderRules'
import { DEFAULT_SHEETS_CONFIG } from '@/domain/settingsRules'

const FIXED_NOW = new Date('2027-01-01T10:00:00+07:00')

function resetAllStores() {
  localStorage.clear()
  const services = createMockServices(FIXED_NOW)
  setServices(services)
  useNavigationStore.getState().resetLayoutState()
  useSettingsStore.getState().reloadFromStorage()
  useInboxStore.setState({
    conversations: [],
    messagesByConversation: {},
    selectedConversationId: null,
    folderTab: 'all',
    priorityFilter: null,
    searchQuery: '',
    loadingConversations: false,
    loadingMessagesId: null,
    sendingMessage: false,
    movingConversationId: null,
    error: null,
  })
  useOrdersStore.setState({
    orders: [],
    statusOptions: [],
    selectedDate: '2027-01-01',
    filter: 'all',
    searchQuery: '',
    loading: false,
    syncing: false,
    error: null,
    lastSyncAt: null,
    updatingIds: {},
  })
  useNotificationsStore.setState({
    items: [],
    firedKeys: [],
    filter: 'all',
    loaded: false,
  })
  return services
}

describe('Flower CRM cross-screen workflows', () => {
  beforeEach(() => {
    resetAllStores()
    void useAgentStore.getState().load()
  })

  it('renders strictly 4 navigation items with Inbox as default and zero out-of-scope modules', async () => {
    render(<App />)

    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    const navButtons = within(nav).getAllByRole('button')
    expect(navButtons.map((b) => b.textContent?.replace(/\d+$/, '').trim())).toEqual([
      'Hộp thư',
      'Đơn hàng',
      'Thông báo',
      'Cài đặt',
    ])

    expect(screen.getByTestId('screen-inbox')).toBeInTheDocument()
    expect(screen.queryByText(/Quản lý khách hàng/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Lịch giao hàng/i)).not.toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByTestId('conv-item-c01')).toBeInTheDocument()
    })
  })

  it('sends simulated message, marks unread, accepts message request, and confirms deposit to move Chính -> Chung', async () => {
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getByTestId('conv-item-c03')).toBeInTheDocument())

    // Select Hoàng Long (c03) - in Chính with active order and 300.000đ deposit
    await user.click(screen.getByTestId('conv-item-c03'))
    await waitFor(() =>
      expect(screen.getByTestId('chat-customer-name')).toHaveTextContent('Hoàng Long'),
    )
    expect(screen.getByTestId('chat-folder-badge')).toHaveTextContent('Hộp thư: Chính')

    // Send a reply via Enter key
    const composer = screen.getByTestId('chat-composer-input')
    await user.type(composer, 'Shop đang chuẩn bị bó baby hồng cho bạn nhé!{Enter}')
    await waitFor(() =>
      expect(
        screen.getByText('Shop đang chuẩn bị bó baby hồng cho bạn nhé!'),
      ).toBeInTheDocument(),
    )

    // Mark as unread
    await user.click(screen.getByTestId('btn-mark-unread'))
    await waitFor(() =>
      expect(screen.getByTestId('conv-item-c03')).toHaveAttribute('data-unread', 'true'),
    )

    // Confirm deposit -> opens dialog -> confirm moves Hoàng Long from Chính to Chung
    const confirmDepositBtn = screen.getByTestId('btn-confirm-deposit')
    await user.click(confirmDepositBtn)
    expect(screen.getByTestId('deposit-confirm-summary')).toHaveTextContent('300.000 ₫')
    await user.click(screen.getByRole('button', { name: 'Xác nhận cọc, chuyển Chung' }))

    await waitFor(() =>
      expect(screen.getByTestId('chat-folder-badge')).toHaveTextContent('Hộp thư: Chung'),
    )
    expect(screen.queryByTestId('btn-confirm-deposit')).not.toBeInTheDocument()

    // Accept a pending message request (Bảo Trâm - c06)
    await user.click(screen.getByTestId('folder-tab-requests'))
    await user.click(screen.getByTestId('conv-item-c06'))
    expect(screen.getByTestId('request-banner')).toBeInTheDocument()
    await user.click(screen.getByTestId('btn-accept-request'))
    await user.click(screen.getByRole('button', { name: 'Chấp nhận vào Chính' }))
    await waitFor(() =>
      expect(screen.getByTestId('chat-folder-badge')).toHaveTextContent('Hộp thư: Chính'),
    )
  })

  it('requires manual selection for duplicate customer names and synchronizes order status with Inbox Hậu mãi', async () => {
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getByTestId('conv-item-c08')).toBeInTheDocument())

    // Trần Mai (c08) has 2 active orders -> ambiguous state, never randomly picked
    await user.click(screen.getByTestId('conv-item-c08'))
    await waitFor(() =>
      expect(screen.getByTestId('order-match-ambiguous')).toBeInTheDocument(),
    )

    const chooseBtns = screen.getAllByRole('button', { name: 'Chọn đơn này' })
    expect(chooseBtns.length).toBeGreaterThanOrEqual(2)
    await user.click(chooseBtns[0])
    await waitFor(() => expect(screen.getByTestId('order-match-details')).toBeInTheDocument())

    // Check initial Hậu mãi count, then mark Khánh Linh's active order as "Đã giao" in Orders screen
    const aftercareBtn = screen.getByTestId('priority-filter-aftercare')
    const initialAftercareCount = Number(aftercareBtn.textContent?.match(/\d+/)?.[0] ?? 0)

    await user.click(screen.getByTestId('nav-orders'))
    await waitFor(() => expect(screen.getByTestId('orders-table')).toBeInTheDocument())

    // Verify strictly 12 columns in exact order
    const headers = within(screen.getByTestId('orders-table'))
      .getAllByRole('columnheader')
      .map((th) => th.textContent?.trim())
    expect(headers).toEqual([...ORDER_TABLE_COLUMNS])

    // Update Khánh Linh's order to "Đã giao" via store action (backed by SheetOrderService)
    const khanhLinhOrder = useOrdersStore
      .getState()
      .orders.find((o) => o.receiveTime === '17:00' && o.receiveDate === '2027-01-01')!
    expect(khanhLinhOrder).toBeDefined()
    await act(async () => {
      await useOrdersStore.getState().changeStatus(khanhLinhOrder.id, 'Đã giao')
    })

    // Return to Inbox -> Hậu mãi count increases by 1 automatically
    await user.click(screen.getByTestId('nav-inbox'))
    await waitFor(() => {
      const updatedCount = Number(
        screen.getByTestId('priority-filter-aftercare').textContent?.match(/\d+/)?.[0] ?? 0,
      )
      expect(updatedCount).toBe(initialAftercareCount + 1)
    })
  })

  it('opens Note modal, launches configured Apps Script URL, prompts Settings when cleared, and switches Light/Dark theme', async () => {
    const services = resetAllStores()
    const openExternalSpy = vi
      .spyOn(services.browserAgent, 'openExternal')
      .mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<App />)

    // Navigate to Orders screen
    await user.click(screen.getByTestId('nav-orders'))
    await waitFor(() => expect(screen.getByTestId('orders-table')).toBeInTheDocument())

    // Click "Xem nội dung" on Thu Hà's note ("Thiệp")
    const thuHaOrder = useOrdersStore
      .getState()
      .orders.find((o) => o.customerName === 'Thu Hà')!
    await user.click(screen.getByTestId(`order-note-btn-${thuHaOrder.id}`))
    expect(screen.getByTestId('note-modal-content')).toHaveTextContent('Chúc em một năm mới')
    await user.click(screen.getByRole('button', { name: 'Đóng' }))

    // Click "Tạo đơn hàng" -> opens configured default Apps Script URL
    await user.click(screen.getByTestId('orders-create-btn'))
    expect(openExternalSpy).toHaveBeenCalledWith(DEFAULT_SHEETS_CONFIG.appsScriptUrl)

    // Go to Settings, verify default T12_26 tab, toggle Dark Mode, and clear Apps Script URL
    await user.click(screen.getByTestId('nav-settings'))
    expect(screen.getByTestId('input-sheet-tab')).toHaveValue('T12_26')

    await user.click(screen.getByTestId('theme-option-dark'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    await user.click(screen.getByTestId('theme-option-light'))
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    const scriptInput = screen.getByTestId('input-apps-script-url')
    await user.clear(scriptInput)
    await user.click(screen.getByTestId('settings-save-btn'))

    // Now clicking "Tạo đơn hàng" prompts the user to configure Apps Script in Settings
    await user.click(screen.getByTestId('nav-orders'))
    await user.click(screen.getByTestId('orders-create-btn'))
    expect(
      screen.getByText('Chưa cấu hình đường dẫn Tạo đơn hàng'),
    ).toBeInTheDocument()
  })
})
