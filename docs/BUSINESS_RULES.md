# Quy tắc Nghiệp vụ — Flower CRM

## Khi dùng backend thật

Chỉ ghi mốc xem khi quan sát chuyển trạng thái và xác minh tin đến trong hội thoại mở. Đây là thời điểm quan sát, không suy đoán giờ trên thiết bị khác. Đánh dấu chưa đọc giữ mốc cũ của cùng tin. Tin đi hủy điều kiện chờ. Không mở hội thoại đầu tiên khi khởi động. Khi nhiều đơn đang xử lý trùng tên, lựa chọn thủ công chỉ dùng để xem, nút xác nhận cọc vẫn khóa. Backend đọc lại Sheets trước khi kích hoạt chuyển Chung và kiểm tra cả phiên bản đơn. Chuyển thủ công qua hộp thoại riêng không ghi cọc.

Baseline đầu chỉ ghi dấu vết. Khi có tin mới đủ dữ liệu, lịch sử lưu tên và thông báo rút gọn. Chỉ chuyển preview sang hàng đợi đọc khi người dùng cho phép. Mốc giao tính theo ngày J và giờ K tại Việt Nam. Không phát bù hàng loạt sau khi máy ngủ. Khi nguồn lỗi hoặc thiếu thời gian, có thể bỏ lỡ nhắc.

Tài liệu này định nghĩa chính xác các quy tắc nghiệp vụ đã được cài đặt tại `src/domain/` và kiểm thử tự động trong `src/domain/__tests__/domain.test.ts`. Backend phải giữ nguyên các quy tắc này khi thay thế mock services.

---

## 1. Các nguồn hộp thư Instagram

Instagram Direct của cửa hàng có 3 nguồn hộp thư thực tế:

| Mã nguồn (`InboxFolder`) | Tên hiển thị | Ý nghĩa vận hành |
|---|---|---|
| `primary` | **Chính** | Chủ yếu là khách mới, đang tư vấn, báo giá hoặc chưa hoàn tất chuyển cọc. |
| `general` | **Chung** | Chủ yếu là khách đã chốt đơn thành công và đã được nhân viên xác nhận tiền cọc. |
| `requests` | **Tin nhắn chờ / Spam** | Các yêu cầu nhắn tin chưa được chấp nhận. Phải chấp nhận vào `Chính` trước khi gửi phản hồi. |

Trong danh sách hội thoại còn có tab tổng hợp **`Tất cả`** (`all`) hiển thị toàn bộ hội thoại theo thời gian tin nhắn gần nhất giảm dần.

---

## 2. Phân loại nhóm ưu tiên CRM

Thanh phân loại ưu tiên phía trên màn hình Hộp thư gồm 4 bộ lọc:

1. **`Đã đặt hàng` (`ordered`):** Khách có ít nhất 1 đơn hàng **đang xử lý** (trạng thái khác `Đã giao` và khác `Đã hủy`).
2. **`Khách hàng mới` (`new`):** Khách chưa có đơn khớp tên trên Google Sheets (hoặc chỉ có đơn đã hủy).
3. **`Chưa phản hồi` (`unanswered`):** Trạng thái cảnh báo bổ sung (có thể xuất hiện **đồng thời** với `Đã đặt hàng`, `Khách hàng mới` hoặc `Hậu mãi`).
4. **`Hậu mãi` (`aftercare`):** Khách không còn đơn đang xử lý nhưng có đơn ở trạng thái **`Đã giao`** trên Google Sheets. *Lưu ý:* `Hậu mãi` là phân loại nghiệp vụ của CRM (khách có thể đang nằm ở `Chính` hoặc `Chung`), không phải thư mục riêng trên Instagram.

### Quy tắc ưu tiên bắt buộc
- Nếu một khách vừa có đơn cũ **`Đã giao`**, vừa có đơn mới **đang xử lý**, hệ thống bắt buộc xếp khách vào nhóm **`Đã đặt hàng`** (`ordered` thắng `aftercare`).

