import { describe, expect, it } from 'vitest'
import { matchOrdersForName, namesMatch, normalizeName } from '../nameMatching'
import {
  hasNote,
  isActiveOrder,
  isDeliveredOrder,
  orderMatchesFilter,
  ordersForDate,
  parseRecipientInfo,
  sumRemaining,
} from '../orderRules'
import {
  buildConversationView,
  businessGroup,
  canConfirmDeposit,
  countPriorities,
  pendingReplyMinutes,
} from '../classification'
import {
  buildSpeechText,
  computeDueDeliveryReminders,
  computeDueUnansweredReminders,
} from '../notificationRules'
import { cellAddress, EXPECTED_HEADERS, mapSheetRows, validateHeaders } from '../sheetMapping'
import {
  createDefaultSettings,
  DEFAULT_SHEETS_CONFIG,
  normalizeSettings,
  validateSettings,
} from '../settingsRules'
import { createMockInbox, createMockSheetRows } from '@/mocks/dataset'

const FIXED_NOW = new Date('2027-01-01T10:00:00+07:00')

describe('nameMatching', () => {
  it('normalizes whitespace, case, invisible chars and Unicode NFD/NFC while preserving Vietnamese diacritics', () => {
    const nfd = '  Kha\u0301nh   Linh \u200B'.normalize('NFD')
    const nfc = 'khánh linh'.normalize('NFC')
    expect(normalizeName(nfd)).toBe(nfc)
    expect(namesMatch(nfd, 'Khánh Linh')).toBe(true)
    expect(namesMatch('Lan', 'Lân')).toBe(false)
  })

  it('keeps emoji, composes split accents and rejects a renamed manual match', () => {
    expect(namesMatch('MA\u200B\u0301I \u{1F337}', 'Mái \u{1F337}')).toBe(true)
    expect(namesMatch('Mái \u{1F337}', 'Mái')).toBe(false)
    const orders = mapSheetRows(createMockSheetRows(FIXED_NOW))
    expect(matchOrdersForName('New name', orders, orders[0].id).status).toBe('none')
  })

  it('matches against column H customerName only and flags ambiguous duplicates', () => {
    const orders = mapSheetRows(createMockSheetRows(FIXED_NOW))
    // Khánh Linh has NFD + extra whitespace in sheet seed
    const khanhLinh = matchOrdersForName('Khánh Linh', orders)
    expect(khanhLinh.status).toBe('matched')
    expect(khanhLinh.order?.receiveTime).toBe('17:00')

    // Trần Mai has 2 active orders -> must be ambiguous, never randomly chosen
    const tranMai = matchOrdersForName('Trần Mai', orders)
    expect(tranMai.status).toBe('ambiguous')
    expect(tranMai.order).toBeUndefined()
    expect(tranMai.candidates.length).toBeGreaterThanOrEqual(2)

    // Manual link resolves ambiguity
    const pickedId = tranMai.candidates[0].id
    const resolved = matchOrdersForName('Trần Mai', orders, pickedId)
    expect(resolved.status).toBe('matched')
    expect(resolved.manual).toBe(true)
    expect(resolved.order?.id).toBe(pickedId)
    const native = { ...createMockInbox(FIXED_NOW).conversations[0], displayName: 'Trần Mai',
      id: 'view:temporary', nativeThreadId: '123' }
    expect(buildConversationView(native, orders, { '123': pickedId }, FIXED_NOW, 5).match.manual).toBe(true)

    // Recipient name in column L ("Chị Thảo") must NOT match customer column H ("Lan Phương")
    const recipientOnly = matchOrdersForName('Chị Thảo', orders)
    expect(recipientOnly.status).toBe('none')
  })
})

