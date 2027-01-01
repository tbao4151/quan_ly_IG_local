# Hồ sơ Chrome trên Windows

## Chọn hồ sơ mở Flower CRM

Launcher đọc `%LOCALAPPDATA%\FlowerCRM\config\chrome.json` trên từng máy. Để chọn hồ sơ, mở `chrome://version` trong Chrome của tài khoản cần dùng. Lấy phần cuối của đường dẫn hồ sơ, ví dụ `Profile 2` hoặc `Default`. Dừng CRM trước khi đổi cấu hình. Lưu JSON UTF-8 theo mẫu sau, thay cả hai giá trị bằng thông tin trên máy.

```json
{
  "profileDirectory": "Profile 2",
  "accountEmail": "shop@example.test"
}
```

Chạy `run.bat --check` để đối chiếu với tài khoản chính trong danh sách hồ sơ Chrome. Nếu sai thông tin, launcher dừng để tránh mở nhầm tài khoản. Máy chưa có tệp cấu hình vẫn dùng hồ sơ riêng `ui-profile`. Không đưa tệp cấu hình lên Git. Kiểm tra quyền truy cập localhost của tiện ích mở rộng trước khi dùng hồ sơ cá nhân.

Chạy `run.bat` để mở hoặc phóng to lại cửa sổ ứng dụng. Khởi động bằng hồ sơ đã chọn không thay đổi tùy chọn chọn hồ sơ của các cửa sổ Chrome khác. Chỉ cửa sổ CRM được launcher đánh dấu mới nhận lệnh đóng từ `run.bat --stop`.

## Đăng nhập và kiểm tra Chrome Agent

1. Chạy run.bat trên Windows. Chrome mở giao diện CRM ở chế độ ứng dụng và một cửa sổ Instagram riêng. Chrome tự quản lý phiên tại %LOCALAPPDATA%\FlowerCRM\browser-profile. Agent luôn dùng thư mục Default bên trong hồ sơ riêng này. Đóng bằng `run.bat --stop` để Chrome lưu phiên. Instagram có thể yêu cầu đăng nhập hoặc xác minh lại. Không sao chép dữ liệu đăng nhập từ hồ sơ cá nhân.
2. Nhập thông tin đăng nhập và hoàn thành xác minh trực tiếp trên trang chính thức trong Chrome. Không nhập mật khẩu, cookie hoặc mã xác minh vào CRM. Khi yêu cầu đăng nhập xuất hiện, cả ba nguồn dừng. Hai tab còn lại có thể để trống trong lúc chờ.
3. Trong Cài đặt điền tên tài khoản của **shop** (username trên đường dẫn trang cá nhân, bỏ @). Chọn Lưu cấu hình, sau đó Kết nối lại tất cả. Đây là bước đối chiếu tài khoản trước khi thao tác. Sau khi xác minh thành công, tài khoản được cố định trong workspace. Không dùng chung workspace cho shop khác.
4. Kiểm tra ba trạng thái Chính, Chung, Tin nhắn chờ. Chỉ thao tác khi hộp thư hiển thị đúng. Khi lỗi, xem thông báo trong Cài đặt, xử lý trên Chrome rồi kết nối lại. Kết nối lại sẽ điều hướng lại các tab. Kiểm tra bản nháp trong Chrome trước khi làm.
5. Chọn hội thoại trong CRM để mở. Instagram có thể gửi trạng thái đã xem. Đánh dấu chưa đọc sẽ không thu hồi trạng thái này. Không thao tác trực tiếp đồng thời với CRM, nhất là trong lúc gửi hoặc chuyển thư.

## Những gì đã xác minh

Đã chạy Chrome Windows và nhận trạng thái yêu cầu đăng nhập tại Direct. Đã kiểm thử bằng HTML cục bộ với tên vai trò Việt và Anh. Chưa xác nhận tính khả dụng của bất kỳ thao tác sau đăng nhập nào trên tài khoản thật.

Agent cần một liên kết hồ sơ xác định được, tab đã chọn, liên kết hội thoại /direct/t/... và tiêu đề đúng tên. Tin nhắn cần có cấu trúc và nhãn người gửi nhận diện được. Không đọc lịch sử ngoài DOM. Thiếu giờ thì hiển thị dấu gạch. Ảnh đến chỉ hiện mô tả nếu nhận diện được. Không lấy avatar từ URL bên ngoài. Nếu DOM chỉ có nút không định danh, danh sách ảo, tên bị rút gọn, không có trạng thái gửi hoặc hộp thư không hỗ trợ một thao tác, CRM có thể khóa thao tác hoặc báo chưa xác định.

Chỉ gửi văn bản tối đa 2.000 ký tự hoặc tệp JPEG/PNG tối đa 3 MiB được chọn thủ công. Chọn tệp xong phải bấm Gửi. Không có tự trả lời, xử lý hàng loạt, cuộn tự động hay tự mở Spam. Không thử lại lệnh có kết quả chưa rõ. Ưu tiên kiểm thử với tài khoản thử nghiệm được phép và người nhận đã đồng ý.

Khi gặp cảnh báo, checkpoint hoặc giới hạn tần suất, dừng sử dụng và xử lý trực tiếp trên Instagram. Không có cam kết tránh hạn chế tài khoản.
