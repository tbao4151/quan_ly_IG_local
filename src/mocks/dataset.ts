/**
 * Fictional mock data for the frontend phase. All names, phone numbers and addresses are
 * invented. Dates are generated relative to "now" so the app always has orders for today.
 */
import type { Conversation, Message, SheetCellValue, SheetColumn, SheetRow } from '@/types'
import { addDays, toISODate, formatDateVi, weekdayShortVi } from '@/utils/date'

export const MOCK_STATUS_OPTIONS = ['Chưa làm', 'Đang làm', 'Đã làm', 'Đang giao', 'Đã giao', 'Đã hủy']

export const SHEET_TITLE_ROW: SheetRow = { rowNumber: 1, cells: { A: 'ĐƠN HÀNG FLOWER SHOP' } }

export const SHEET_HEADER_ROW: SheetRow = {
  rowNumber: 2,
  cells: {
    A: 'Ngày', B: 'Gói', C: 'STT', D: 'Tình trạng', E: 'Day', F: 'Mã đơn', G: 'MXH', H: 'Tên khách',
    I: 'Mô tả', J: 'Ngày nhận', K: 'Giờ nhận', L: 'Thông tin', M: 'Giá', N: 'Phụ phí', O: 'Ship',
    P: 'Tiền ship', Q: 'Cọc', R: 'Còn lại', S: 'Note', T: 'Nội dung Note', U: 'Ghi chú',
    V: 'Vốn phụ kiện', W: 'Vốn hoa',
  },
}

interface OrderSeed {
  time: string
  name: string
  desc: string
  info: string
  ship: 'Giao tận nơi' | 'Tự đến lấy'
  price: number
  fee?: number
  surcharge?: number
  deposit: number
  status: string
  packed?: boolean
  note?: string
  noteContent?: string
  remark?: string
  /** Write money cells as formatted text (as Sheets FORMATTED_VALUE would return). */
  formatted?: boolean
}

const DELIVERY = 'Giao tận nơi' as const
const PICKUP = 'Tự đến lấy' as const

