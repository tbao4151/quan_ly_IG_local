# Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Không mở được CRM | Chạy run.bat --check trong CMD. Xem %LOCALAPPDATA%\FlowerCRM\logs\service.log. Kiểm tra Node, dung lượng và quyền thư mục. Không dừng tiến trình không rõ nguồn |
| Port 5173 bị chiếm | Kiểm tra Get-NetTCPConnection -LocalPort 5173. Nếu Vite cá nhân đang dùng port này, thoát Vite tại terminal của nó. Chỉ dùng run.bat --stop cho Flower CRM |
| Mất kết nối backend | Mở lại run.bat, giữ cửa sổ CRM để luồng SSE tự lấy snapshot. Nếu vừa cập nhật build, dừng rồi chạy lại khi mọi lệnh đã kết thúc |
| Instagram cần đăng nhập hoặc xác minh | Xử lý trực tiếp trong đúng Chrome của Agent. Kiểm tra username rồi nhấn Kết nối lại. Không tự động lặp khi gặp giới hạn |
| Đã đăng nhập nhưng nguồn báo lỗi | Kiểm tra đúng tài khoản, hộp thư chuyên nghiệp, ngôn ngữ và tab hiển thị. Có thể DOM chưa được hỗ trợ. Dùng Instagram thủ công, không coi thiếu dữ liệu là hộp thư trống |
| Thiếu preview, giờ hoặc trạng thái | Chỉ quan sát vùng giao diện đã tải. Không suy diễn tin đầy đủ hoặc giờ đã xem. Đối chiếu trên Chrome |
| Gửi, chuyển hoặc cập nhật có kết quả chưa xác định | Kiểm tra đúng hội thoại trên Instagram hoặc đúng mã đơn trên Sheets và đồng bộ lại. Không gửi hoặc ghi lại theo phản xạ |
| Không đọc được Sheets | Kiểm tra khóa DPAPI đúng người dùng, mạng, thời gian hệ thống, API đã bật, email dịch vụ đã được chia sẻ và tên tab. Xem GOOGLE_SHEETS_SETUP.md |
| Không sửa được ô | Kiểm tra kết nối, mã F, dòng tiêu đề, ô công thức hoặc gộp, checkbox chuẩn và dropdown trực tiếp. Kiểm tra quyền Editor. Không chỉnh cấu trúc chỉ để vượt kiểm tra |
| URL tạo đơn không mở | Lưu URL triển khai HTTPS kết thúc bằng /exec và cho phép cửa sổ bật lên của CRM. Tự xác thực Google nếu Web App yêu cầu |
| Không nghe tiếng | Bật giọng và từng loại nhắc, kiểm tra âm lượng Windows, thử đọc mẫu. Kiểm tra gói tiếng Việt và giọng đọc trong Settings của Windows, mở lại Chrome. Chỉ chọn giọng local. Giữ cửa sổ CRM mở |
| SQLite bị khóa hoặc hết đĩa | Dừng đúng instance, chờ ghi hoàn tất, giải phóng dung lượng ngoài dữ liệu CRM và mở lại. Không xóa WAL hay profile. Kiểm tra trạng thái tác vụ trên dịch vụ gốc |
