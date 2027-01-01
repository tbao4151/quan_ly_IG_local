# Vận hành trên laptop

## Mở ca

1. Chạy run.bat --check để xác định Node, Chrome, dependency, build và port. Máy mới có thể cần mạng để npm ci cài đúng lockfile. Nếu thiếu Node, cài Node 24.15+ dòng 24 và npm.
2. Nhấp đúp run.bat trong thư mục dự án. Chờ Chrome App Mode. Nếu đã chạy, launcher dùng lại backend. Kiểm tra Cài đặt, đúng username, ba nguồn và tên tab tháng. Đọc [Google](GOOGLE_SHEETS_SETUP.md) và [Chrome](CHROME_AGENT_SETUP.md) khi thiết lập lần đầu.
3. Kiểm tra thời gian đồng bộ, ngày nhận, số tiền, các mốc nhắc và giọng đọc. Không xử lý theo dữ liệu cũ. Tạo đơn qua Web App đã lưu và đồng bộ khi quay lại.
4. Kiểm tra người nhận trước khi nhấn Gửi. Đối chiếu tên cột H. Chọn thủ công khi trùng. Chỉ xác nhận cọc sau khi kiểm tra đơn, số tiền và hội thoại.
5. Giữ giao diện mở hoặc thu nhỏ để nghe nhắc. Không đóng tab Agent. Khi rời máy, khóa Windows. Đóng cửa sổ CRM không dừng backend.

## Dừng và dọn dữ liệu

Chờ các thao tác kết thúc trước khi chạy run.bat --stop. Lệnh yêu cầu backend đóng Agent và SQLite, rồi gửi yêu cầu đóng tới cửa sổ CRM mà launcher đã đánh dấu. Các tab Chrome cá nhân vẫn mở. Nếu không còn nhận diện được cửa sổ, hãy đóng riêng cửa sổ CRM bằng nút X. Kiểm tra lại bằng run.bat --check. Khởi động lại sẽ xóa cache RAM của đơn và tin nhắn, giữ profile, cài đặt, khóa, dấu mốc và lịch sử. Dùng nút xóa lịch sử trong Thông báo khi thực sự cần. Thao tác này có xác nhận, vẫn giữ khóa chống trùng.

Dữ liệu nằm dưới %LOCALAPPDATA%\FlowerCRM. config chứa initial.json nếu được cấp riêng và google.dpapi. data chứa local.sqlite cùng tệp WAL/SHM khi đang chạy. browser-profile dành cho Instagram. App Mode dùng hồ sơ Chrome đã chọn trong config\chrome.json. Nếu chưa cấu hình, launcher dùng ui-profile riêng. Xem [cách chọn hồ sơ](CHROME_AGENT_SETUP.md). logs chứa service.log và tối đa một bản trước. instance.json chỉ dùng để điều khiển phiên chạy. Không chỉnh tệp này trong lúc máy chủ hoạt động.

## Cập nhật và phục hồi

- Dừng CRM, kiểm tra git status, giữ riêng thay đổi chưa commit. Chỉ chuyển sang phiên bản đã được duyệt. Dùng npm ci theo lockfile khi dependencies thay đổi. Kiểm tra pipeline, run.bat --check rồi mở lại.
- Để quay lại phiên bản đã duyệt trước đó, dừng CRM và dùng thư mục checkout sạch tương ứng. Không reset thay đổi người dùng. Phiên bản này dùng SQLite schema 1. Nếu có thông báo không tương thích, không xóa database hoặc chạy migration thủ công.
- Đơn nằm trong Sheets. Nếu cần sao lưu metadata, dừng app và xác nhận backend đã đóng, sao lưu data vào nơi được mã hóa có giới hạn quyền. Bản sao có thể chứa tên và ID. Không backup profile, credentials, instance.json hay log. Khi phục hồi bản cũ, kiểm tra nhắc và lệnh đã gửi trước khi dùng lại. Không có cơ chế tự backup hoặc tự khởi động cùng Windows.
- run.bat --dev chạy Vite mock ở 5276 và thoát bằng phím q rồi Enter. Không dùng chế độ này cho vận hành thật.