function daySeeds(now: Date): Record<number, OrderSeed[]> {
  // One upcoming order close to "now" so delivery reminders can be demonstrated.
  const soon = new Date(now.getTime() + 40 * 60_000)
  const soonMinutes = Math.ceil((soon.getHours() * 60 + soon.getMinutes()) / 5) * 5
  const soonSameDay = soonMinutes < 24 * 60 && toISODate(soon) === toISODate(now)
  const soonTime = `${String(Math.floor(soonMinutes / 60)).padStart(2, '0')}:${String(soonMinutes % 60).padStart(2, '0')}`

  const today: OrderSeed[] = [
    { time: '09:00', name: 'Hải Yến', desc: 'Bó hoa hồng trắng 10 bông mix baby trắng, giấy gói xám nhạt', info: 'Chị Ngân\n0901 234 511\n15 Đồng Khởi, P. Bến Nghé, Q.1', ship: DELIVERY, price: 520000, fee: 30000, deposit: 200000, status: 'Đã giao', packed: true },
    { time: '10:30', name: 'Trần Mai', desc: 'Hộp hoa hồng đỏ mini 9 bông', info: 'Anh Quân\n0912 345 602\n12 Nguyễn Trãi, P.2, Q.5', ship: DELIVERY, price: 480000, fee: 35000, deposit: 150000, status: 'Đã làm', packed: true },
    { time: '11:30', name: 'Phúc An', desc: 'Kệ hoa chúc mừng khai trương 2 tầng, tông vàng - đỏ', info: 'Cửa hàng An Phúc\n0903 111 222\n210 Cách Mạng Tháng 8, P.10, Q.3', ship: DELIVERY, price: 1800000, fee: 80000, surcharge: 100000, deposit: 900000, status: 'Đang giao', packed: true, note: 'Băng rôn', noteContent: 'Băng rôn: "Chúc mừng khai trương - Hồng phát vạn sự". Người gửi: Công ty TNHH Phúc An.', formatted: true },
    { time: '13:00', name: 'Thu Hà', desc: 'Bó tulip hồng 10 bông, giấy gói trắng, nơ satin hồng', info: 'Chị Mai Anh\n0933 456 703\n88 Võ Văn Tần, P.6, Q.3', ship: DELIVERY, price: 850000, fee: 35000, deposit: 400000, status: 'Đang làm', note: 'Thiệp', noteContent: 'Gửi em yêu,\nChúc em một năm mới thật nhiều niềm vui, luôn rạng rỡ như những bông tulip này.\nYêu em - Hà.' },
    { time: '14:00', name: 'Hoàng Long', desc: 'Bó baby hồng size lớn, giấy Hàn kraft', info: 'Chị Vy\n0988 567 804\n21 Trần Hưng Đạo, P. Phạm Ngũ Lão, Q.1', ship: DELIVERY, price: 450000, fee: 25000, deposit: 300000, status: 'Chưa làm' },
    { time: '16:00', name: 'Minh Châu', desc: 'Giỏ hoa trái cây mix nho, táo và hoa cúc', info: 'Chị Châu\n0977 678 905', ship: PICKUP, price: 700000, deposit: 300000, status: 'Chưa làm' },
    { time: '17:00', name: '  Kha\u0301nh   Linh '.normalize('NFD'), desc: 'Bó hướng dương 5 bông, giấy gói nâu', info: 'Khánh Linh\n0966 789 006', ship: PICKUP, price: 390000, deposit: 390000, status: 'Đã làm', packed: true },
    { time: '18:30', name: 'Thế Vinh', desc: 'Bó hồng đỏ 99 bông kèm đèn led, giấy đen viền vàng', info: 'Chị Hằng\n0955 890 107\nChung cư Sunrise City, Block B, tầng 12, căn 1205\n23 Nguyễn Hữu Thọ, P. Tân Hưng, Q.7', ship: DELIVERY, price: 2500000, fee: 50000, deposit: 1000000, status: 'Chưa làm', note: 'Giao bí mật', noteContent: 'Giao bất ngờ, không gọi trước cho người nhận.\nKhi tới sảnh gọi anh Vinh: 0955 890 100.', formatted: true },
    { time: '19:30', name: 'Thùy Dung', desc: 'Bó lavender khô và cát tường tím', info: 'Anh Tùng\n0944 222 333\n5 Hoa Lan, P.2, Phú Nhuận', ship: DELIVERY, price: 420000, fee: 30000, deposit: 200000, status: 'Chưa làm' },
  ]
  if (soonSameDay && !today.some((s) => s.time === soonTime)) {
    today.push({ time: soonTime, name: 'Bảo Khang', desc: 'Bó hồng cam 12 bông, giấy gói kem', info: 'Chị Trúc\n0922 444 555\n102 Lý Tự Trọng, Q.1', ship: DELIVERY, price: 600000, fee: 30000, deposit: 300000, status: 'Đã làm', packed: false })
  }
  today.sort((a, b) => a.time.localeCompare(b.time))

  return {
    [-7]: [
      { time: '10:00', name: 'Thanh Tâm', desc: 'Bó hoa sinh nhật hồng phấn mix cẩm chướng', info: 'Chị Thanh\n0908 765 001\n9 Pasteur, Q.1', ship: DELIVERY, price: 600000, fee: 30000, deposit: 300000, status: 'Đã giao', packed: true },
      { time: '15:00', name: 'Quang Minh', desc: 'Bình hoa để bàn văn phòng', info: 'Lễ tân Tòa nhà Sông Xanh\n0287 000 111\n35 Lê Duẩn, Q.1', ship: DELIVERY, price: 900000, fee: 40000, deposit: 940000, status: 'Đã giao', packed: true },
    ],
    [-3]: [
      { time: '11:00', name: 'Gia Hân', desc: 'Bó hồng phấn 12 bông', info: 'Chị Hân\n0919 100 200\n40 Nguyễn Đình Chiểu, Q.3', ship: DELIVERY, price: 480000, fee: 30000, deposit: 510000, status: 'Đã giao', packed: true },
    ],
    [-1]: [
      { time: '09:30', name: 'Lan Phương', desc: 'Bó hồng pastel 15 bông, giấy Hàn kraft', info: 'Chị Thảo\n0901 234 501\n45 Lê Lợi, P. Bến Thành, Q.1', ship: DELIVERY, price: 550000, fee: 30000, deposit: 200000, status: 'Đã giao', packed: true },
      { time: '11:00', name: 'Vũ Nam', desc: 'Giỏ hoa khai trương tông trắng xanh', info: 'Anh Nam\n0913 200 300', ship: PICKUP, price: 1200000, deposit: 1200000, status: 'Đã giao', packed: true },
      { time: '15:00', name: 'Hồng Nhung', desc: 'Bình hoa ly trắng 5 cành', info: 'Cô Hoa\n0935 300 400\n18 Bà Huyện Thanh Quan, Q.3', ship: DELIVERY, price: 750000, fee: 35000, deposit: 785000, status: 'Đã giao', packed: true, note: 'Thiệp', noteContent: 'Chúc mừng sinh nhật mẹ. Con luôn yêu mẹ!' },
      { time: '18:30', name: 'Bảo Ngọc', desc: 'Bó cẩm chướng đỏ 20 bông', info: 'Chị Ngọc\n0947 400 500\n77 Hai Bà Trưng, Q.1', ship: DELIVERY, price: 500000, fee: 30000, deposit: 0, status: 'Đã hủy', remark: 'Khách hủy do đổi lịch' },
    ],
    0: today,
    1: [
      { time: '08:00', name: 'Thanh Tâm', desc: 'Bó hồng kem 20 bông, giấy gói trắng ngà', info: 'Chị Thanh\n0908 765 001\n9 Pasteur, Q.1', ship: DELIVERY, price: 700000, fee: 30000, deposit: 300000, status: 'Chưa làm' },
      { time: '09:30', name: 'Trần Mai', desc: 'Bó cúc họa mi lớn', info: 'Chị Lan\n0944 901 208\n7 Phan Xích Long, P.2, Phú Nhuận', ship: DELIVERY, price: 550000, fee: 35000, deposit: 100000, status: 'Chưa làm' },
      { time: '10:00', name: 'Tuấn Kiệt', desc: 'Bó hướng dương 9 bông, giấy gói đen', info: 'Tuấn Kiệt\n0925 600 700', ship: PICKUP, price: 650000, deposit: 0, status: 'Chưa làm' },
      { time: '14:00', name: 'Phương Vy', desc: 'Lẵng hoa chúc mừng tốt nghiệp tông xanh dương', info: 'Phương Vy\n0936 700 800\nCổng chính Đại học Bách Khoa, 268 Lý Thường Kiệt, Q.10', ship: DELIVERY, price: 950000, fee: 45000, deposit: 500000, status: 'Chưa làm', note: 'Banner', noteContent: 'Banner: "Chúc mừng Tân Cử nhân Nguyễn Phương Vy".\nMàu chữ: trắng trên nền xanh navy.' },
      { time: '17:30', name: 'Đình Phong', desc: 'Bó hồng xanh 7 bông', info: 'Chị Uyên\n0948 800 900\n120 Nguyễn Thị Minh Khai, Q.3', ship: DELIVERY, price: 560000, fee: 30000, deposit: 200000, status: 'Chưa làm' },
    ],
    2: [
      { time: '10:00', name: 'Ánh Dương', desc: 'Hoa cưới cầm tay hồng trắng và baby', info: 'Ánh Dương\n0916 900 100', ship: PICKUP, price: 1500000, deposit: 700000, status: 'Chưa làm', note: 'Ghi chú', noteContent: 'Cô dâu muốn thêm ruy băng ren trắng và 2 hoa cài áo cho chú rể và phù rể.' },
      { time: '15:00', name: 'Kim Ngân', desc: 'Bình hoa để bàn tông trắng xanh', info: 'Chị Ngân\n0904 010 203\n61 Trần Quốc Thảo, Q.3', ship: DELIVERY, price: 800000, fee: 35000, deposit: 400000, status: 'Chưa làm' },
    ],
  }
}

