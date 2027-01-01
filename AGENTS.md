# AGENTS.md — Hướng dẫn tiếp quản dự án Flower CRM cho Codex

Tài liệu này quy định phạm vi, kiến trúc, quy tắc nghiệp vụ và các giới hạn kỹ thuật bắt buộc khi Codex (hoặc các kỹ sư tiếp theo) tiếp quản repository `quan_ly_IG_local` để triển khai giai đoạn Backend.

---

## 1. Phạm vi dự án

- **Tên ứng dụng:** Flower CRM — Local Desktop Workspace.
- **Mục đích:** Công cụ vận hành nội bộ trên laptop Windows cho cửa hàng bán hoa qua Instagram, phục vụ tư vấn khách hàng, kiểm tra đơn hàng, gói hoa, giao nhận và thông báo nhắc việc hằng ngày.
- **Mô hình chạy:** Ứng dụng chạy **local trên Windows** thông qua `run.bat`, hiển thị bằng **Chrome App Mode** (`--app=http://127.0.0.1:5173 --start-maximized`).
- **Không phải:** Website thương mại điện tử công khai, không phải Chrome Extension, không phải ứng dụng Electron, không triển khai lên hosting công khai.
- **Nguồn dữ liệu nghiệp vụ duy nhất:** Google Sheets (không tạo cơ sở dữ liệu đơn hàng hay khách hàng độc lập).

---

## 2. Yêu cầu tuân thủ và an toàn tuyệt đối (BẮT BUỘC)

1. **KHÔNG sử dụng Instagram API, Meta Graph API hoặc bất kỳ private/unofficial HTTP API nào của Instagram.**
2. **Thao tác Instagram qua giao diện trình duyệt Chrome thật (Browser Agent):**
   - Mọi thao tác đọc danh sách hội thoại, đọc tin nhắn, gửi tin nhắn, đánh dấu chưa đọc (`Mark as unread`), chấp nhận tin nhắn chờ và chuyển hộp thư (`Chính` ↔ `Chung`) phải thực hiện trên DOM giao diện web Instagram thật trong Chrome (sử dụng Chrome profile cục bộ mà người dùng đã tự đăng nhập).
3. **KHÔNG vượt rào bảo mật hoặc chống bot:**
   - Tuyệt đối không triển khai cơ chế giải hoặc vượt CAPTCHA, né checkpoint, giả mạo fingerprint hoặc vượt qua biện pháp bảo vệ của Instagram/Google.
   - Khi Instagram yêu cầu đăng nhập lại hoặc xác minh, Browser Agent phải dừng tự động hóa, cập nhật trạng thái `login_required` về UI để người dùng trực tiếp thao tác trên cửa sổ Chrome.
4. **KHÔNG yêu cầu hoặc lưu trữ thông tin nhạy cảm trong UI/Git:**
   - Không tạo ô nhập mật khẩu Instagram, Cookie, Session ID, Meta Access Token trong giao diện.
   - Không commit Chrome User Profile, cookie, thông tin xác thực Google (`.json` service account / OAuth token), file `.env` thật hoặc dữ liệu khách hàng thật lên Git.

---

## 3. Những phần Giao diện (Frontend) cần bảo toàn

Giao diện hiện tại đã được hoàn thiện và phê duyệt theo đúng thiết kế Desktop Productivity Workspace:

- **KHÔNG tự ý thay đổi bố cục, màu sắc, typography hoặc luồng UI đã được phê duyệt.**
- **Giữ nguyên đúng 4 mục điều hướng bên trái:** `Hộp thư`, `Đơn hàng`, `Thông báo`, `Cài đặt` (chiều rộng sidebar gọn `118–126px`).
- **KHÔNG tự ý thêm các module ngoài phạm vi:**
  - Không tạo Dashboard tổng quan riêng, Quản lý khách hàng, Lịch sử mua hàng, Quản lý doanh thu, Quản lý kho, Quản lý sản phẩm, Lịch giao hàng riêng, Quản lý nhân viên, hay Đăng nhập/Đăng ký.
