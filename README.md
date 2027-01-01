# Flower CRM — Local Desktop Workspace

Ứng dụng quản lý tư vấn khách hàng Instagram, xử lý đơn hàng Google Sheets, giao nhận và thông báo nhắc việc hằng ngày cho cửa hàng hoa, thiết kế tối ưu cho **laptop Windows (15.6 inch)** chạy local qua `run.bat` và **Chrome App Mode**.

> **Phạm vi giai đoạn hiện tại (Frontend Phase):** Toàn bộ giao diện Desktop Workspace 4 màn hình, quy tắc nghiệp vụ, trạng thái dùng chung (Zustand), đọc thử giọng nói tiếng Việt (Web Speech API) và bộ kiểm thử tự động đã hoàn thiện với **Mock Services**. Tích hợp Chrome Browser Agent thật và Google Sheets API thật được bàn giao cho Codex triển khai ở giai đoạn tiếp theo (xem [`AGENTS.md`](./AGENTS.md) và [`docs/BACKEND_HANDOFF.md`](./docs/BACKEND_HANDOFF.md)).

---

## 1. Tính năng chính

1. **Hộp thư (`Hộp thư` — màn hình mặc định):**
   - Bố cục 3 panel có thanh kéo chỉnh kích thước và nút thu gọn panel đơn hàng.
   - Thanh phân loại ưu tiên 1 hàng gọn: **Đã đặt hàng**, **Khách hàng mới**, **Chưa phản hồi**, **Hậu mãi** kèm số lượng tức thời.
   - Các tab nguồn hộp thư Instagram: **Tất cả**, **Chính**, **Chung**, **Tin nhắn chờ / Spam** + tìm kiếm theo tên khách.
   - Giao diện chat hỗ trợ tin nhắn văn bản, hình ảnh đính kèm mô phỏng, mẫu trả lời nhanh (`Enter` gửi, `Shift + Enter` xuống dòng).
   - Thao tác hội thoại: **Đánh dấu chưa đọc** (mô phỏng `Mark as unread` gốc của Instagram), **Mở trên Instagram**, **Chấp nhận vào Chính**, **Chuyển sang Chung**, **Chuyển về Chính** có bước xác nhận.
   - Đối chiếu tên hiển thị Instagram (chuẩn hóa Unicode NFC, khoảng trắng, hoa/thường) với **cột H (`Tên khách`)** trên Google Sheets; yêu cầu chọn đơn thủ công khi có nhiều đơn trùng tên; quy trình **Xác nhận đã cọc, chuyển Chung** có hộp thoại đối chiếu số tiền cọc.
2. **Đơn hàng (`Đơn hàng` — gộp chung làm hoa, lịch giao nhận & thanh toán):**
   - Thanh chọn ngày (`Ngày trước`, `Ngày sau`, `Hôm nay`, `Chọn ngày` có chấm đánh dấu ngày có đơn), tìm kiếm nhanh, lọc (`Tất cả`, `Chưa gói`, `Chưa giao`, `Đã giao`), tổng số đơn và **Tổng còn phải thu**.
   - Bảng cố định header gồm **đúng 12 cột theo thứ tự**:
     `Gói | Tình trạng | Tên | Mô tả | Giờ | Thông tin | Ship | Giá | Tiền ship | Cọc | Còn lại | Note`
   - Thao tác trực tiếp trên checkbox **Gói**, dropdown **Tình trạng** (tự động đồng bộ nhóm `Hậu mãi` bên Hộp thư), modal **Xem nội dung Note** có nút **Sao chép**, và nút **Tạo đơn hàng** mở Google Apps Script Web App.
3. **Thông báo (`Thông báo`):**
   - Tập trung 5 nhóm thông báo: tin nhắn từ khách đã đặt hàng, khách đang tư vấn, đã xem nhưng chưa phản hồi, nhắc trước giờ giao hoa (tính từ giờ nhận trên Sheets) và tin nhắn hậu mãi.
   - Điều hướng trực tiếp tới hội thoại hoặc dòng đơn hàng tương ứng; hỗ trợ đọc thử 5 mẫu thông báo giọng nói tiếng Việt.
