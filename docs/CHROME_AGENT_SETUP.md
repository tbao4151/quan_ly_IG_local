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

Đã kiểm tra cả ba nguồn trên Instagram thật giao diện tiếng Anh trong Chrome Windows. Agent đối chiếu tên tài khoản ở đầu danh sách và liên kết Profile, kể cả khi nhãn Profile bị thu gọn. Hai dấu hiệu phải thống nhất nếu cùng có mặt. Requests không có tiêu đề tài khoản nên phải xác minh bằng liên kết hồ sơ. Agent kiểm tra đường dẫn và tiêu đề Message requests hoặc thẻ đang chọn. Primary và General dùng thẻ có aria-selected. Các nhãn tiếng Việt đã kiểm thử bằng HTML cục bộ.

Một số phiên bản Instagram hiển thị hội thoại dưới dạng nút. Khi thiếu liên kết có mã hội thoại, CRM vẫn hiển thị tên, bản xem trước, thời gian tương đối và dấu chưa đọc. Khóa tạm chỉ có hiệu lực khi dòng còn trong DOM. Chọn dòng trong CRM để đối chiếu cột H. Không thể lưu liên kết thủ công, gửi tin, đổi trạng thái hoặc xác nhận chuyển hộp thư bằng khóa tạm. Khi cần xử lý, dùng trực tiếp Chrome Agent. CRM không mở tin nhắn để thu thập mã. Chỉ các dòng Instagram đã tải được đồng bộ. Không tự cuộn hoặc mở Hidden Requests.

## Chẩn đoán kết nối

| Mã | Hướng xử lý |
| --- | --- |
| IG_ACCOUNT_MISSING | Lưu username của shop trong Cài đặt. |
| IG_ACCOUNT_MISMATCH | Tài khoản đang mở khác tài khoản đã lưu. Kiểm tra Chrome Agent. |
| IG_ACCOUNT_CONFLICT | Tên ở tiêu đề khác liên kết hồ sơ. Kiểm tra tài khoản và tải lại. |
| IG_ACCOUNT_SELECTOR | Không thấy dấu hiệu xác minh. Kiểm tra thẻ Direct và cấu trúc giao diện. |
| IG_LOADING | Chờ tải xong rồi kết nối lại. |
| IG_FOLDER_SELECTOR, IG_FOLDER_MISMATCH | Thiếu hoặc sai thẻ được chọn. Kiểm tra nguồn tương ứng. |
| IG_ROWS_SELECTOR | Không thể xác nhận danh sách hoặc trạng thái trống. |
| IG_LOGIN_REQUIRED | Đăng nhập hoặc xác minh thủ công. |
| IG_BROWSER, IG_DOM, IG_TAB_LOST | Kiểm tra cửa sổ Agent và các tab, sau đó kết nối lại. |

Log lỗi kết nối chỉ ghi nguồn và mã lỗi kèm thời gian và thành phần. Không gửi HTML, ảnh chụp hoặc dữ liệu thật khi báo lỗi.

## Thao tác khi có mã hội thoại xác thực

Chỉ gửi văn bản tối đa 2.000 ký tự hoặc tệp JPEG/PNG tối đa 3 MiB được chọn thủ công. Chọn tệp xong phải bấm Gửi. Không có tự trả lời, xử lý hàng loạt, cuộn tự động hay tự mở Spam. Không thử lại lệnh có kết quả chưa rõ. Ưu tiên kiểm thử với tài khoản thử nghiệm được phép và người nhận đã đồng ý.

Khi gặp cảnh báo, checkpoint hoặc giới hạn tần suất, dừng sử dụng và xử lý trực tiếp trên Instagram. Không có cam kết tránh hạn chế tài khoản.
