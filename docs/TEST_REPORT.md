# Báo cáo Kiểm thử Giao diện & Nghiệp vụ — Flower CRM (`TEST_REPORT.md`)

Ngày thực hiện: `01/01/2027`  
Nhánh phát triển: `feature/frontend-ui`  
Môi trường thực thi: Windows (Node.js `v24.15.0`, npm `11.12.1`, Google Chrome Desktop)

---

## 1. Tóm tắt kết quả các lệnh kiểm tra tiêu chuẩn

| Lệnh kiểm tra | Công cụ | Kết quả | Ghi chú |
|---|---|---|---|
| `npm run typecheck` | TypeScript `5.9` (`strict: true`) | **PASS** (0 lỗi) | Không sử dụng `any`, bật `noUnusedLocals` & `noUnusedParameters` |
| `npm run lint` | ESLint `10` + `react-hooks` `7` | **PASS** (0 lỗi, 0 cảnh báo) | Cấm `window.alert/confirm/prompt`, kiểm tra bất biến React hooks |
| `npm run test` | Vitest `5` + Testing Library | **PASS** (`12/12` bài kiểm thử) | `8` domain unit tests + `4` luồng tương tác liên màn hình |
| `npm run build` | Vite `8` | **PASS** | Đóng gói sạch vào `dist/`, loại bỏ hoàn toàn `DemoTools` khỏi production |
| `npm run test:e2e` | Playwright `1.66` (Chromium/Chrome) | **PASS** (`6/6` bài E2E) | Kiểm thử trực tiếp trên trình duyệt thật qua 5 độ phân giải laptop |
| `run.bat --check` | Windows Batch + PowerShell | **PASS** | Tự nhận diện Node.js, `node_modules` và đường dẫn `chrome.exe` |

---

## 2. Chi tiết kiểm thử chức năng và nghiệp vụ

| Hạng mục yêu cầu | Kịch bản kiểm thử | Trạng thái |
|---|---|---|
| Điều hướng 4 màn hình | Sidebar chỉ có đúng 4 mục (`Hộp thư`, `Đơn hàng`, `Thông báo`, `Cài đặt`), mặc định mở `Hộp thư`, không có module ngoài phạm vi (`Khách hàng`, `Lịch giao hàng`...), không có nút đổi bố cục rộng/thường. | **Đạt** |
| Phân loại hội thoại | Tính số lượng và lọc chính xác theo 4 nhóm ưu tiên (`Đã đặt hàng`, `Khách hàng mới`, `Chưa phản hồi`, `Hậu mãi`); khách vừa có đơn đang xử lý vừa có đơn cũ đã giao được ưu tiên xếp vào `Đã đặt hàng`. | **Đạt** |
| Gửi tin nhắn mô phỏng | Hỗ trợ gửi tin nhắn văn bản bằng phím `Enter` (`Shift + Enter` xuống dòng), chèn mẫu trả lời nhanh và đính kèm hình ảnh mô phỏng; cập nhật tức thời khung chat và dòng tóm tắt bên trái. | **Đạt** |
| Đánh dấu chưa đọc | Nút `Đánh dấu chưa đọc` kích hoạt `InboxService.markAsUnread` (tương ứng `Mark as unread` gốc của Instagram), hiện chấm xanh chưa đọc và không bị tự xóa ngay sau khi bấm. | **Đạt** |
| Chấp nhận tin nhắn chờ | Tab `Tin nhắn chờ / Spam` khóa ô trả lời kèm thông báo hướng dẫn; nhấn `Chấp nhận vào Chính` mở hộp thoại xác nhận và chuyển hội thoại sang `Chính`. | **Đạt** |
| Chuyển Chính ↔ Chung | Chuyển khách từ `Chính` sang `Chung` và từ `Chung` về `Chính` đều qua hộp thoại xác nhận `ConfirmDialog` (không dùng `alert()`). | **Đạt** |
| Xác nhận cọc | Khách ở `Chính` có 1 đơn hợp lệ với `Cọc > 0` (`Hoàng Long` — cọc `300.000 ₫`) hiển thị nút `Xác nhận đã cọc, chuyển Chung`; mở modal đối chiếu đơn & tiền cọc rồi mới chuyển sang `Chung`. Khách chưa cọc (`Tuấn Kiệt` — cọc `0 ₫`) không hiện nút này. | **Đạt** |
| Đối chiếu tên khách hàng | Chuẩn hóa Unicode `NFC`/`NFD`, khoảng trắng thừa và hoa/thường theo tiếng Việt (`Khánh Linh`); không dùng tên người nhận cột L để đối chiếu; khách trùng nhiều đơn (`Trần Mai`) hiển thị trạng thái `Cần xác nhận đơn hàng thủ công` để chọn đơn. | **Đạt** |
| Chọn ngày xem đơn hàng | Mặc định mở ngày hôm nay; nút `Ngày trước`, `Ngày sau`, `Hôm nay` và lịch `Chọn ngày` (có chấm xanh đánh dấu ngày có đơn) hoạt động chính xác. | **Đạt** |
| Bảng Đơn hàng 12 cột | Hiển thị đúng 12 cột theo thứ tự `Gói \| Tình trạng \| Tên \| Mô tả \| Giờ \| Thông tin \| Ship \| Giá \| Tiền ship \| Cọc \| Còn lại \| Note`; giữ nguyên thứ tự dòng từ Sheets, giữ nguyên toàn bộ các dòng trong cột `Thông tin` và giữ nguyên giá trị `Còn lại` (cột R). | **Đạt** |
| Checkbox Gói & Tình trạng | Tick trực tiếp cột `Gói` (`B<row>`) và đổi dropdown `Tình trạng` (`D<row>`); khi đổi đơn sang `Đã giao`, bộ đếm `Hậu mãi` bên `Hộp thư` tăng ngay lập tức. | **Đạt** |
| Xem và sao chép Note | Dòng có `Note = No` chỉ hiển thị `No`; dòng có Note khác `No` hiển thị loại Note + nút `Xem nội dung`, mở modal đầy đủ cột T kèm nút `Sao chép`. | **Đạt** |
| Mở đường dẫn Apps Script | Nút `Tạo đơn hàng` mở đúng URL Google Apps Script cấu hình sẵn; khi xóa URL trong `Cài đặt`, nút `Tạo đơn hàng` mở hộp thoại hướng dẫn người dùng vào `Cài đặt` (không tạo form nhập đơn nội bộ). | **Đạt** |
| Thông báo & Giọng nói | Lọc theo 5 loại thông báo, đánh dấu đã đọc, xóa lịch sử có xác nhận, điều hướng tới hội thoại/đơn hàng liên quan, đọc thử 5 mẫu câu tiếng Việt chuẩn (có tùy chọn đọc kèm nội dung tin nhắn). | **Đạt** |
| Lưu cấu hình & Theme | Lưu cấu hình Google Sheets (mặc định tab `T12_26`), mốc nhắc việc và chế độ `Light Mode` / `Dark Mode` / `Theo hệ thống` bền vững qua `localStorage` sau khi tải lại trang. | **Đạt** |

