# Mô hình đe dọa

Phạm vi là một máy Windows một người vận hành. Tài sản cần bảo vệ gồm phiên Chrome, khóa Google, dữ liệu đơn, nội dung chat, đúng người nhận và tính nguyên vẹn công thức. Ranh giới tin cậy gồm website bên ngoài, tiến trình trên máy, UI cùng origin, backend, hai cửa sổ Chrome và dịch vụ Google.

| Rủi ro | Biện pháp và kiểm tra | Giới hạn |
|---|---|---|
| Website lạ gửi lệnh hoặc DNS rebinding | Bind IPv4 loopback, kiểm Host và Origin, Fetch Metadata, JSON, header phiên, CSP. Test HTTP trong server/core.test.ts | Header trình duyệt có thể bị giả bởi chương trình cục bộ. Không coi đây là ranh giới chống mã độc cùng máy |
| Phiên bị chiếm, người khác dùng máy | Profile riêng, không xuất cookie, khóa Google bằng DPAPI, tắt đọc nội dung mặc định | Người điều khiển máy, extension hoặc mã chạy dưới cùng tài khoản Windows có thể đọc dữ liệu, gọi API hoặc dùng phiên |
| XSS từ Note và tin nhắn | Render text React, không thực thi HTML, kiểm URL, E2E payload dưới dạng chữ | XSS cùng nguồn có thể truy cập phiên trong RAM. Cần tiếp tục theo dõi dependency |
| Gửi sai, trùng hoặc xác nhận giả | Kiểm account, tên, tab, ID và bản nháp, hàng đợi tuần tự, UUID lưu SQLite, so sánh DOM trước/sau | DOM thay đổi hoặc thao tác tay đồng thời vẫn có thể gây sai. Lệnh mới có UUID mới. Không bấm gửi lại khi chưa kiểm tra |
| Ghi sai Sheet hoặc lộ dữ liệu qua URL | Đích API Google cố định, không theo redirect, scope Sheets, giá trị RAW một ô, phiên bản nội dung, từ chối mã trùng, validation, công thức, vùng gộp | Quyền Editor có thể sửa ngoài B/D nếu khóa bị lộ. Giữa lần đọc và ghi vẫn có khoảng tranh chấp |
| Tải tệp, SQL, shell, truy cập đường dẫn | Không nhận file path, mã lệnh hoặc selector từ HTTP. Kiểm chữ ký ảnh, giới hạn body, bind SQL, allowlist tệp tĩnh, lệnh PowerShell cố định | Giới hạn kích thước không thay thế cập nhật Chrome và hệ điều hành |
| Mất điện, máy ngủ hoặc quá tải | WAL, khóa thời gian chờ, khôi phục trạng thái không rõ, đồng bộ lại và bỏ mốc nhắc cũ. Test mở lại và mất kết nối | Không thể nhắc khi máy tắt. Hết dung lượng có thể ngăn ghi trạng thái. Phải kiểm tra dịch vụ gốc |
| Instagram chặn tự động hóa | Dừng khi nhận diện xác minh, không né bảo vệ, không thử gửi lại | Không thể dự đoán mọi dạng cảnh báo hay đảm bảo tài khoản không bị hạn chế |

Không chạy thử tấn công trên Instagram hoặc Google. Kiểm thử bảo mật tập trung vào server cục bộ, trình duyệt fixture và dữ liệu giả. Nếu nghi ngờ lộ khóa, dừng CRM, thu hồi khóa và quyền chia sẻ liên quan, đăng xuất phiên đáng ngờ trực tiếp trong dịch vụ gốc, kiểm tra lịch sử sửa Sheets và tin nhắn đã gửi trước khi tiếp tục.
