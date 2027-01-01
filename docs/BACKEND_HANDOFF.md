# Tài liệu Bàn giao Backend cho Codex (`BACKEND_HANDOFF.md`)

Tài liệu này cung cấp toàn bộ đặc tả kỹ thuật để Codex triển khai giai đoạn Backend (Chrome Browser Agent + Google Sheets Integration) khớp trực tiếp với Frontend hiện có mà không phải sửa lại giao diện.

---

## 1. Tổng quan hiện trạng bàn giao

- **Đã hoàn thành 100% ở giai đoạn Frontend:**
  - Giao diện Desktop Workspace 4 màn hình (`Hộp thư`, `Đơn hàng`, `Thông báo`, `Cài đặt`), Light/Dark/System theme, tối ưu cho 5 độ phân giải laptop (`1920×1080`, `1536×864`, `1440×900`, `1366×768`, `1280×720`).
  - Toàn bộ business logic thuần túy tại `src/domain/*` (chuẩn hóa tên tiếng Việt NFC, đối chiếu cột H, xử lý trùng tên thủ công, phân loại ưu tiên, xác nhận cọc, tính phút chưa phản hồi, tính mốc nhắc trước giờ giao hoa, adapter 23 cột Google Sheets).
  - Toàn bộ Zustand stores (`src/stores/*`) và đồng bộ trạng thái tức thời giữa Hộp thư ↔ Đơn hàng ↔ Thông báo ↔ Cài đặt.
  - Web Speech API đọc thông báo tiếng Việt (`WebSpeechService`) và lưu trữ cấu hình local (`LocalSettingsService`, `LocalNotificationService`).
  - Script khởi chạy `run.bat`, bộ unit/workflow tests (`Vitest`) và bộ E2E browser tests (`Playwright`).
- **Đang là Mock (cần Codex thay thế bằng Backend thật):**
  - `MockInboxService` (`src/services/mock/MockInboxService.ts`)
  - `MockBrowserAgentService` (`src/services/mock/MockBrowserAgentService.ts`)
  - `MockGoogleSheetsService` (`src/services/mock/MockGoogleSheetsService.ts`)

---

## 2. Điểm kết nối duy nhất (`src/services/registry.ts`)

Frontend chỉ truy cập các service thông qua `getServices()` trong `src/services/registry.ts`, trả về đối tượng `AppServices` (`src/services/interfaces/index.ts`):

```ts
export interface AppServices {
  inbox: InboxService
  orders: OrderService
  sheets: GoogleSheetsService
  browserAgent: BrowserAgentService
  notifications: NotificationService
  speech: SpeechService
  settings: SettingsService
  isMock: boolean
}
```

Khi Codex triển khai xong các client gọi tới local Backend server (ví dụ HTTP + WebSocket tại `127.0.0.1:<backend_port>`):
1. Viết các class thực thi `InboxService`, `GoogleSheetsService`, `BrowserAgentService` trong `src/services/real/` (hoặc `src/services/api/`).
2. Tái sử dụng `new SheetOrderService(realSheetsService)` cho `orders` (vì `SheetOrderService` chỉ gọi `GoogleSheetsService` và `mapSheetRows`).
3. Khởi tạo chúng trong `createServices()` tại `src/services/registry.ts` với `isMock: false` (giữ `createMockServices()` cho môi trường unit test / E2E UI test khi biến `VITE_USE_MOCK=true`).

---

## 3. Chi tiết các Service Interface cần triển khai thật

### 3.1. `GoogleSheetsService`

```ts
export interface GoogleSheetsService {
  testConnection(config: SheetsSettings): Promise<SheetsConnectionState>
  readRows(): Promise<SheetRow[]>
  writeCell(rowNumber: number, column: 'B' | 'D', value: string | boolean): Promise<void>
  readStatusOptions(): Promise<OrderStatus[]>
  getLastSyncAt(): string | null
}
```

- **Tách `spreadsheetId` từ `config.sheetUrl`:** hỗ trợ URL đầy đủ dạng `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit...`.
- **`readRows()`:**
  - Đọc dải `'<tabName>'!A1:W` với `valueRenderOption = FORMATTED_VALUE` để:
    - Cột `R` (`Còn lại`) trả về đúng kết quả hiển thị của công thức trên Sheets.
    - Cột `K` (`Giờ nhận`) và `A`, `J` (`Ngày`) giữ đúng chuỗi ngày/giờ hiển thị (`parseSheetDate` và `parseSheetTime` trong `src/utils/date.ts` hỗ trợ cả `dd/MM/yyyy`, ISO và serial number).
    - Cột `B` (`Gói`) trả về `"TRUE"` / `"FALSE"` hoặc boolean (`parseCheckbox` xử lý cả hai).
  - Chuyển mỗi dòng thành `SheetRow { rowNumber, cells: { A, B, ..., W } }` (lưu ý `rowNumber` là số thứ tự dòng **1-based** thực tế trên trang tính: tiêu đề cột là dòng `2`, dữ liệu bắt đầu từ dòng `3`).