### Điều kiện tính `Chưa phản hồi`
Một hội thoại được đánh dấu `Chưa phản hồi` với số phút chờ `M` khi **tất cả** điều kiện sau đều đúng:
1. Hội thoại không nằm trong `Tin nhắn chờ / Spam` (`folder !== 'requests'`).
2. Tin nhắn cuối cùng là tin nhắn đến từ khách (`lastMessageDirection === 'incoming'`).
3. Tin nhắn đã được xem trên tài khoản shop (có mốc `seenAt` đã xác minh cho tin nhắn đó). Đánh dấu chưa đọc lại không xóa mốc đã xem.
4. Shop chưa gửi tin phản hồi nào sau tin nhắn đến gần nhất.
5. Thời gian từ `seenAt` tới hiện tại `M >= unansweredMinutes` (mặc định `5` phút, cấu hình trong Cài đặt).

---

## 3. Đối chiếu tên khách hàng giữa Instagram và Google Sheets

Cửa hàng chỉ lưu **tên hiển thị Instagram** ở **cột H (`Tên khách`)** trên Google Sheets, không lưu `@username` hay Instagram ID.

### Quy tắc chuẩn hóa tên (`normalizeName` — `src/domain/nameMatching.ts`)
1. Chuẩn hóa chuỗi về **Unicode `NFC`** (xử lý triệt để trường hợp bộ gõ trả về tổ hợp dấu `NFD`).
2. Loại bỏ các ký tự khoảng trắng ẩn (`Zero-Width Space`, `BOM`, `Soft Hyphen`).
3. Gộp mọi khoảng trắng liên tiếp (kể cả `NBSP`) thành 1 dấu cách đơn và cắt khoảng trắng hai đầu (`trim`).
4. Chuyển về chữ thường theo locale tiếng Việt (`toLocaleLowerCase('vi-VN')`).
5. **Giữ nguyên dấu tiếng Việt** (ví dụ `"Lan"` và `"Lân"` là hai tên khác nhau, không tự bỏ dấu).

### Quy tắc chọn đơn khi có nhiều dòng khớp tên (`matchOrdersForName`)
- **Tuyệt đối không** đối chiếu bằng tên người nhận trong cột L (`Thông tin`).
- Chỉ ưu tiên lựa chọn thủ công còn khớp tên và còn phù hợp. Không để liên kết đơn cũ lấn át đơn đang xử lý.
- Nếu có **đúng 1** đơn đang xử lý khớp tên → tự động liên kết (`status: 'matched'`).
- Nếu có **từ 2 đơn đang xử lý trở lên** khớp tên → trả về `status: 'ambiguous'`, hiển thị danh sách các đơn ứng viên để nhân viên chọn thủ công. **Tuyệt đối không tự chọn ngẫu nhiên.**
- Nếu không có đơn đang xử lý: có đúng 1 đơn `Đã giao` → `matched` (nhóm `Hậu mãi`); có nhiều đơn `Đã giao` → `ambiguous`.

---

## 4. Quy trình xác nhận cọc và chuyển hộp thư

Điều kiện hiển thị nút **`Xác nhận đã cọc, chuyển Chung`** (`canConfirmDeposit`):
1. Hội thoại đang nằm ở hộp thư **`Chính`** (`folder === 'primary'`).
2. Hội thoại đã khớp duy nhất 1 đơn hàng đang xử lý (`match.status === 'matched'` và `isActiveOrder(order)`).
3. Giá trị cột Q **`Cọc` > 0** (`(order.deposit ?? 0) > 0`).