- **KHÔNG thêm nút chuyển đổi bố cục rộng/thường** hoặc giới hạn `max-width`.
- **Giữ nguyên đúng 12 cột bảng Đơn hàng theo thứ tự:**
  `Gói | Tình trạng | Tên | Mô tả | Giờ | Thông tin | Ship | Giá | Tiền ship | Cọc | Còn lại | Note`
  Tuyệt đối không thêm cột `STT`, `Mã đơn`, `Ngày đặt`, `Ngày giao`, `MXH`, `Phụ phí`, `Ghi chú`, `Vốn`, `Thao tác` hay nút `Chi tiết`.
- **Không dùng emoji** trong giao diện và **không dùng `window.alert()` / `window.confirm()`**.

---

## 4. Quy tắc nghiệp vụ bắt buộc

Chi tiết đầy đủ nằm tại `docs/BUSINESS_RULES.md`. Tóm tắt các bất biến quan trọng:

1. **Đối chiếu khách hàng bằng Tên hiển thị Instagram ↔ Cột H (`Tên khách`) trên Google Sheets:**
   - Chuẩn hóa Unicode `NFC`, loại bỏ ký tự ẩn, gộp khoảng trắng và so khớp không phân biệt hoa/thường theo locale `vi-VN` (`src/domain/nameMatching.ts`), **giữ nguyên dấu tiếng Việt**.
   - **Không** dùng tên người nhận trong cột L (`Thông tin`) để đối chiếu khách đặt hoa.
   - Nếu trùng nhiều đơn đang xử lý và không xác định được duy nhất, phải giữ trạng thái `ambiguous` để người dùng chọn thủ công — **không tự chọn ngẫu nhiên**.
2. **Thứ tự ưu tiên phân loại hội thoại (`src/domain/classification.ts`):**
   - Nếu khách vừa có đơn đang xử lý vừa có đơn cũ `Đã giao`, bắt buộc xếp vào nhóm **`Đã đặt hàng`** (ưu tiên cao hơn `Hậu mãi`).
   - `Hậu mãi` là phân loại nghiệp vụ của CRM dành cho khách chỉ có đơn `Đã giao` (khách có thể nằm ở `Chính` hoặc `Chung`).
   - `Chưa phản hồi` là trạng thái bổ sung khi tin nhắn cuối cùng từ khách đã được xem (có `seenAt` đã xác minh, vẫn giữ khi đánh dấu chưa đọc lại) nhưng shop chưa trả lời quá số phút cấu hình (mặc định `5` phút).
3. **Xác nhận cọc (`Chính` → `Chung`):**
   - Chỉ hiển thị nút `Xác nhận đã cọc, chuyển Chung` khi khách đang ở `Chính`, có 1 đơn đang xử lý khớp tên và `Cọc > 0`.
   - **Không bao giờ tự động chuyển khách sang `Chung`** chỉ vì thấy cột `Cọc > 0`; bắt buộc có hộp thoại xác nhận từ người dùng.
4. **Bảo toàn dữ liệu và công thức trên Google Sheets:**
   - Giữ nguyên thứ tự dòng từ Google Sheets (đã được sắp xếp theo giờ nhận hoa).
   - **Không tự tính lại cột `Còn lại` (cột R)** ở Frontend hay Backend — hiển thị đúng giá trị đọc từ Sheets.
   - Chỉ ghi vào **cột B (`Gói`)** và **cột D (`Tình trạng`)** của dòng đơn tương ứng; tuyệt đối không ghi đè công thức, định dạng, dropdown validation hay các ô gộp (`merged cells` ở cột A).
5. **Tạo đơn hàng:**
   - Nút `Tạo đơn hàng` chỉ mở đường dẫn Google Apps Script Web App cấu hình trong `Cài đặt` (không tạo form nhập đơn trong ứng dụng).

---

## 5. Kiến trúc hiện tại và điểm thay thế Service

