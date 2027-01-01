# Mapping Dữ liệu Google Sheets — Flower CRM

Tài liệu này mô tả chính xác cấu trúc bảng tính Google Sheets hiện hành của cửa hàng và adapter chuyển đổi tại `src/domain/sheetMapping.ts`.

---

## 1. Cấu trúc tổng quát của trang tính

- **Spreadsheet mẫu mặc định:** `https://docs.google.com/spreadsheets/d/1QPXlZgk5rWOo4wEYvsHY9-gbzQc2CmrUqL6hWkHY3yQ/edit?usp=sharing`
- **Quy ước tên tab theo tháng:** ví dụ `T12_26`, `T01_27`... (người dùng thay đổi tên tab trong màn hình **Cài đặt → Google Sheets** khi sang tháng mới).
- **Dòng 1:** Tiêu đề trang tính / ghi chú chung.
- **Dòng 2 (`headerRow = 2`):** Dòng tiêu đề cột từ `A` đến `W`.
- **Từ dòng 3 trở đi (`firstDataRow = 3`):** Dữ liệu từng đơn hàng (mỗi dòng 1 đơn, có thể xen kẽ các dòng trống ngăn cách giữa các ngày).
- **Thứ tự sắp xếp:** Các đơn trong cùng một ngày đã được sắp xếp tăng dần theo **Giờ nhận** (cột K). Hệ thống phải giữ nguyên thứ tự dòng gốc.

---

## 2. Bảng ánh xạ 23 cột (`A` → `W`)

| Cột | Tiêu đề dòng 2 | Trường trong `Order` | Quyền truy cập | Hiển thị trên UI | Ghi chú xử lý |
|---|---|---|---|---|---|
| **A** | `Ngày` | `groupDate` | Chỉ đọc | Bộ lọc ngày Đơn hàng | Thường **gộp ô (merged cells)** cho cả khối đơn trong ngày → adapter tự động `forward-fill` giá trị ngày xuống các dòng bên dưới cho tới khi gặp ngày mới. |
| **B** | `Gói` | `packed` | **Đọc & Ghi** | Cột 1 bảng Đơn hàng (`Gói`) | Checkbox boolean (`TRUE`/`FALSE`). |
| **C** | `STT` | `index` | Chỉ đọc | *Không hiển thị* | Giữ nội bộ, tuyệt đối không đưa lên bảng Đơn hàng. |
| **D** | `Tình trạng` | `status` | **Đọc & Ghi** | Cột 2 bảng Đơn hàng & Panel đơn Hộp thư | Dropdown Data Validation trên Sheets (ví dụ: `Chưa làm`, `Đang làm`, `Đã làm`, `Đang giao`, `Đã giao`, `Đã hủy`). |
| **E** | `Day` | `day` | Chỉ đọc | *Không hiển thị* | Thứ trong tuần trên Sheets. |
| **F** | `Mã đơn` | `code` / `id` | Chỉ đọc | *Không hiển thị* | Dùng nội bộ làm định danh ổn định (`code:<F>`, fallback `row:<rowNumber>`). Không hiển thị trên bảng Đơn hàng. |
| **G** | `MXH` | `social` | Chỉ đọc | *Không hiển thị* | Nguồn mạng xã hội (ví dụ `IG`). |
| **H** | `Tên khách` | `customerName` | Chỉ đọc | Cột 3 bảng Đơn hàng (`Tên`) & Đối chiếu Hộp thư | **Trường duy nhất dùng để đối chiếu với Tên hiển thị Instagram.** |
| **I** | `Mô tả` | `description` | Chỉ đọc | Cột 4 bảng Đơn hàng (`Mô tả`) & Panel đơn Hộp thư | Mô tả mẫu hoa, tự động xuống dòng. |
| **J** | `Ngày nhận` | `receiveDate` | Chỉ đọc | Panel đơn Hộp thư & tính nhắc giao hoa | Ngày giao/nhận hoa (`dd/MM/yyyy` hoặc serial date). |
| **K** | `Giờ nhận` | `receiveTime` | Chỉ đọc | Cột 5 bảng Đơn hàng (`Giờ`), Panel đơn & Nhắc giao hoa | Chuẩn hóa về `HH:mm` (hỗ trợ `9:00`, `09h30`, serial fraction). |
| **L** | `Thông tin` | `info` | Chỉ đọc | Cột 6 bảng Đơn hàng (`Thông tin`) & Panel đơn | Chuỗi nhiều dòng gồm tên người nhận, SĐT và địa chỉ. Giữ nguyên toàn bộ các dòng, không dùng để đối chiếu khách Instagram. |
| **M** | `Giá` | `price` | Chỉ đọc | Cột 8 bảng Đơn hàng (`Giá`) & Panel đơn | Tiền hoa (VNĐ). |
| **N** | `Phụ phí` | `surcharge` | Chỉ đọc | *Không hiển thị* | Có tham gia vào công thức `Còn lại` trên Sheets. |
| **O** | `Ship` | `shippingMethod` | Chỉ đọc | Cột 7 bảng Đơn hàng (`Ship`) & Panel đơn | Hình thức giao nhận (`Giao tận nơi`, `Tự đến lấy`...). |
| **P** | `Tiền ship` | `shippingFee` | Chỉ đọc | Cột 9 bảng Đơn hàng (`Tiền ship`) & Panel đơn | Phí giao hàng (VNĐ). |
| **Q** | `Cọc` | `deposit` | Chỉ đọc | Cột 10 bảng Đơn hàng (`Cọc`) & Xác nhận cọc | Tiền khách đã cọc (VNĐ). Quyết định điều kiện xác nhận cọc (`> 0`). |
| **R** | `Còn lại` | `remaining` | Chỉ đọc (Công thức) | Cột 11 bảng Đơn hàng (`Còn lại`) & Panel đơn | **Đọc giá trị hiển thị từ công thức của Sheets, tuyệt đối không tự tính lại hay ghi đè.** |
| **S** | `Note` | `note` | Chỉ đọc | Cột 12 bảng Đơn hàng (`Note`) & Panel đơn | Nếu là `No` (hoặc trống) → chỉ hiện `No`. Nếu khác `No` (ví dụ `Thiệp`, `Banner`, `Băng rôn`, `Giao bí mật`) → hiện loại Note + nút `Xem nội dung`. |
| **T** | `Nội dung Note` | `noteContent` | Chỉ đọc | Modal `Xem nội dung Note` (có nút `Sao chép`) | Nội dung chi tiết của thiệp/banner/ghi chú giao hàng. |
| **U** | `Ghi chú` | `remark` | Chỉ đọc | *Không hiển thị* | Ghi chú nội bộ trên Sheets. |
| **V** | `Vốn phụ kiện` | `accessoryCost` | Chỉ đọc | *Không hiển thị* | Dữ liệu chi phí nội bộ. |
| **W** | `Vốn hoa` | `flowerCost` | Chỉ đọc | *Không hiển thị* | Dữ liệu chi phí nội bộ. |