describe('sheetMapping and orderRules', () => {
  it('validates headers, forward-fills merged column A dates, and preserves sheet remaining amount', () => {
    const rows = createMockSheetRows(FIXED_NOW)
    expect(validateHeaders(rows[1].cells)).toEqual([])
    expect(Object.keys(EXPECTED_HEADERS)).toHaveLength(23)

    const orders = mapSheetRows(rows)
    expect(orders.length).toBeGreaterThan(10)

    const todayOrders = ordersForDate(orders, '2027-01-01')
    expect(todayOrders.length).toBeGreaterThanOrEqual(9)
    // Preserves sheet sort order by rowNumber / receiveTime
    for (let i = 1; i < todayOrders.length; i++) {
      expect(todayOrders[i].rowNumber).toBeGreaterThan(todayOrders[i - 1].rowNumber)
    }

    // Phúc An has surcharge 100k in hidden col N -> remaining on sheet is 1,800k + 100k + 80k - 900k = 1,080,000
    const phucAn = todayOrders.find((o) => o.customerName === 'Phúc An')
    expect(phucAn?.remaining).toBe(1080000)
    expect(hasNote(phucAn!)).toBe(true)

    const haiYen = todayOrders.find((o) => o.customerName === 'Hải Yến')
    expect(isDeliveredOrder(haiYen!)).toBe(true)
    expect(isActiveOrder(haiYen!)).toBe(false)
    expect(hasNote(haiYen!)).toBe(false)

    expect(sumRemaining(todayOrders)).toBeGreaterThan(0)
    expect(todayOrders.filter((o) => orderMatchesFilter(o, 'delivered')).length).toBe(1)
    expect(cellAddress('Đơn hàng', 'packed', 5)).toBe("'Đơn hàng'!B5")
    expect(cellAddress('Đơn hàng', 'status', 5)).toBe("'Đơn hàng'!D5")
  })

  it('separates labeled fields and sums the displayed remaining values without scaling other cells', () => {
    expect(parseRecipientInfo('Tên: Mai\nSĐT: 0901234567\nĐịa chỉ: 10 Phố Hoa')).toMatchObject({
      name: 'Mai', phone: '0901234567', address: '10 Phố Hoa',
    })
    const [order] = mapSheetRows(createMockSheetRows(FIXED_NOW))
    expect(sumRemaining([{ ...order, status: 'Mới', remaining: 180, remainingText: '180.000' }])).toBe(180000)
  })

  it('parses recipient info lines without losing address lines', () => {
    const parsed = parseRecipientInfo(
      'Chị Hằng\n0955 890 107\nChung cư Sunrise City, Block B\n23 Nguyễn Hữu Thọ, Q.7',
    )
    expect(parsed.name).toBe('Chị Hằng')
    expect(parsed.phone).toBe('0955 890 107')
    expect(parsed.address).toContain('Chung cư Sunrise City')
    expect(parsed.lines).toHaveLength(4)
  })
})