Quy trình:
- Hệ thống **không bao giờ tự động chuyển khách sang `Chung`** chỉ vì phát hiện `Cọc > 0`.
- Khi nhân viên nhấn nút, mở hộp thoại xác nhận tóm tắt thông tin đơn hàng, mẫu hoa, giờ nhận, số tiền cọc và số tiền còn lại.
- Trong chế độ Chrome gốc, sau xác nhận CRM đọc lại đơn và kiểm tra đúng hội thoại. Nhân viên thực hiện chuyển Chung trực tiếp trong menu Instagram và kiểm tra lại nguồn đích. CRM không báo đã chuyển khi mới xác minh cọc.

Những thao tác đánh dấu chưa đọc, chấp nhận yêu cầu và chuyển hộp thư do người dùng thực hiện trong Instagram Web. Luồng mô phỏng có hộp thoại xác nhận riêng.

---

## 5. Quy tắc màn hình Đơn hàng

1. **Gộp chung Đơn hàng và Lịch giao hàng** trên cùng một màn hình theo ngày đang xem (mặc định mở ngày hôm nay).
2. **Giữ nguyên thứ tự gốc trên Google Sheets** (`rowNumber` tăng dần — Sheets đã sắp xếp sẵn theo giờ nhận hoa trong ngày).
3. **Đúng 12 cột cố định:** `Gói | Tình trạng | Tên | Mô tả | Giờ | Thông tin | Ship | Giá | Tiền ship | Cọc | Còn lại | Note`.
4. **Cột `Thông tin` (cột L):** Hiển thị đầy đủ tên người nhận, số điện thoại và địa chỉ thành các dòng riêng trong cùng một ô; không tự rút gọn hay cắt mất dữ liệu.
5. **Cột `Còn lại` (cột R):** Hiển thị **nguyên giá trị do Google Sheets cung cấp**, không tự tính `Giá + Ship - Cọc` ở Frontend (vì trên Sheets còn có cột ẩn như `Phụ phí` hoặc công thức riêng của cửa hàng).
6. **Cột `Note` (cột S & T):** Nếu cột S là `No` (không phân biệt hoa/thường) hoặc rỗng thì chỉ hiển thị `No`. Nếu khác `No`, hiển thị nhãn loại Note kèm nút `Xem nội dung` để mở modal xem toàn văn cột T và nút `Sao chép`.
7. **Nút `Tạo đơn hàng`:** Chỉ mở đường dẫn Google Apps Script Web App đã cấu hình trong Cài đặt. Nếu đường dẫn trống, hiển thị hộp thoại hướng dẫn người dùng mở Cài đặt.

---

## 6. Thông báo và Giọng nói tiếng Việt

5 loại thông báo và mẫu câu đọc tiếng Việt chuẩn (`buildSpeechText` — `src/domain/notificationRules.ts`):

1. **Tin nhắn mới từ khách đã đặt hàng (`ordered_message`):**
   `Có tin nhắn mới từ khách đã đặt hàng [Tên khách].`
2. **Tin nhắn mới từ khách đang tư vấn (`consulting_message`):**
   `Có tin nhắn mới từ khách hàng [Tên khách].`
3. **Khách đã xem nhưng chưa phản hồi (`unanswered`):**
   `Bạn chưa phản hồi tin nhắn của [Tên khách] sau [Số phút] phút.`
4. **Nhắc trước giờ giao hoa (`delivery_reminder`):**
   `Còn [Số phút] phút đến giờ giao hoa cho [Tên khách].`
   *(Tính từ cột J `Ngày nhận` + cột K `Giờ nhận` của các đơn đang xử lý trong ngày hôm nay theo các mốc cấu hình, mặc định `30`, `15`, `5` phút; mỗi mốc chỉ phát một lần cho mỗi đơn nhờ `dedupeKey`).*
5. **Tin nhắn hậu mãi (`aftercare_message`):**
   `Có tin nhắn hậu mãi từ [Tên khách].`

Khi bật tùy chọn **Đọc kèm nội dung tin nhắn**, các thông báo tin nhắn (`1`, `2`, `5`) nối thêm: ` Nội dung: [Nội dung tin nhắn]`.
