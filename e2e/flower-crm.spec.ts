import { expect, test } from '@playwright/test'

/**
 * Playwright E2E suite for Flower CRM UI ONLY.
 * Never connects to or automates Instagram or Google services.
 */

const LAPTOP_VIEWPORTS = [
  { width: 1920, height: 1080, label: '1920x1080 (100% FHD)' },
  { width: 1536, height: 864, label: '1536x864 (125% FHD)' },
  { width: 1440, height: 900, label: '1440x900 (16:10 laptop)' },
  { width: 1366, height: 768, label: '1366x768 (HD laptop)' },
  { width: 1280, height: 720, label: '1280x720 (150% FHD)' },
] as const

const EXPECTED_ORDER_COLUMNS = [
  'Gói',
  'Tình trạng',
  'Tên',
  'Mô tả',
  'Giờ',
  'Thông tin',
  'Ship',
  'Giá',
  'Tiền ship',
  'Cọc',
  'Còn lại',
  'Note',
]

test.describe('Flower CRM Desktop Workspace E2E', () => {
  test('navigation, inbox workflows, deposit confirmation, name disambiguation, notes, notifications, and settings', async ({
    page,
    context,
  }) => {
    test.setTimeout(60000)
    await context.route('https://script.google.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Mock Apps Script</body></html>' }),
    )
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.goto('/')

    // 1. Strictly 4 sidebar items, Inbox default, no forbidden modules or layout switchers
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
    await expect(nav.getByRole('button')).toHaveCount(4)
    await expect(page.getByTestId('screen-inbox')).toBeVisible()
    await expect(page.getByText('Quản lý khách hàng')).toHaveCount(0)

    // 2. Priority classification filters
    const orderedFilter = page.getByTestId('priority-filter-ordered')
    await orderedFilter.click()
    await expect(orderedFilter).toHaveAttribute('aria-pressed', 'true')
    await orderedFilter.click()
    await expect(orderedFilter).toHaveAttribute('aria-pressed', 'false')

    // 3. Select Hoàng Long (c03), send simulated text message, mark unread, confirm deposit -> move to Chung
    await page.getByTestId('conv-item-c03').click()
    await expect(page.getByTestId('chat-customer-name')).toHaveText('Hoàng Long')
    await expect(page.getByTestId('chat-folder-badge')).toContainText('Chính')

    const composer = page.getByTestId('chat-composer-input')
    await composer.fill('Shop xác nhận đơn bó baby hồng giao 14h ạ.')
    await composer.press('Enter')
    await expect(
      page
        .getByTestId('chat-messages-scroll')
        .getByText('Shop xác nhận đơn bó baby hồng giao 14h ạ.'),
    ).toBeVisible()
    await expect(page.getByTestId('conv-item-c03')).toContainText(
      'Bạn: Shop xác nhận đơn bó baby hồng giao 14h ạ.',
    )

    // Send a simulated image attachment
    await page.getByTestId('btn-attach-image').click()
    await page.getByRole('button', { name: /Mẫu bó pastel/i }).click()
    await expect(
      page.getByTestId('chat-messages-scroll').getByAltText('Mẫu bó pastel'),
    ).toBeVisible()

    await page.getByTestId('btn-mark-unread').click()
    await expect(page.getByTestId('conv-item-c03')).toHaveAttribute('data-unread', 'true')

    await page.getByTestId('btn-confirm-deposit').click()
    await expect(page.getByTestId('deposit-confirm-summary')).toContainText('300.000 ₫')
    await page.getByRole('button', { name: 'Xác nhận cọc, chuyển Chung' }).click()
    await expect(page.getByTestId('chat-folder-badge')).toContainText('Chung')

    // 4. Move between Chung and Chính with confirmation
    await page.getByTestId('btn-move-to-primary').click()
    await page.getByRole('button', { name: 'Chuyển về Chính' }).click()
    await expect(page.getByTestId('chat-folder-badge')).toContainText('Chính')

    // 5. Accept pending message request (Bảo Trâm - c06)
    await page.getByTestId('folder-tab-requests').click()
    await page.getByTestId('conv-item-c06').click()
    await expect(page.getByTestId('request-banner')).toBeVisible()
    await page.getByTestId('btn-accept-request').click()
    await page.getByRole('button', { name: 'Chấp nhận vào Chính' }).click()
    await expect(page.getByTestId('chat-folder-badge')).toContainText('Chính')

    // 6. Duplicate customer name disambiguation (Trần Mai - c08)
    await page.getByTestId('folder-tab-all').click()
    await page.getByTestId('conv-item-c08').click()
    await expect(page.getByTestId('order-match-ambiguous')).toBeVisible()
    await page.getByRole('button', { name: 'Chọn đơn này' }).first().click()
    await expect(page.getByTestId('order-match-details')).toBeVisible()

    // 7. Collapse and expand Order Info panel
    await page.getByTestId('toggle-order-panel').click()
    await expect(page.getByTestId('order-info-panel')).toHaveCount(0)
    await page.getByTestId('toggle-order-panel').click()
    await expect(page.getByTestId('order-info-panel')).toBeVisible()

    // 8. Orders screen: 12 columns, date navigation, Gói checkbox, status change -> Hậu mãi sync, Note modal & copy
    await page.getByTestId('nav-orders').click()
    await expect(page.getByTestId('screen-orders')).toBeVisible()
    const colHeaders = await page.locator('[data-testid="orders-table"] thead th').allInnerTexts()
    expect(colHeaders.map((s) => s.trim())).toEqual(EXPECTED_ORDER_COLUMNS)

    // Date navigation: next day -> today -> date picker
    const initialDateText = (await page.getByTestId('orders-active-date').textContent()) ?? ''
    await page.getByTestId('orders-next-day').click()
    await expect(page.getByTestId('orders-active-date')).not.toHaveText(initialDateText)
    await page.getByTestId('orders-today-btn').click()
    await expect(page.getByTestId('orders-active-date')).toHaveText(initialDateText)

    await page.getByRole('button', { name: 'Chọn ngày xem đơn hàng' }).click()
    await page.getByRole('button', { name: 'Hôm nay' }).last().click()

    // Toggle Gói checkbox on first row
    const firstPackedCheckbox = page.locator('[data-testid^="order-packed-"]').first()
    const wasChecked = (await firstPackedCheckbox.getAttribute('aria-checked')) === 'true'
    await firstPackedCheckbox.click()
    await expect(firstPackedCheckbox).toHaveAttribute('aria-checked', String(!wasChecked))

    // Change order status dropdown on an active row to "Đang làm"
    const secondStatusTrigger = page.locator('[data-testid^="order-status-"]').nth(1)
    await secondStatusTrigger.click()
    await page.getByRole('option', { name: 'Đang làm' }).click()
    await expect(secondStatusTrigger).toContainText('Đang làm')

    // Open Note modal and copy content
    await page.locator('[data-testid^="order-note-btn-"]').first().click()
    await expect(page.getByTestId('note-modal-content')).toBeVisible()
    await page.getByRole('button', { name: 'Sao chép' }).click()
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()

    // Open Apps Script popup on "Tạo đơn hàng"
    const popupPromise = page.waitForEvent('popup')
    await page.getByTestId('orders-create-btn').click()
    const popup = await popupPromise
    expect(popup.url()).toContain('script.google.com/macros/s/')
    await popup.close()

    // 9. Notifications screen: filter, voice test, mark all read
    await page.getByTestId('nav-notifications').click()
    await expect(page.getByTestId('screen-notifications')).toBeVisible()
    await page.getByTestId('speak-sample-ordered_message').click()
    await expect(page.getByTestId('last-spoken-preview')).toContainText(
      'Có tin nhắn mới từ khách đã đặt hàng',
    )
    await page.getByTestId('btn-mark-all-read').click()

    // 10. Settings screen: verify T12_26 default, switch Dark/Light mode, save config
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('screen-settings')).toBeVisible()
    await expect(page.getByTestId('input-sheet-tab')).toHaveValue('T12_26')

    await page.getByTestId('theme-option-dark').click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await page.getByTestId('input-unanswered-minutes').fill('10')
    await page.getByTestId('settings-save-btn').click()

    // Reload and confirm Dark Mode + unansweredMinutes=10 persisted
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('input-unanswered-minutes')).toHaveValue('10')
    await page.getByTestId('theme-option-light').click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)

    expect(errors).toEqual([])
  })

  for (const vp of LAPTOP_VIEWPORTS) {
    test(`laptop viewport layout integrity at ${vp.label}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/')

      await expect(page.getByTestId('screen-inbox')).toBeVisible()

      // Root document must fill viewport without outer scrollbars
      const rootMetrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      }))
      expect(rootMetrics.scrollWidth).toBeLessThanOrEqual(rootMetrics.innerWidth)
      expect(rootMetrics.scrollHeight).toBeLessThanOrEqual(rootMetrics.innerHeight)

      // Sidebar stays compact (110-130px)
      const sidebarBox = await page.getByTestId('app-sidebar').boundingBox()
      expect(sidebarBox).not.toBeNull()
      expect(sidebarBox!.width).toBeGreaterThanOrEqual(110)
      expect(sidebarBox!.width).toBeLessThanOrEqual(130)

      // Chat composer stays fully visible at bottom of chat panel
      const composerBox = await page.getByTestId('chat-composer-input').boundingBox()
      expect(composerBox).not.toBeNull()
      expect(composerBox!.y + composerBox!.height).toBeLessThanOrEqual(vp.height)
      expect(composerBox!.width).toBeGreaterThanOrEqual(220)

      // Orders table fits 12 columns cleanly without horizontal scroll overflow
      await page.getByTestId('nav-orders').click()
      const tableEl = page.getByTestId('orders-table')
      await expect(tableEl).toBeVisible()
      const overflowPx = await tableEl.evaluate((el) => {
        const scroller = el.parentElement!
        return scroller.scrollWidth - scroller.clientWidth
      })
      expect(overflowPx).toBeLessThanOrEqual(2)
    })
  }
})
