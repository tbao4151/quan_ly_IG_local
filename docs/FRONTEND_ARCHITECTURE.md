# Kiến trúc Frontend — Flower CRM

## 1. Tổng quan kiến trúc

Flower CRM được thiết kế theo kiến trúc phân lớp rõ ràng nhằm tách biệt hoàn toàn **Giao diện người dùng (React UI)**, **Trạng thái ứng dụng (Zustand Stores)**, **Quy tắc nghiệp vụ thuần túy (Domain Layer)** và **Lớp giao tiếp dữ liệu (Service Interfaces)**.

```mermaid
flowchart TD
  UI["React Features & Components (inbox, orders, notifications, settings)"]
  Stores["Zustand Stores (src/stores/*)"]
  Domain["Pure Domain Rules & Sheet Adapter (src/domain/*)"]
  Registry["Service Registry: getServices() (src/services/registry.ts)"]
  Interfaces["Service Interfaces (src/services/interfaces/index.ts)"]
  Mock["Phase 1: Mock & Local Services (src/services/mock/*)"]
  Real["Phase 2 (Codex): Chrome Browser Agent + Google Sheets Backend"]

  UI --> Stores
  UI --> Domain
  Stores --> Domain
  Stores --> Registry
  Registry --> Interfaces
  Interfaces -. "Dev và test (isMock = true)" .-> Mock
  Interfaces -. "Production (isMock = false)" .-> Real
```

Không một component giao diện nào import trực tiếp từ `src/mocks/dataset.ts` (ngoại trừ `DemoToolsPopover` chỉ tồn tại ở chế độ `DEV`). Bản production dùng src/services/live.ts và src/app/workspace.ts nhận snapshot SSE, không seed dữ liệu demo hoặc chạy timer nhắc frontend. Registry thay thế toàn bộ `Mock*Service` bằng kết nối Backend thật thông qua `src/services/registry.ts` mà không cần viết lại bất kỳ màn hình nào.

---

## 2. Cấu trúc thư mục

```text
quan_ly_IG_local/
├── .github/workflows/frontend-ci.yml   # GitHub Actions CI
├── docs/                               # Tài liệu kiến trúc, nghiệp vụ, mapping & bàn giao
├── e2e/flower-crm.spec.ts              # Kiểm thử giao diện Playwright trên 5 viewport laptop
├── public/                             # Favicon & ảnh hoa SVG giả lập cho chế độ mock
├── src/
│   ├── app/App.tsx                     # Root lifecycle, theme sync, event subscriptions & reminder ticker
│   ├── components/
│   │   ├── layout/                     # AppShell (100vw × 100vh), Sidebar (118–126px, đúng 4 mục)
│   │   ├── shared/                     # Avatar, NoteContentModal, AppsScriptPromptDialog, DatePickerPopover, ResizableSplitHandle, DemoToolsPopover
│   │   └── ui/                         # Design System primitives (Button, Badge, Input, Checkbox, Switch, Slider, Dialog, ConfirmDialog, Select, Popover, Tooltip, Skeleton)
│   ├── domain/                         # Pure TypeScript business rules (có unit tests độc lập)
│   │   ├── classification.ts           # Phân loại ưu tiên, tính phút chưa phản hồi, điều kiện xác nhận cọc
│   │   ├── nameMatching.ts             # Chuẩn hóa Unicode NFC & đối chiếu tên hiển thị Instagram ↔ Cột H
│   │   ├── notificationRules.ts        # 5 loại thông báo, mẫu câu đọc tiếng Việt & tính nhắc giao hoa
│   │   ├── orderRules.ts               # Trạng thái đơn, lọc đơn, kiểm tra Note, tách dòng cột Thông tin
│   │   ├── settingsRules.ts            # Cấu hình mặc định, chuẩn hóa & kiểm tra hợp lệ URL/số phút
│   │   └── sheetMapping.ts             # Mapping 23 cột A..W từ Google Sheets sang Order & địa chỉ ô ghi B/D
│   ├── features/
│   │   ├── inbox/                      # Hộp thư 3 panel kéo chỉnh kích thước + thu gọn panel đơn hàng
│   │   ├── orders/                     # Thanh công cụ ngày/lọc + Bảng đơn hàng đúng 12 cột cố định header
│   │   ├── notifications/              # Trung tâm thông báo & Panel đọc thử 5 mẫu giọng nói tiếng Việt
│   │   └── settings/                   # 4 nhóm cấu hình trình bày 2 cột ngang cho màn hình laptop
│   ├── hooks/                          # useNow (đồng hồ thời gian thực + bù offset dev), useCreateOrderLauncher
│   ├── mocks/dataset.ts                # Tập dữ liệu giả lập đầy đủ các tình huống biên
│   ├── services/
│   │   ├── interfaces/index.ts         # Hợp đồng TypeScript cho 7 services
│   │   ├── mock/                       # MockInboxService, MockGoogleSheetsService, SheetOrderService, MockBrowserAgentService, LocalSettingsService, LocalNotificationService, WebSpeechService
│   │   └── registry.ts                 # Điểm khởi tạo & tiêm phụ thuộc duy nhất
│   ├── stores/                         # 6 Zustand stores dùng chung toàn ứng dụng
│   ├── styles/globals.css              # Tailwind CSS v4, biến màu Light/Dark, font Inter tiếng Việt, thanh cuộn mảnh
│   ├── test/                           # Thiết lập Vitest & bài kiểm thử luồng liên màn hình
│   └── utils/                          # Định dạng ngày giờ tiếng Việt, tiền tệ VNĐ, clipboard, clock
├── run.bat                             # Script khởi chạy local Windows + mở Chrome App Mode phóng to
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── vite.config.ts
```

