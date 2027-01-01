# Bảo mật vận hành

- Dùng tài khoản Windows cá nhân, khóa màn hình khi rời máy và bảo vệ ổ đĩa. Thư mục %LOCALAPPDATA%\FlowerCRM kế thừa ACL của người dùng Windows. Kiểm tra ACL nếu máy có nhiều người dùng. Không đưa thư mục này lên Drive, Git hay công cụ đồng bộ.
- Khóa tài khoản dịch vụ dùng DPAPI CurrentUser. Access token chỉ ở RAM backend. Chrome tự lưu phiên riêng. Không gửi profile, token, ảnh chụp hoặc tệp JSON thật khi báo lỗi. Thu hồi quyền theo [hướng dẫn Google](GOOGLE_SHEETS_SETUP.md).
- Chỉ mở CRM bằng launcher. Host cố định, Origin bắt buộc cho POST nghiệp vụ, Sec-Fetch-Site cùng nguồn, X-Flower trong bộ nhớ, không CORS, giới hạn kích thước và tốc độ, chống nhúng iframe, CSP giới hạn nguồn. Khóa điều khiển dừng tách biệt với phiên giao diện. Không đặt backend sau proxy hoặc tunnel.
- Zod chặn kiểu và trường thừa. Đầu vào hội thoại không nhận JS, selector, lệnh hoặc đường dẫn tệp. Chỉ nhận dữ liệu ảnh JPEG/PNG, kiểm tra giới hạn, chữ ký và MIME. Chữ ký không xác minh mọi byte là ảnh hợp lệ. Không dùng dịch vụ tải URL bên ngoài. Giao diện React hiển thị nội dung dạng chữ. SQL dùng tham số.
- Nhật ký kỹ thuật chỉ ghi thời gian, thành phần và mã sự kiện cố định. Tệp service.log xoay sau 512 KiB, giữ thêm một bản, dọn tệp không cập nhật quá 14 ngày khi ghi log. SQLite chứa dữ liệu nhận diện tối thiểu dạng rõ như tên trong thông báo và ID hội thoại. Lịch sử tối đa 300 mục hiển thị, dọn sau 14 ngày. Mốc xem 30 ngày. Khóa chống trùng và nhật ký lệnh 90 ngày. Dọn khi mở và mỗi giờ. Xóa lịch sử không xóa khóa chống trùng.
- Không tạo log nội dung chat, Note, URL shop hoặc lỗi thô trả về từ Google. Chromium có thể lưu dữ liệu duyệt web trong hai profile. Nếu cho đọc nội dung tin, người ở gần có thể nghe. Mặc định tắt tùy chọn này.
- Lịch sử Git frontend có URL của bảng và triển khai Apps Script trong cấu hình, tài liệu và env mẫu. URL không phải khóa Google. Rà soát chia sẻ, quyền chạy Web App và cấp lại deployment nếu đường dẫn từng được dùng như bí mật. Không sửa lịch sử Git. Quét mẫu không đảm bảo phát hiện mọi bí mật.

## Cửa sổ Windows

Helper hoạt động ở quyền người dùng. Xác minh executable, quan hệ tiến trình con với backend, cờ hồ sơ riêng và dấu cửa sổ App Mode. Chỉ dữ liệu số đi qua stdin. WinEventHook ngoài tiến trình theo dõi thay đổi foreground và vị trí, không theo dõi thao tác bàn phím. Khi mất cửa sổ nhận diện, helper nhả ghép. Xem [thiết kế](NATIVE_CHROME_INTEGRATION.md).

Chỉ sử dụng /native/open sau sự kiện chọn trực tiếp. Không tin tên duy nhất hoặc chỉ số dòng. Không gửi cookie, token hay nội dung thô tới helper. Nếu không xác định được người nhận, kiểm tra thủ công trong Instagram. Xem lại kết quả trên giao diện thật sau lỗi, không lặp lệnh.

## Sandbox của Chrome Agent

`server/agentBrowser.ts` khởi động persistent context với `chromiumSandbox: true` và `ignoreDefaultArgs: true`. Danh sách cờ được chỉ định tường minh gồm hồ sơ riêng, pipe cục bộ, nhận diện tự động hóa và hai tùy chọn bỏ qua thiết lập lần đầu. Giữ các bảo vệ mặc định của Chrome. Không hạ cấp khi trình duyệt không khởi động được. Không mở cổng gỡ lỗi TCP.

Khi kiểm tra trên Windows, xác định đúng tiến trình dùng thư mục browser-profile, rà cả tiến trình con để loại trừ `--no-sandbox`. Xem trạng thái renderer tại `chrome://sandbox` trong cửa sổ Agent. Kiểm tra lại sau khi nâng Playwright hoặc Chrome. Không lưu command line đầy đủ hoặc nội dung trang vào log.

Xem [mô hình đe dọa](THREAT_MODEL.md) và [vận hành](OPERATIONS.md).