---

## 3. Quy tắc bảo toàn cấu trúc Google Sheets khi Backend ghi dữ liệu

1. **Không thay đổi cấu trúc cột:** Không chèn cột mới (không thêm cột Instagram ID hay trạng thái CRM).
2. **Chỉ ghi đơn lẻ vào 2 ô được phép (`WRITABLE_FIELDS` trong `src/domain/sheetMapping.ts`):**
   - Ô `'<Tên tab>'!B<rowNumber>` khi người dùng tick/bỏ tick checkbox **Gói** (`USER_ENTERED` / boolean `true` hoặc `false`).
   - Ô `'<Tên tab>'!D<rowNumber>` khi người dùng đổi dropdown **Tình trạng** (chuỗi nằm trong danh sách Data Validation của cột D).
3. **Không bao giờ gọi `update` cả dòng `A..W`** vì thao tác ghi cả dòng sẽ phá hủy công thức ở cột `E` (`Day`), cột `R` (`Còn lại`), các định dạng tiền tệ và vùng ô gộp ở cột `A`.
4. **Kiểm tra lệch dòng trước khi ghi:** Trước khi ghi vào `rowNumber`, Backend nên đọc nhanh hoặc kiểm tra lại giá trị định danh (`Mã đơn` cột F hoặc `Tên khách` cột H tại `rowNumber`) để chắc chắn dòng không bị dịch chuyển do người dùng vừa chèn/xóa dòng trực tiếp trên Google Sheets. Nếu lệch dòng, tìm lại theo `Mã đơn` (cột F) rồi mới ghi.