---

## 3. Kiểm thử hiển thị trên các kích thước màn hình Laptop

Đã kiểm thử tự động bằng Playwright kết hợp chụp ảnh kiểm tra trực quan (visual audit) trên cả 5 độ phân giải mục tiêu:

| Kích thước Viewport | Tỷ lệ Windows Scaling tương đương | Cuộn trang ngoài | Độ rộng Sidebar | Khung nhập chat | Bảng Đơn hàng 12 cột |
|---|---|---|---|---|---|
| `1920 × 1080` | 15.6" Full HD @ `100%` | Không (`0px`) | `128px` | Hiển thị trọn vẹn dưới đáy | Không cuộn ngang (`0px`) |
| `1536 × 864` | 15.6" Full HD @ `125%` | Không (`0px`) | `128px` | Hiển thị trọn vẹn dưới đáy | Không cuộn ngang (`0px`) |
| `1440 × 900` | Laptop 16:10 | Không (`0px`) | `128px` | Hiển thị trọn vẹn dưới đáy | Không cuộn ngang (`0px`) |
| `1366 × 768` | Laptop HD phổ thông | Không (`0px`) | `128px` | Hiển thị trọn vẹn dưới đáy | Không cuộn ngang (`0px`) |
| `1280 × 720` | 15.6" Full HD @ `150%` | Không (`0px`) | `128px` | Hiển thị trọn vẹn dưới đáy | Không cuộn ngang (`0px`) |

### Các tinh chỉnh UI đã phát hiện và khắc phục qua kiểm thử trực tiếp trên trình duyệt:
1. **Sidebar (`128px`):** Cân chỉnh chiều rộng `128px` (trong ngưỡng `110–130px`) để cả 4 nhãn `Hộp thư`, `Đơn hàng`, `Thông báo`, `Cài đặt` cùng số lượng badge hiển thị trọn vẹn không bị cắt dấu `...` ở mọi độ phân giải.
2. **Header khung chat Hộp thư:** Đổi từ chiều cao cứng `h-12` sang `min-h-12 py-1.5` và rút gọn nhãn phụ ở màn hình nhỏ để khi xuất hiện dòng cảnh báo `"Đã xem nhưng chưa phản hồi..."` ở `1280×720`, tên khách hàng và huy hiệu hộp thư không bị chật.
3. **Tab `Tin nhắn chờ / Spam`:** Cân đối tỉ lệ `flex` của 4 tab nguồn hộp thư để nhãn `Tin nhắn chờ / Spam` cùng huy hiệu số tin chưa đọc hiển thị thoáng trong panel trái `268px`.
4. **Khung chọn mẫu đọc thử trong Cài đặt:** Bổ sung `min-w-0 flex-1` cho dropdown chọn mẫu để nút `Đọc thử` luôn nằm gọn bên trong viền thẻ cấu hình ở `1366×768`.

---

## 4. Giới hạn hiện tại (theo đúng phạm vi giai đoạn Frontend)

- Dữ liệu hội thoại Instagram, dữ liệu dòng Google Sheets và trạng thái 3 tab Chrome Browser Agent hiện chạy qua **Mock Services** (`isMock: true`). Giao diện luôn ghi rõ trạng thái mô phỏng, không báo kết nối thật giả tạo.
- Giọng đọc tiếng Việt sử dụng Web Speech API có sẵn của trình duyệt Chrome trên Windows (chất lượng giọng đọc phụ thuộc gói giọng nói tiếng Việt cài trên máy Windows, ví dụ *Microsoft An*).