const money = (n: number | undefined, formatted?: boolean): SheetCellValue =>
  n === undefined ? '' : formatted ? n.toLocaleString('vi-VN') : n

/** Builds the mock sheet rows (title row 1, header row 2, data from row 3). */
export function createMockSheetRows(now: Date): SheetRow[] {
  const todayIso = toISODate(now)
  const seeds = daySeeds(now)
  const offsets = Object.keys(seeds).map(Number).sort((a, b) => a - b)
  const rows: SheetRow[] = [SHEET_TITLE_ROW, SHEET_HEADER_ROW]
  let rowNumber = 3
  let codeCounter = 1
  for (const offset of offsets) {
    const iso = addDays(todayIso, offset)
    const dateText = formatDateVi(iso)
    seeds[offset].forEach((s, i) => {
      const fee = s.fee ?? 0
      const surcharge = s.surcharge ?? 0
      const remaining = s.status === 'Đã hủy' ? 0 : s.price + surcharge + fee - s.deposit
      const cells: Partial<Record<SheetColumn, SheetCellValue>> = {
        // Column A is merged per day: only the first row of the block carries the value.
        A: i === 0 ? dateText : '',
        B: !!s.packed,
        C: i + 1,
        D: s.status,
        E: weekdayShortVi(iso),
        F: `DH${iso.slice(2, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}-${String(codeCounter++).padStart(3, '0')}`,
        G: 'IG',
        H: s.name,
        I: s.desc,
        J: dateText,
        K: s.time,
        L: s.info,
        M: money(s.price, s.formatted),
        N: money(s.surcharge, s.formatted),
        O: s.ship,
        P: money(s.fee ?? (s.ship === PICKUP ? 0 : undefined), s.formatted),
        Q: money(s.deposit, s.formatted),
        R: money(remaining, s.formatted),
        S: s.note ?? 'No',
        T: s.noteContent ?? '',
        U: s.remark ?? '',
        V: Math.round(s.price * 0.08),
        W: Math.round(s.price * 0.35),
      }
      rows.push({ rowNumber: rowNumber++, cells })
    })
    // Blank separator row between day blocks (common in the real sheet).
    rows.push({ rowNumber: rowNumber++, cells: {} })
  }
  return rows
}