4. **Cài đặt (`Cài đặt`):**
   - Cấu hình đường dẫn Google Sheets, tên tab (ví dụ `T12_26`, `T01_27`), đường dẫn Google Apps Script tạo đơn hàng.
   - Giám sát trạng thái kết nối 3 tab Chrome Browser Agent (`Instagram Chính`, `Instagram Chung`, `Instagram Chờ / Spam`) — không bao giờ yêu cầu mật khẩu, Cookie hay Meta API token.
   - Tùy chỉnh giọng đọc tiếng Việt, âm lượng, tốc độ đọc, đọc kèm nội dung tin nhắn, ngưỡng cảnh báo chưa phản hồi (mặc định `5` phút), các mốc nhắc giao hoa (mặc định `30, 15, 5` phút) và giao diện **Light Mode / Dark Mode / Theo hệ thống**.

---

## 2. Yêu cầu môi trường & Khởi chạy trên Windows

- **Hệ điều hành:** Windows 10 / Windows 11.
- **Node.js:** phiên bản `>= 20.19` (khuyến nghị Node.js 22 LTS hoặc 24).
- **Trình duyệt:** Google Chrome (để mở giao diện ở chế độ Chrome App Mode phóng to).

### Cách 1: Khởi chạy nhanh bằng `run.bat` (Khuyến nghị)

Nháy đúp vào file [`run.bat`](./run.bat) tại thư mục gốc dự án, hoặc chạy từ Command Prompt / PowerShell:

```bat
run.bat
```

`run.bat` sẽ tự động:
1. Kiểm tra `Node.js` & `npm`.
2. Cài đặt `node_modules` nếu chưa tồn tại.
3. Khởi chạy Vite local server tại `http://127.0.0.1:5173`.
4. Đợi server sẵn sàng và mở cửa sổ **Flower CRM** bằng **Chrome App Mode** ở trạng thái phóng to.

Kiểm tra nhanh môi trường mà không mở cửa sổ trình duyệt:

```bat
run.bat --check
```

### Cách 2: Chạy bằng lệnh `npm` trong quá trình phát triển

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://127.0.0.1:5173`. (Trong chế độ `dev`, nút **Demo Tools** ở góc dưới bên trái cho phép giả lập khách nhắn tin mới, tua nhanh thời gian để kiểm thử nhắc việc và giả lập trạng thái Browser Agent. Thanh công cụ này tự động ẩn hoàn toàn trong bản `production build`).

---

## 3. Các lệnh kiểm tra tiêu chuẩn

| Lệnh | Chức năng |
|---|---|
| `npm run dev` | Khởi chạy Vite dev server tại `http://127.0.0.1:5173` |
| `npm run build` | Kiểm tra TypeScript và đóng gói giao diện vào `dist/` |
| `npm run lint` | Kiểm tra chất lượng mã nguồn với ESLint |
| `npm run typecheck` | Kiểm tra kiểu dữ liệu TypeScript (`tsc --noEmit`) |
| `npm run test` | Chạy unit tests & cross-screen workflow tests (Vitest) |
| `npm run test:e2e` | Chạy kiểm thử giao diện Flower CRM trên trình duyệt (Playwright) |

> *Lưu ý:* Nếu chạy `npm run test:e2e` trên máy chưa có Google Chrome và chưa tải trình duyệt của Playwright, chạy `npm run test:e2e:install` (`npx playwright install chromium`) trước.

---

## 4. Tài liệu dự án & Bàn giao Backend

- [`AGENTS.md`](./AGENTS.md) — Quy định phạm vi, nguyên tắc an toàn và hướng dẫn tiếp quản cho Codex.
- [`docs/FRONTEND_ARCHITECTURE.md`](./docs/FRONTEND_ARCHITECTURE.md) — Kiến trúc phân lớp, Zustand stores và bố cục Desktop Layout.
- [`docs/BUSINESS_RULES.md`](./docs/BUSINESS_RULES.md) — Quy tắc phân loại hộp thư, đối chiếu tên tiếng Việt NFC, xác nhận cọc và giọng nói nhắc việc.
- [`docs/DATA_MAPPING.md`](./docs/DATA_MAPPING.md) — Bảng ánh xạ 23 cột `A..W` của Google Sheets và quy tắc bảo toàn công thức/ô gộp.
- [`docs/BACKEND_HANDOFF.md`](./docs/BACKEND_HANDOFF.md) — Đặc tả chi tiết 7 service interfaces để Codex thay thế mock services bằng Chrome Browser Agent và Google Sheets thật.
- [`docs/TEST_REPORT.md`](./docs/TEST_REPORT.md) — Báo cáo kết quả kiểm thử unit, workflow, E2E và kiểm thử trực tiếp trên các độ phân giải laptop.