describe('classification and notificationRules', () => {
  it('prioritizes Đã đặt hàng over Hậu mãi when customer has both active and delivered orders', () => {
    const orders = mapSheetRows(createMockSheetRows(FIXED_NOW))
    // Thanh Tâm has a delivered order (-7d) and an active order (+1d)
    const match = matchOrdersForName('Thanh Tâm', orders)
    expect(match.status).toBe('matched')
    expect(businessGroup(match)).toBe('ordered')
  })

  it('computes unanswered minutes, deposit confirmation eligibility, and priority counts', () => {
    const orders = mapSheetRows(createMockSheetRows(FIXED_NOW))
    const { conversations } = createMockInbox(FIXED_NOW)
    const views = conversations.map((c) => buildConversationView(c, orders, {}, FIXED_NOW, 5))
    const counts = countPriorities(views)

    expect(counts.ordered).toBeGreaterThan(0)
    expect(counts.new).toBeGreaterThan(0)
    expect(counts.unanswered).toBeGreaterThan(0)
    expect(counts.aftercare).toBeGreaterThan(0)

    // Hoàng Long (c03) is in Chính with active order and deposit 300k -> eligible for deposit confirmation
    const hoangLong = views.find((v) => v.conversation.id === 'c03')!
    expect(hoangLong.canConfirmDeposit).toBe(true)
    expect(canConfirmDeposit({ ...hoangLong.conversation, folder: 'general' }, hoangLong.match)).toBe(false)

    // Tuấn Kiệt (c17) is in Chính with active order but deposit = 0 -> NOT eligible
    const tuanKiet = views.find((v) => v.conversation.id === 'c17')!
    expect(tuanKiet.canConfirmDeposit).toBe(false)

    // Minh Thư (c02) was seen 12 minutes ago without reply -> unanswered
    const minhThu = views.find((v) => v.conversation.id === 'c02')!
    expect(pendingReplyMinutes(minhThu.conversation, FIXED_NOW)).toBe(12)
    expect(minhThu.unansweredMinutes).toBe(12)
    expect(pendingReplyMinutes({ ...minhThu.conversation, unread: true }, FIXED_NOW)).toBe(12)
    expect(pendingReplyMinutes({ ...minhThu.conversation, seenAt: undefined }, FIXED_NOW)).toBeNull()
  })

  it('formats Vietnamese voice templates and computes due reminders', () => {
    expect(
      buildSpeechText('ordered_message', { customerName: 'Thu Hà', content: 'Giao lúc mấy giờ?' }, false),
    ).toBe('Có tin nhắn mới từ khách đã đặt hàng Thu Hà.')
    expect(
      buildSpeechText('ordered_message', { customerName: 'Thu Hà', content: 'Giao lúc mấy giờ?' }, true),
    ).toBe('Có tin nhắn mới từ khách đã đặt hàng Thu Hà. Nội dung: Giao lúc mấy giờ?')
    expect(buildSpeechText('unanswered', { customerName: 'Minh Thư', minutes: 12 }, false)).toBe(
      'Bạn chưa phản hồi tin nhắn của Minh Thư sau 12 phút.',
    )
    expect(buildSpeechText('delivery_reminder', { customerName: 'Trần Mai', minutes: 15 }, false)).toBe(
      'Còn 15 phút đến giờ giao hoa cho Trần Mai.',
    )
    expect(buildSpeechText('aftercare_message', { customerName: 'Lan Phương' }, false)).toBe(
      'Có tin nhắn hậu mãi từ Lan Phương.',
    )

    const orders = mapSheetRows(createMockSheetRows(FIXED_NOW))
    // At 10:15, Trần Mai's 10:30 order is 15 minutes away -> triggers milestone 15
    const at1015 = new Date('2027-01-01T10:15:00+07:00')
    const dueDelivery = computeDueDeliveryReminders(orders, at1015, [30, 15, 5], new Set())
    expect(dueDelivery.some((d) => d.order.customerName === 'Trần Mai' && d.milestone === 15)).toBe(true)

    const { conversations } = createMockInbox(FIXED_NOW)
    const views = conversations.map((c) => buildConversationView(c, orders, {}, FIXED_NOW, 5))
    const dueUnanswered = computeDueUnansweredReminders(views, new Set())
    expect(dueUnanswered.length).toBeGreaterThan(0)
  })
})

describe('settingsRules', () => {
  it('normalizes partial settings and validates URLs and reminder minutes', () => {
    const defaults = createDefaultSettings()
    expect(defaults.reminders.unansweredMinutes).toBe(5)
    expect(defaults.reminders.deliveryReminderMinutes).toEqual([30, 15, 5])
    expect(defaults.sheets.sheetUrl).toBe(DEFAULT_SHEETS_CONFIG.sheetUrl)
    expect(defaults.sheets.tabName).toBe('T12_26')
    expect(defaults.sheets.appsScriptUrl).toBe(DEFAULT_SHEETS_CONFIG.appsScriptUrl)
    expect(validateSettings(defaults)).toEqual({})

    const normalized = normalizeSettings({ theme: 'dark', reminders: { unansweredMinutes: -3, deliveryReminderMinutes: [15, 30, 15] } })
    expect(normalized.theme).toBe('dark')
    expect(normalized.reminders.unansweredMinutes).toBe(5)
    expect(normalized.reminders.deliveryReminderMinutes).toEqual([30, 15])

    const bad = validateSettings({
      ...defaults,
      sheets: { sheetUrl: 'https://example.com/not-sheets', tabName: '', appsScriptUrl: 'not-a-url' },
    })
    expect(bad.sheetUrl).toBeTruthy()
    expect(bad.tabName).toBeTruthy()
    expect(bad.appsScriptUrl).toBeTruthy()
  })
})