type Seed = ['in' | 'out', string, number] | ['in-img' | 'out-img', string, number, string]

interface ConversationSeed {
  id: string
  name: string
  folder: Conversation['folder']
  unread?: boolean
  /** Minutes ago the shop saw the latest incoming message (only when not unread). */
  seenMinutesAgo?: number
  avatar?: string
  messages: Seed[]
}

const IMG = {
  red: '/mock/bouquet-red.svg',
  pastel: '/mock/bouquet-pastel.svg',
  sunflower: '/mock/bouquet-sunflower.svg',
  receipt: '/mock/transfer-receipt.svg',
}

const D = 24 * 60

const CONVERSATION_SEEDS: ConversationSeed[] = [
  { id: 'c01', name: 'Ngọc Anh', folder: 'primary', unread: true, messages: [
    ['in-img', 'Ảnh mẫu tham khảo', 4, IMG.red],
    ['in', 'Shop ơi mẫu hoa hồng đỏ bó 20 bông như hình còn không ạ?', 3],
  ] },
  { id: 'c02', name: 'Minh Thư', folder: 'primary', seenMinutesAgo: 12, messages: [
    ['out', 'Dạ Flower Shop chào bạn ạ. Bạn cần tư vấn mẫu hoa nào ạ?', D + 30],
    ['in', 'Cho mình hỏi giá bó tulip trắng, giao chiều nay được không ạ?', 14],
  ] },
  { id: 'c03', name: 'Hoàng Long', folder: 'primary', messages: [
    ['in', 'Mình chốt mẫu baby hồng size lớn nhé shop, giao 2h chiều nay.', 60],
    ['out', 'Dạ vâng ạ. Bạn chuyển khoản cọc 300.000đ giúp shop, shop lên đơn liền ạ.', 55],
    ['in-img', 'Ảnh chuyển khoản', 26, IMG.receipt],
    ['in', 'Mình chuyển rồi nha', 25],
    ['out', 'Shop đã nhận cọc ạ. Cảm ơn bạn!', 20],
  ] },
  { id: 'c04', name: 'Thu Hà', folder: 'general', unread: true, messages: [
    ['in', 'Shop nhớ ghi thiệp giúp mình như nội dung đã gửi nhé.', 3 * 60],
    ['out', 'Dạ shop ghi thiệp rồi ạ, khoảng 13h shop giao tới người nhận.', 3 * 60 - 5],
    ['in', 'Khoảng mấy giờ shop giao tới vậy ạ? Người nhận 1h30 mới có nhà.', 6],
  ] },
  { id: 'c05', name: 'Lan Phương', folder: 'general', seenMinutesAgo: 110, messages: [
    ['out', 'Dạ hoa đã giao tới chị Thảo rồi ạ. Cảm ơn bạn đã ủng hộ shop!', D - 60],
    ['in', 'Hoa đẹp lắm shop ơi, người nhận rất thích. Cảm ơn shop nhiều nha!', 120],
  ] },
  { id: 'c06', name: 'Bảo Trâm', folder: 'requests', unread: true, messages: [
    ['in', 'Chào shop, mình muốn đặt kệ hoa khai trương cho thứ Bảy này. Shop báo giá giúp mình nhé.', 30],
  ] },
  { id: 'c07', name: 'Hoa Sỉ Giá Tốt', folder: 'requests', messages: [
    ['in', 'Chuyên cung cấp hoa sỉ giá rẻ toàn quốc, inbox để nhận bảng giá.', 3 * 60],
  ] },
  { id: 'c08', name: 'Trần Mai', folder: 'primary', seenMinutesAgo: 7, messages: [
    ['out', 'Dạ shop đã lên đơn cho bạn rồi ạ.', D + 120],
    ['in', 'Shop ơi đơn của mình giao lúc mấy giờ vậy?', 8],
  ] },
  { id: 'c09', name: 'Trần Mai', folder: 'general', messages: [
    ['out', 'Cảm ơn chị đã đặt hoa tại shop ạ.', 2 * D],
    ['in', 'Ok shop, nhớ giao đúng giờ giúp mình.', 2 * D - 10],
    ['out', 'Dạ vâng ạ.', 2 * D - 12],
  ] },
  { id: 'c10', name: 'Quốc Bảo', folder: 'primary', messages: [
    ['in', 'Bó hoa cẩm tú cầu xanh giá bao nhiêu vậy shop?', 52],
    ['out-img', 'Mẫu cẩm tú cầu', 50, IMG.pastel],
    ['out', 'Dạ mẫu này 650.000đ ạ, shop giao nội thành 30.000đ.', 50],
    ['in', 'Để mình suy nghĩ thêm nha.', 46],
    ['out', 'Dạ bạn cần thêm thông tin cứ nhắn shop nhé.', 44],
  ] },
  { id: 'c11', name: 'Thanh Tâm', folder: 'general', messages: [
    ['in', 'Mai nhớ giao đúng 8h giúp mình nha shop.', 70],
    ['out', 'Dạ vâng ạ, shop sẽ giao đúng giờ.', 65],
  ] },
  { id: 'c12', name: 'Khánh Linh', folder: 'general', messages: [
    ['in', 'Chiều 5h mình qua lấy hoa nha shop.', 3 * 60],
    ['out', 'Dạ shop chuẩn bị sẵn cho bạn ạ.', 3 * 60 - 3],
  ] },
  { id: 'c13', name: 'Đức Huy', folder: 'primary', unread: true, messages: [
    ['in', 'Shop gửi mình vài mẫu hoa tặng bạn gái với.', 30],
    ['out-img', 'Mẫu 1', 28, IMG.red],
    ['out-img', 'Mẫu 2', 28, IMG.sunflower],
    ['out', 'Dạ shop gửi bạn 2 mẫu đang có sẵn hoa ạ.', 27],
    ['in', 'Mẫu 2 đẹp quá, giá sao shop?', 20],
  ] },
  { id: 'c14', name: 'Phương Vy', folder: 'general', messages: [
    ['out', 'Shop gửi bạn nội dung banner để kiểm tra lại nhé.', D + 200],
    ['in', 'Ok shop, đúng rồi ạ.', D + 190],
    ['out', 'Dạ vâng, shop tiến hành in banner và chuẩn bị hoa cho bạn ạ.', D + 185],
  ] },
  { id: 'c15', name: 'Gia Hân', folder: 'primary', seenMinutesAgo: 30, messages: [
    ['out', 'Dạ hoa đã giao rồi ạ. Cảm ơn bạn!', 3 * D],
    ['in', 'Hoa hôm trước có 1 bông hơi héo, shop xem giúp mình với.', 35],
  ] },
  { id: 'c16', name: 'Hải Yến', folder: 'general', messages: [
    ['out', 'Dạ hoa đã giao tới chị Ngân rồi ạ.', 4 * 60],
    ['in', 'Cảm ơn shop nhiều.', 3 * 60 + 50],
    ['out', 'Dạ, shop cảm ơn bạn ạ.', 3 * 60 + 45],
  ] },
  { id: 'c17', name: 'Tuấn Kiệt', folder: 'primary', unread: true, messages: [
    ['out', 'Dạ mẫu hướng dương 9 bông giá 650.000đ ạ.', 40],
    ['in', 'Mình đặt bó này nhé, mai 10h mình qua lấy. Lát mình chuyển cọc.', 15],
  ] },
  { id: 'c18', name: 'Mỹ Duyên', folder: 'requests', unread: true, messages: [
    ['in', 'Shop có giao hoa ở Thủ Đức không ạ?', 60],
  ] },
]

