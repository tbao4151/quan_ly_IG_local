# Flower CRM — Local Desktop Workspace

Ứng dụng quản lý tư vấn khách hàng Instagram, xử lý đơn hàng Google Sheets, giao nhận và thông báo nhắc việc hằng ngày cho cửa hàng hoa, thiết kế tối ưu cho **laptop Windows (15.6 inch)** chạy local qua `run.bat` và **Chrome App Mode**.

> **Bản thử nghiệm Windows.** Chạy `run.bat` để ghép cửa sổ Chrome Agent vào vùng giữa CRM. Có thể dùng `run.bat --stop` rồi `run.bat --separate` để chạy hai cửa sổ riêng. Đã kiểm tra đọc ba nguồn và Google Sheets thật. Điều hướng tới khách, chuyển nhanh và liên kết thủ công đã được thử trên fixture cục bộ. Danh sách giữ các bản xem trước đã quan sát, có thể chưa đủ lịch sử. Xem [hướng dẫn và giới hạn](docs/NATIVE_CHROME_INTEGRATION.md).

---

## 1. Tính năng chính

1. **Hộp thư (`Hộp thư` — màn hình mặc định):**
   - Bố cục 3 panel có thanh kéo chỉnh kích thước và nút thu gọn panel đơn hàng.
   - Thanh phân loại ưu tiên 1 hàng gọn: **Đã đặt hàng**, **Khách hàng mới**, **Chưa phản hồi**, **Hậu mãi** kèm số lượng tức thời.
   - Các tab nguồn hộp thư Instagram: **Tất cả**, **Chính**, **Chung**, **Tin nhắn chờ / Spam** + tìm kiếm theo tên khách.
   - Bản Windows dùng trực tiếp Instagram Web cho nội dung, soạn thảo, tệp và menu. Chọn đúng khách trước khi gửi. Dòng CRM đã được xác minh có thể yêu cầu mở hội thoại. Instagram có thể tự ghi nhận đã xem.
   - Chrome Agent giữ ba thẻ và quan sát các dòng đang tải. Cuộn danh sách trong Instagram để xem thêm. Không tự quét lịch sử hoặc mở tin chờ ẩn.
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

## 2. Khởi chạy trên Windows

Cài Google Chrome và Node.js 24.15+ dòng 24 kèm npm. Tại thư mục dự án chạy lần lượt trong PowerShell.

```powershell
.\run.bat --check
.\run.bat
```

Launcher dùng npm ci với lockfile khi thiếu dependency trực tiếp, build nếu cần, mở backend tại http://127.0.0.1:5173 và dùng Chrome App Mode. Đóng giao diện vẫn giữ backend. Để dừng cả Agent và backend, chạy `.\run.bat --stop`.

- Cấp quyền đọc theo [hướng dẫn Google Sheets](docs/GOOGLE_SHEETS_SETUP.md). Lưu tên tab tháng hiện tại, kiểm tra cột và trạng thái đồng bộ. Không đưa khóa vào source hoặc .env.
- Đăng nhập Instagram thủ công trong [Chrome riêng](docs/CHROME_AGENT_SETUP.md). Lưu username của shop và nhấn Kết nối lại. Dừng khi cần xác minh. Không gửi lại nếu kết quả chưa rõ.
- Mở Cài đặt và chọn giọng tiếng Việt ngoại tuyến. Giữ cửa sổ CRM mở hoặc thu nhỏ để nghe nhắc.
- Với dữ liệu giả, chạy `run.bat --dev` trên cổng 5276. Không trộn dữ liệu demo và phiên vận hành.

## 3. Các lệnh kiểm tra tiêu chuẩn

| Lệnh | Chức năng |
|---|---|
| `npm run dev` | Khởi chạy Vite dev server tại `http://127.0.0.1:5173` |
| `npm run build` | Kiểm tra TypeScript và đóng gói UI vào `dist/`, backend vào `dist-ssr/` |
| `npm run lint` | Kiểm tra chất lượng mã nguồn với ESLint |
| `npm run typecheck` | Kiểm tra kiểu dữ liệu TypeScript (`tsc --noEmit`) |
| `npm run test` | Chạy unit tests & cross-screen workflow tests (Vitest) |
| `npm run test:e2e` | Sau build, kiểm thử giao diện, backend và fixture qua trình duyệt (Playwright) |

> *Lưu ý:* Nếu chạy `npm run test:e2e` trên máy chưa có Google Chrome và chưa tải trình duyệt của Playwright, chạy `npm run test:e2e:install` (`npx playwright install chromium`) trước.

---

## 4. Tài liệu

- [Vận hành và cập nhật](docs/OPERATIONS.md) · [Xử lý sự cố](docs/TROUBLESHOOTING.md)
- [Kiến trúc backend](docs/BACKEND_ARCHITECTURE.md) · [Frontend](docs/FRONTEND_ARCHITECTURE.md) · [Bàn giao](docs/BACKEND_HANDOFF.md)
- [Quy tắc nghiệp vụ](docs/BUSINESS_RULES.md) · [Ánh xạ dữ liệu](docs/DATA_MAPPING.md)
- [Bảo mật](docs/SECURITY.md) · [Mô hình đe dọa](docs/THREAT_MODEL.md)
- [Kiểm thử](docs/TEST_REPORT.md) · [Hiệu năng](docs/PERFORMANCE_REPORT.md) · [Hướng dẫn phát triển](AGENTS.md)