---

## 3. Quản lý trạng thái (Zustand Stores)

Ứng dụng tuân thủ nguyên tắc **Single Source of Truth** — không nhân bản dữ liệu đơn hàng hay hội thoại ở nhiều store:

| Store | Trách nhiệm | Nguồn dữ liệu |
|---|---|---|
| `useOrdersStore` | Danh sách `orders`, `statusOptions`, ngày đang xem (`selectedDate`), bộ lọc bảng, thao tác `togglePacked` và `changeStatus`. | `OrderService` (`GoogleSheetsService`) |
| `useInboxStore` | Danh sách `conversations`, `messagesByConversation`, hội thoại đang chọn, tab hộp thư (`all`/`primary`/`general`/`requests`), bộ lọc ưu tiên, thao tác gửi tin/chuyển hộp thư/đánh dấu chưa đọc. | `InboxService` (Browser Agent) |
| `useSettingsStore` | Cấu hình ứng dụng (`AppSettings`), liên kết đơn thủ công khi trùng tên (`manualLinks`), trạng thái kiểm tra Sheets, danh sách giọng đọc tiếng Việt. | `SettingsService` & `SpeechService` |
| `useNotificationsStore` | Lịch sử thông báo, tập `firedKeys` chống trùng nhắc việc, xử lý sự kiện tin nhắn mới và `evaluateReminders`. | `NotificationService` (Local) |
| `useAgentStore` | Trạng thái 3 tab nguồn Chrome Browser Agent (`Chính`, `Chung`, `Chờ / Spam`) và thao tác kết nối lại. | `BrowserAgentService` |
| `useNavigationStore` | Màn hình đang mở (`inbox`/`orders`/`notifications`/`settings`), kích thước kéo chỉnh 2 panel bên của Hộp thư, trạng thái thu gọn panel đơn hàng và `highlightedOrderId`. | Local UI State (`localStorage`) |

Nhờ `InboxScreen` tính `ConversationView` trực tiếp từ `(inboxStore.conversations, ordersStore.orders, settingsStore.manualLinks, now)`, bất kỳ thay đổi nào ở màn hình **Đơn hàng** (ví dụ chuyển trạng thái đơn sang `Đã giao`) đều cập nhật tức thời nhóm `Hậu mãi` / `Đã đặt hàng` ở màn hình **Hộp thư**.

---

## 4. Thiết kế Desktop Layout & Tối ưu Laptop

- **Khung hiển thị:** `h-screen w-screen overflow-hidden` sử dụng trọn vẹn 100% chiều ngang và chiều cao cửa sổ Chrome App Mode, không có `max-width`, không cuộn trang ngoài.
- **Vùng cuộn độc lập:** Danh sách hội thoại, khung tin nhắn chat, panel thông tin đơn hàng, bảng đơn hàng (với `thead sticky top-0`), danh sách thông báo và trang cài đặt đều có `min-h-0 overflow-y-auto` riêng.
- **Cân đối chiều rộng tự động trên laptop (`1280×720` → `1920×1080`):**
  - Sidebar trái giữ gọn `118px` (`126px` ở màn hình `xl`).
  - Trong Hộp thư, `ResizeObserver` giới hạn tổng chiều rộng panel trái + panel phải để khung chat ở giữa luôn giữ tối thiểu `360px` ngay cả ở độ phân giải `1280×720` (tương đương màn hình Full HD phóng 150% trên Windows).
  - Trong Đơn hàng, `colgroup` của 12 cột được tính toán tổng độ rộng tối thiểu `< 1110px` giúp hiển thị đủ 12 cột không sinh thanh cuộn ngang ở `1280×720` mà vẫn giữ cỡ chữ `12.5px` rõ nét và cho phép cột `Mô tả`, `Thông tin` tự giãn rộng trên màn hình lớn.
- **Chế độ Sáng / Tối:** Đồng bộ qua class .dark khi store nhận theme. Bản production lấy cài đặt từ backend. Không dùng script inline.