```text
src/
├── app/App.tsx                   # Khởi tạo và nhận cập nhật từ workspace.ts
├── types/                        # TypeScript interfaces (inbox, order, notification, settings)
├── domain/                       # Pure business rules & Google Sheets adapter (không phụ thuộc React)
├── services/
│   ├── interfaces/index.ts       # 7 hợp đồng service chuẩn cho Backend triển khai
│   ├── mock/                     # Mock cho dev/test, Web Speech chỉ chọn giọng local
│   └── registry.ts               # Composition root duy nhất: getServices() / setServices()
├── stores/                       # Zustand stores (inbox, orders, notifications, settings, agent, navigation)
├── components/                   # Design system primitives (ui/), shared modals/widgets, desktop layout
└── features/                     # 4 màn hình: inbox/, orders/, notifications/, settings/
```

### Thử nghiệm Chrome gốc trên Windows

- Xem `docs/NATIVE_CHROME_INTEGRATION.md`. Chỉ dùng cửa sổ độc lập ghép theo hình học panel. SetParent chỉ dành cho thử nghiệm hồ sơ tạm. Không gắn Chrome thật làm con hay đưa lên trên toàn hệ thống.
- Không nhận HWND, PID, câu lệnh, URL tùy ý hoặc selector từ frontend. Rà lại quyền sở hữu cửa sổ, sandbox và cơ chế khôi phục sau mỗi thay đổi launcher.
- Bản native chỉ điều hướng theo yêu cầu người dùng. Không mở hội thoại chỉ để lấy ID. Phải kiểm tra lại phần tử, tài khoản, nguồn và thông tin xem trước. Không đổi thẻ khi có bản nháp. Gửi, tải tệp và chuyển hộp thư qua giao diện Instagram do người dùng điều khiển.
- Chạy `node scripts/native/probe.mjs` với hồ sơ tạm và `scripts/native/measure.ps1` với ứng dụng đang mở khi kiểm tra trên Windows. CI chỉ chạy fixture cục bộ.

### Backend local

- Xem server/, src/services/live.ts và src/app/workspace.ts. Dùng Fastify cùng origin, Zod và node:sqlite trên Node 24.15+. Chạy UI và backend đã build bằng run.bat. Không phục vụ dist-ssr qua HTTP.
- Không thêm đường dẫn ghi theo dòng tùy ý. Giữ đối chiếu mã và phiên bản, từ chối ô công thức, ô gộp và validation không hỗ trợ. Đơn chỉ nằm trong cache RAM.
- Giữ lệnh Instagram qua CommandQueue và DOM Chrome. Không tự mở thread khi khởi động. Chặn lệnh nếu chưa xác minh được tài khoản, nguồn và hội thoại. Phải dừng khi login_required. Không retry hành động chưa rõ kết quả.
- Chỉ dev và test dùng mock. E2E production dùng fixture localhost riêng. Không dùng tài khoản thật trong CI. Đọc docs/IMPLEMENTATION_PROGRESS.md trước khi tiếp quản và cập nhật sau từng đợt.
- Kiểm tra npm audit, các lệnh ở mục 7 và trạng thái CI. Không đưa URL riêng, nội dung khách, profile, khóa, SQLite hoặc log vào Git.

## 6. Cấu hình Google Sheets

Đường dẫn riêng chỉ lưu cục bộ. Xem `docs/GOOGLE_SHEETS_SETUP.md`. Chỉ đổi tab theo lựa chọn người dùng.

## 7. Quy tắc chỉnh sửa code và lệnh kiểm tra

- Tuân thủ TypeScript `strict: true`, không dùng `any`, không để biến thừa.
- Mọi thay đổi ở `src/domain/` hoặc `src/services/` phải đi kèm bài kiểm thử cập nhật.
- Chạy đầy đủ các lệnh kiểm tra trước khi commit:

```bash
npm run typecheck     # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run lint          # Kiểm tra ESLint (cấm window.alert, kiểm tra React hooks)
npm run test          # Chạy unit tests & cross-screen workflow tests (Vitest)
npm run build         # Build bản production (Vite)
npm run test:e2e      # Kiểm thử giao diện Flower CRM trên trình duyệt (Playwright)
```

- Khởi chạy trên Windows: chạy `run.bat` (hoặc `run.bat --check` để kiểm tra môi trường).