- **`readStatusOptions()`:**
  - Đọc danh sách giá trị Data Validation (`ONE_OF_LIST`) của cột `D` (`D3:D`) thông qua `spreadsheets.get(includeGridData=true)` hoặc tập giá trị duy nhất đang có + fallback `['Chưa làm', 'Đang làm', 'Đã làm', 'Đang giao', 'Đã giao', 'Đã hủy']`.
  - Xác nhận lại với trang tính thực tế các chuỗi tương đương `Đã giao` và `Đã hủy` trong `DELIVERED_STATUSES` / `CANCELLED_STATUSES` (`src/domain/orderRules.ts`).
- **`writeCell(rowNumber, column, value)`:**
  - Chỉ cho phép `column` là `'B'` hoặc `'D'`.
  - Sử dụng `cellAddress(tabName, field, rowNumber)` (`src/domain/sheetMapping.ts`).
  - Trước khi ghi, kiểm tra cột `F` (`Mã đơn`) hoặc cột `H` (`Tên khách`) tại `rowNumber` để phòng trường hợp trang tính vừa có dòng mới chèn lên trên.
- **`testConnection(config)`:**
  - Kiểm tra xác thực Google + quyền truy cập `spreadsheetId` + sự tồn tại của `tabName` + kiểm tra tiêu đề dòng 2 bằng `validateHeaders(row2)` (`src/domain/sheetMapping.ts`). Trả về `status: 'connected'` hoặc `'error'` kèm thông báo tiếng Việt rõ ràng.

---

### 3.2. `BrowserAgentService` & Quản lý 3 Tab Instagram trên Chrome

```ts
export interface BrowserAgentService {
  getStatuses(): Promise<AgentSourceState[]>
  reconnect(source: InboxFolder): Promise<AgentSourceState>
  subscribe(listener: (state: AgentSourceState) => void): Unsubscribe
  openThread(conversation: Conversation): Promise<void>
  openExternal(url: string): Promise<void>
}
```

- **Ràng buộc bắt buộc:**
  - Điều khiển trình duyệt Chrome thật thông qua Chrome DevTools Protocol / Playwright attach vào một **Chrome User Data Profile cục bộ** riêng trên máy người dùng (thư mục nằm trong `.gitignore`, ví dụ `chrome-profile/` hoặc `%LOCALAPPDATA%\FlowerCRM\chrome-profile`).
  - **Không** dùng Instagram API, Meta API hoặc private API.
  - **Không** vượt CAPTCHA, không tự điền mật khẩu, không can thiệp 2FA/checkpoint.
- **Mô hình 3 tab Instagram:**
  1. `primary`: Mở `https://www.instagram.com/direct/inbox/` (tab Chính).
  2. `general`: Mở hộp thư **Chung** (General tab trong Instagram Direct).
  3. `requests`: Mở `https://www.instagram.com/direct/requests/` (Tin nhắn chờ / Spam).
- **Trạng thái nguồn (`AgentConnectionStatus`):**
  - `disconnected`: Chưa khởi chạy hoặc đã đóng kết nối.
  - `connecting`: Đang mở/kết nối tab Chrome.
  - `connected`: Đã vào đúng giao diện Direct Inbox của tab tương ứng.
  - `login_required`: Phát hiện màn hình đăng nhập Instagram hoặc yêu cầu xác minh của người dùng → tạm dừng tự động hóa trên tab đó và báo lên UI để người dùng đăng nhập trực tiếp trên cửa sổ Chrome.
  - `lost`: Tab bị đóng hoặc mất kết nối CDP.
  - `error`: Không tìm thấy selector DOM mong đợi hoặc lỗi trình duyệt.
- **`openThread(conversation)`:** Đưa cửa sổ Chrome chứa Instagram lên trước và mở đúng thread `conversation.instagramUrl`.
- **`openExternal(url)`:** Mở URL ngoài (như Google Apps Script Web App tạo đơn hàng) trong trình duyệt Chrome của người dùng.