export interface MockInboxData {
  conversations: Conversation[]
  messages: Record<string, Message[]>
}

export function createMockInbox(now: Date): MockInboxData {
  const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString()
  const conversations: Conversation[] = []
  const messages: Record<string, Message[]> = {}

  for (const seed of CONVERSATION_SEEDS) {
    const list: Message[] = seed.messages.map((m, i) => {
      const [dir, text, minutesAgo, img] = m as [string, string, number, string | undefined]
      const isImg = dir.endsWith('-img')
      return {
        id: `${seed.id}-m${i + 1}`,
        conversationId: seed.id,
        direction: dir.startsWith('in') ? 'incoming' : 'outgoing',
        kind: isImg ? 'image' : 'text',
        text: isImg ? undefined : text,
        imageUrl: isImg ? img : undefined,
        imageAlt: isImg ? text : undefined,
        sentAt: at(minutesAgo),
        status: 'sent',
      }
    })
    messages[seed.id] = list
    const last = list[list.length - 1]
    const lastIn = [...list].reverse().find((m) => m.direction === 'incoming')
    const lastOut = [...list].reverse().find((m) => m.direction === 'outgoing')
    conversations.push({
      id: seed.id,
      displayName: seed.name,
      avatarUrl: seed.avatar,
      folder: seed.folder,
      unread: !!seed.unread,
      lastMessageAt: last.sentAt,
      lastMessagePreview: previewOf(last),
      lastMessageDirection: last.direction,
      lastIncomingAt: lastIn?.sentAt,
      lastOutgoingAt: lastOut?.sentAt,
      seenAt: seed.unread ? undefined : seed.seenMinutesAgo !== undefined ? at(seed.seenMinutesAgo) : lastIn?.sentAt,
      instagramUrl: `https://www.instagram.com/direct/t/${seed.id}/`,
    })
  }
  return { conversations, messages }
}

export function previewOf(m: Pick<Message, 'kind' | 'text' | 'direction'>): string {
  const prefix = m.direction === 'outgoing' ? 'Bạn: ' : ''
  if (m.kind === 'image') return `${prefix}[Hình ảnh]`
  return `${prefix}${(m.text ?? '').replace(/\s+/g, ' ').trim()}`
}

/** Sample incoming messages used by Demo Tools. */
export const DEMO_INCOMING_TEXTS = [
  'Shop ơi cho mình hỏi chút ạ.',
  'Đơn của mình tới đâu rồi shop?',
  'Mình muốn đổi giờ nhận hoa sang 5h chiều được không?',
  'Hoa đẹp quá, cảm ơn shop nhé!',
  'Shop còn mẫu hoa hồng pastel không ạ?',
]
