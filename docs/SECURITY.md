# Bảo mật vận hành

- Dùng tài khoản Windows cá nhân, khóa màn hình khi rời máy và bảo vệ ổ đĩa. Thư mục %LOCALAPPDATA%\FlowerCRM kế thừa ACL của người dùng Windows. Kiểm tra ACL nếu máy có nhiều người dùng. Không đưa thư mục này lên Drive, Git hay công cụ đồng bộ.
- Khóa tài khoản dịch vụ dùng DPAPI CurrentUser. Access token chỉ ở RAM backend. Chrome tự lưu phiên riêng. Không gửi profile, token, ảnh chụp hoặc tệp JSON thật khi báo lỗi. Thu hồi quyền theo [hướng dẫn Google](GOOGLE_SHEETS_SETUP.md).
- Chỉ mở CRM bằng launcher. Host cố định, Origin bắt buộc cho POST nghiệp vụ, Sec-Fetch-Site cùng nguồn, X-Flower trong bộ nhớ, không CORS, giới hạn kích thước và tốc độ, chống nhúng iframe, CSP giới hạn nguồn. Khóa điều khiển dừng tách biệt với phiên giao diện. Không đặt backend sau proxy hoặc tunnel.
- Zod chặn kiểu và trường thừa. Đầu vào hội thoại không nhận JS, selector, lệnh hoặc đường dẫn tệp. Chỉ nhận dữ liệu ảnh JPEG/PNG, kiểm tra giới hạn, chữ ký và MIME. Chữ ký không xác minh mọi byte là ảnh hợp lệ. Không dùng dịch vụ tải URL bên ngoài. Giao diện React hiển thị nội dung dạng chữ. SQL dùng tham số.
- Nhật ký kỹ thuật chỉ ghi thời gian, thành phần và mã sự kiện cố định. Tệp service.log xoay sau 512 KiB, giữ thêm một bản, dọn tệp không cập nhật quá 14 ngày khi ghi log. SQLite chứa dữ liệu nhận diện tối thiểu dạng rõ như tên trong thông báo và ID hội thoại. Lịch sử tối đa 300 mục hiển thị, dọn sau 14 ngày. Mốc xem 30 ngày. Khóa chống trùng và nhật ký lệnh 90 ngày. Dọn khi mở và mỗi giờ. Xóa lịch sử không xóa khóa chống trùng.
- Không tạo log nội dung chat, Note, URL shop hoặc lỗi thô trả về từ Google. Chromium có thể lưu dữ liệu duyệt web trong hai profile. Nếu cho đọc nội dung tin, người ở gần có thể nghe. Mặc định tắt tùy chọn này.
- Lịch sử Git frontend có URL của bảng và triển khai Apps Script trong cấu hình, tài liệu và env mẫu. URL không phải khóa Google. Rà soát chia sẻ, quyền chạy Web App và cấp lại deployment nếu đường dẫn từng được dùng như bí mật. Không sửa lịch sử Git. Quét mẫu không đảm bảo phát hiện mọi bí mật.

Xem [mô hình đe dọa](THREAT_MODEL.md) và [vận hành](OPERATIONS.md).