---

### 3.3. `InboxService` (Thao tác & Đồng bộ Instagram Direct qua DOM)

```ts
export interface InboxService {
  listConversations(): Promise<Conversation[]>
  getMessages(conversationId: string): Promise<Message[]>
  sendMessage(conversationId: string, input: OutgoingMessageInput): Promise<Message>
  markAsRead(conversationId: string): Promise<Conversation>
  markAsUnread(conversationId: string): Promise<Conversation>
  acceptRequest(conversationId: string): Promise<Conversation>
  moveToGeneral(conversationId: string): Promise<Conversation>
  moveToPrimary(conversationId: string): Promise<Conversation>
  subscribe(listener: (event: InboxEvent) => void): Unsubscribe
}
```

#### Các trường dữ liệu cần đọc từ DOM Instagram:
- `id`: Thread ID lấy từ đường dẫn `/direct/t/<threadId>/` (hoặc khoá định danh ổn định của dòng hội thoại).
- `displayName`: Tên hiển thị của khách hàng trên danh sách/tiêu đề hội thoại (đây là trường dùng để đối chiếu với cột H trên Google Sheets).
- `avatarUrl`: URL ảnh đại diện `<img>` của khách (nếu hết hạn hoặc bị chặn CORS, UI đã có sẵn cơ chế tự fallback về chữ viết tắt màu trong `Avatar.tsx`).
- `folder`: `'primary' | 'general' | 'requests'` tùy tab nguồn phát hiện hội thoại.
- `unread`: `true` nếu dòng hội thoại trên Instagram có chấm xanh / chữ đậm chưa đọc.
- `seenAt`: Thời điểm tài khoản shop đã mở xem tin nhắn đến gần nhất (nếu hội thoại đang đã đọc mà tin cuối là của khách và chưa có `seenAt` trước đó, ghi nhận mốc thời gian phát hiện vào bộ nhớ local của Backend để tính `Chưa phản hồi`).

#### Các thao tác cần thực hiện trên giao diện Chrome khi người dùng bấm nút trên CRM:
1. **`sendMessage(conversationId, input)`:** Mở thread trên Chrome, focus ô nhập tin nhắn của Instagram, nhập văn bản (hoặc đính kèm tệp ảnh nếu `input.image` được truyền) và nhấn gửi như thao tác người dùng thật.
2. **`markAsRead(conversationId)`:** Mở thread trên Instagram để trạng thái chưa đọc được xóa tự nhiên.
3. **`markAsUnread(conversationId)`:** Mở menu thao tác của hội thoại trên Instagram Direct và kích hoạt đúng nút **`Mark as unread` / `Đánh dấu là chưa đọc`** gốc của Instagram (không chỉ gán cờ nội bộ trong CRM).
4. **`acceptRequest(conversationId)`:** Trong thread thuộc `requests`, nhấn nút **`Accept` / `Chấp nhận`** trên giao diện Instagram và chọn đưa vào **`Primary` / `Chính`**.
5. **`moveToGeneral(conversationId)`:** Trong thread thuộc `primary`, kích hoạt nút **`Move to General` / `Chuyển sang Chung`** trên giao diện Instagram.
6. **`moveToPrimary(conversationId)`:** Trong thread thuộc `general`, kích hoạt nút **`Move to Primary` / `Chuyển vào Chính`** trên giao diện Instagram.

#### Các sự kiện thời gian thực (`InboxEvent`) cần đẩy lên Frontend (qua WebSocket / SSE):
- `{ type: 'message.received', conversation, message }`: Khi DOM Observer phát hiện tin nhắn mới từ khách → Frontend tự động cập nhật danh sách hội thoại, khung chat, phát thông báo trong ứng dụng và đọc giọng nói tiếng Việt theo đúng nhóm khách (`Đã đặt hàng` / `Đang tư vấn` / `Hậu mãi`).
- `{ type: 'conversation.updated', conversation }`: Khi người dùng thao tác trực tiếp trên tab Instagram Chrome (ví dụ tự trả lời, tự chuyển sang Chung, hoặc tự đánh dấu chưa đọc trên Instagram) → đồng bộ ngược về UI CRM.
- `{ type: 'conversation.seen', conversationId, seenAt }`: Khi hội thoại chuyển từ chưa đọc sang đã xem trên Instagram → kích hoạt bộ đếm `Chưa phản hồi`.

---

## 4. Đồng bộ trạng thái giữa Hộp thư và Đơn hàng

