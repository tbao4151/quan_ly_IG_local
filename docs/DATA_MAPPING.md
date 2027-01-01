# Mapping Dữ liệu Google Sheets — Flower CRM

Tài liệu này mô tả chính xác cấu trúc bảng tính Google Sheets hiện hành của cửa hàng và adapter chuyển đổi tại `src/domain/sheetMapping.ts`.

---

## 1. Cấu trúc tổng quát của trang tính

- Cấu hình bảng tính riêng tại Cài đặt.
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

## 3. Quy tắc đọc và cập nhật

Đọc A2:W qua spreadsheets.get có field mask. formattedValue giữ chuỗi hiển thị của ô tương ứng với FORMATTED_VALUE. Đọc thêm effectiveValue cho số, ngày, giờ và checkbox. Dùng remainingText ở R cho từng đơn. Không suy ra R từ các cột khác. Đối chiếu đủ 23 tiêu đề. Sau khi kiểm tra tab thật, cho phép thêm các nhãn ngắn đúng vị trí H (Tên), J (Ngày), K (Giờ), T (Nội dung), V (Vốn (Phụ kiện)), W (Vốn (Hoa)). Không tự đổi cột theo tên. D dùng lựa chọn thực tế của từng ô. Tránh nhắc giao nếu J trống. Không lấy tên ở L thay cho H.

- Thứ tự từ Sheets, forward-fill ngày gộp A, bỏ dòng trống. Mã trùng chặn đồng bộ, giữ cache cũ ở chế độ chỉ đọc. Dòng thiếu mã không được ghi hoặc xác nhận cọc.
- API /order chỉ nhận id, version, field và value. Đọc lại trước khi ghi, tìm đúng mã F, kiểm tra toàn bộ nội dung nghiệp vụ và cấu hình. Nếu chèn dòng nhưng đơn không đổi, dùng vị trí mới. Nếu đơn bị sửa hoặc mất, từ chối.
- packed chỉ nhận boolean tại B với validation BOOLEAN chuẩn. status tại D chỉ nhận lựa chọn ONE_OF_LIST của chính ô đó. Không fallback dữ liệu giả hoặc suy đoán giá trị vùng tham chiếu. Từ chối ô gộp hoặc ô có công thức. Dùng values.update RAW đúng một ô rồi đọc lại. Không ghi Q hay R, không cập nhật định dạng và validation.
- Không có giao dịch nguyên tử giữa đọc và ghi. Khi báo chưa xác minh, kiểm tra Sheets trực tiếp trước khi gửi thay đổi khác. Không tự động retry ghi.
