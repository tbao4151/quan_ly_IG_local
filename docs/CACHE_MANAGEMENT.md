# Cache hội thoại Instagram

## Vị trí và dung lượng

Trên Windows, Flower CRM dùng `%LOCALAPPDATA%\FlowerCRM\data\local.sqlite`, bảng `kv(k TEXT PRIMARY KEY, v TEXT, updated INTEGER)`. Khóa duy nhất được thay khi reset là `threads:` ghép với hash của tên shop viết thường hiện tại. Không chạy DELETE theo tiền tố, không xóa file, không đổi schema. Cột v chứa một mảng JSON. Số byte hiển thị lấy từ `length(CAST(v AS BLOB))` cho đúng khóa. Không cộng dung lượng trang trống, WAL hoặc bảng khác. Tổng và số theo nguồn tính trên index hiện tại, bao gồm cả dòng đang quan sát.

Dữ liệu lưu tối thiểu gồm tên hiển thị, nguồn, ID số nếu có, dấu hiệu nhận diện đã băm của dòng ảo, ID thread đã xác minh nếu biết, thời gian tuyệt đối khi có, trạng thái chưa đọc và số đếm nếu rõ, vị trí cuộn. Nội dung preview, nhãn thời gian tương đối, ảnh, URL đã ký, định danh DOM và bản nháp không được ghi vào giá trị này. Preview chỉ ở RAM. SQLite chứa tên khách, nên giữ riêng thư mục dữ liệu Windows. Không tải DB hay ảnh chụp lên Git.

Khi khởi động lại, phục hồi dưới dạng chưa xác minh. Dòng ảo không có ID công khai được cấp khóa RAM mới, không được dùng làm chứng cứ mở thread hoặc gán đơn. Ưu tiên mã thread và shop. Hợp nhất theo mã, giữ các dòng cùng tên có ID khác nhau. Tín hiệu ảnh hoặc nội dung có thể giúp loại bản cũ khi dựng lại dòng. Nếu mọi tín hiệu thay đổi ngoài DOM và không biết mã thật, có thể còn bản lưu cũ. Không gộp tùy tiện riêng theo tên. Không dùng thời điểm ghi để xếp thứ tự. Không áp TTL, không xóa theo tuần hay vượt 500 dòng. Ghi đè đúng khóa nếu chữ ký dữ liệu thay đổi.

## Kiểm tra dung lượng ngày 02/01/2027

Đọc schema và đo trực tiếp SQLite ở chế độ chỉ đọc. Con số 6.690 byte của báo cáo trước là độ dài UTF-8 của JSON metadata trong cột v, không bao gồm khóa, header hay chi phí lưu trữ SQLite. Không thể phục dựng chính xác giá trị lịch sử từ bản ghi đã thay đổi. Lúc tiếp nhận đo 6.689 byte, file chính 65.536 byte. Trong lượt đồng bộ 30 lần có 23 dòng, 6.687–6.688 byte. Khi tiếp tục phiên buổi chiều, 33 dòng, 9.694 byte, file chính 90.112 byte, WAL 4.132.392 byte, SHM 32.768 byte. Các file này phục vụ toàn bộ ứng dụng. Không cộng WAL và SHM làm kích thước cache. Mở hộp xác nhận rồi chọn Hủy trên Windows. Toàn bộ phép thử ghi thay thế dùng database riêng của bộ kiểm thử.

## Thao tác

- Đồng bộ Instagram trong Hộp thư hoặc Đồng bộ lại Instagram trong Cài đặt đọc cả ba DOM đã mở. Thao tác này không quét toàn bộ lịch sử, không chuyển focus sang tab nền và không tải lại Chrome.
- Trong Cài đặt → Dữ liệu Instagram, chọn Reset cache hội thoại. Hủy để giữ dữ liệu. Nếu thiếu nguồn, xem cảnh báo, kết nối lại trước khi reset.
- Sau xác nhận, API cùng origin `POST /inbox/reset` yêu cầu body chính xác `{"confirm":true}` và phiên hợp lệ. Từ chối thao tác chồng lấn, hủy đợt tải nền và đợi tác vụ đang đọc. Đọc và xác minh trước ba nguồn, tài khoản và lựa chọn hiện tại. Nếu không an toàn thì giữ nguyên cache.
- Tạo index thay thế trong RAM rồi ghi một lệnh SQLite nguyên tử cho đúng khóa. Sau khi ghi thành công mới đổi index, dựng lại bộ đếm và snapshot, phát sự kiện để cập nhật CRM. Phiên bản snapshot chặn phản hồi cũ. Không mở hội thoại, gọi Google Sheets hay tự phát thông báo tin mới khi dựng lại.
- Các dòng ngoài danh sách Instagram đang tải cần được quan sát lại. Nếu mở thread nhưng cuộn mất dòng được chọn, đưa dòng vào vùng tải trước khi reset.

## Phần được bảo toàn

`kv.settings`, `kv.links`, `kv.verified-account`, `seen:*` phục vụ nhắc việc, các khóa khác, bảng alerts, commands, Google Sheets, Orders Store, dữ liệu nghiệp vụ, hồ sơ Chrome, cookie, session, bản nháp và tin nhắn Instagram nằm ngoài phạm vi reset. Không can thiệp cơ chế dọn lịch sử thông báo và lệnh cũ. Không sử dụng chức năng xóa dữ liệu duyệt web.

Kiểm thử ghi và reset chỉ dùng SQLite biệt lập trong Vitest và Playwright, không reset cache vận hành.