- Frontend đã cài đặt sẵn cơ chế phản ứng hai chiều qua Zustand:
  - Khi `ordersStore` nhận danh sách `Order[]` mới (từ `sync()` hoặc polling/webhook định kỳ từ Backend Google Sheets), mọi phân loại `Đã đặt hàng`, `Hậu mãi`, `Khách hàng mới`, nút `Xác nhận đã cọc, chuyển Chung` và bộ đếm `Nhắc trước giờ giao hoa` tự động tính lại ngay lập tức.
- **Khuyến nghị cho Backend:** Bổ sung cơ chế polling nhẹ Google Sheets (ví dụ mỗi `20–30 giây` khi ứng dụng đang mở, kèm nút `Đồng bộ Google Sheets` / `Kiểm tra lại Google Sheets` gọi tức thời) để đơn mới vừa tạo từ Google Apps Script xuất hiện tự động trên CRM.

---

## 5. Cấu hình cần lưu cục bộ (Local Persistence)

1. `AppSettings` (`src/types/settings.ts`):
   - `sheets`: `{ sheetUrl, tabName, appsScriptUrl }`
   - `speech`: `{ enabled, voiceURI, volume, rate, readMessageContent }`
   - `notificationTypes`: bật/tắt thông báo & giọng nói cho 5 loại
   - `reminders`: `{ unansweredMinutes, deliveryReminderMinutes }`
   - `theme`: `'light' | 'dark' | 'system'`
2. `manualLinks`: `Record<conversationId, orderId>` — lựa chọn đơn thủ công của nhân viên khi có khách trùng tên.
3. Lịch sử thông báo & `firedKeys` (`dedupeKey` cho nhắc giao hoa và chưa phản hồi).
4. Metadata `seenAt` của từng `conversationId` ở phía Backend Browser Agent để không mất bộ đếm `Chưa phản hồi` khi tải lại trang.

---

## 6. Cập nhật `run.bat` ở giai đoạn Backend

Hiện tại `run.bat` đã thực hiện:
1. Kiểm tra `node` & `npm`, tự chạy `npm install` nếu thiếu `node_modules`.
2. Khởi chạy Vite server tại `http://127.0.0.1:5173` và chờ server sẵn sàng.
3. Mở cửa sổ **Flower CRM** bằng Chrome App Mode ở trạng thái phóng to (`--app=http://127.0.0.1:5173 --start-maximized`).

Ở giai đoạn Backend, Codex mở rộng `run.bat` để:
- Khởi chạy đồng thời tiến trình Backend cục bộ.
- Khởi chạy / kết nối phiên Chrome của Browser Agent với 3 tab Instagram (`Chính`, `Chung`, `Chờ / Spam`) trên Chrome User Profile cục bộ.

---

## 7. Danh sách các vấn đề cần kiểm thử thực tế trên tài khoản Instagram Business/Professional của Shop

1. **Khác biệt giao diện ngôn ngữ Instagram Web (Tiếng Việt vs Tiếng Anh):** Các nút `Primary`/`Chính`, `General`/`Chung`, `Requests`/`Tin nhắn đang chờ`, `Mark as unread`/`Đánh dấu là chưa đọc`, `Move to General`/`Chuyển sang Chung` có thể đổi nhãn theo ngôn ngữ tài khoản — nên ưu tiên selector dựa trên cấu trúc `role`, `href` (`/direct/inbox/`, `/direct/requests/`, `/direct/t/<id>/`) kết hợp bảng từ khóa song ngữ Việt–Anh.
2. **Tài khoản cá nhân vs Tài khoản Chuyên nghiệp (Professional Account):** Chỉ tài khoản Instagram Professional mới có cấu trúc 2 tab `Chính` (`Primary`) và `Chung` (`General`). Cần xử lý thông báo lỗi rõ ràng nếu tài khoản đang đăng nhập chưa bật chế độ Professional.
3. **Danh sách hội thoại ảo hóa (Virtualized List):** Instagram Direct chỉ render các hội thoại nằm trong vùng cuộn hiện tại của danh sách bên trái — Browser Agent cần đọc vùng hiển thị đầu tiên và hỗ trợ cuộn/tìm kiếm nhẹ nhàng theo tốc độ người dùng thật.
4. **Tốc độ thao tác tự nhiên:** Giữ độ trễ hợp lý khi chuyển tab hoặc gửi tin nhắn, không spam request hoặc cuộn DOM liên tục ở tần suất cao để đảm bảo an toàn cho tài khoản cửa hàng.
