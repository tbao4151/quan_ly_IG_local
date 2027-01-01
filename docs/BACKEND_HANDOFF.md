# Bàn giao backend Flower CRM

Nhánh feature/backend-integration dựa trên dabf490 của [PR frontend](https://github.com/tbao4151/quan_ly_IG_local/pull/1). [PR backend](https://github.com/tbao4151/quan_ly_IG_local/pull/2) ở trạng thái nháp. Chưa được phê duyệt merge hoặc vận hành với dữ liệu thật.

## Thứ tự kiểm tra

1. Đọc [tiến độ](IMPLEMENTATION_PROGRESS.md), [kiến trúc](BACKEND_ARCHITECTURE.md) và [quy tắc](BUSINESS_RULES.md). Chạy run.bat --check rồi run.bat trên Windows. Không dùng Vite dev để kiểm tra trạng thái tích hợp.
2. Máy bàn giao đã đọc được bảng thật. Trên máy mới cấp quyền xem trước theo [hướng dẫn Google](GOOGLE_SHEETS_SETUP.md). Chọn đúng tab bằng Cài đặt. So sánh A đến W, số dòng, ngày gộp, dropdown D, checkbox B, tên H, cọc Q và giá trị R. Không ghi thật để kiểm tra.
3. Đăng nhập thủ công theo [hướng dẫn Chrome](CHROME_AGENT_SETUP.md). Kiểm tra username, ngôn ngữ, tab đang chọn, dòng hội thoại, preview và chấm chưa đọc. Không tự mở hội thoại thật vì có thể đánh dấu đã xem. Nếu khác giao diện fixture, cập nhật server/instagram.ts và thêm fixture đã loại nhận dạng. Không gửi HTML thô, ảnh khách hay cookie vào Git.
4. Chỉ sau khi có sự cho phép riêng, dùng hội thoại thử và bảng thử. Kiểm tra từng thao tác, kể cả kết quả chưa xác định, người nhận, thay đổi cọc và tác động đã xem. Trước khi chuyển sang bảng thật phải đối chiếu lại URL, tháng và quyền. Không thử bằng thao tác hàng loạt.
5. Kiểm tra âm lượng và mốc nhắc trong giờ làm việc. Đối chiếu [kiểm thử](TEST_REPORT.md), [hiệu năng](PERFORMANCE_REPORT.md) và [rủi ro](THREAT_MODEL.md).

## Điểm sửa mã

| Thành phần | Nơi xử lý |
|---|---|
| Chọn mock hoặc live, HTTP và SSE | src/services/registry.ts, live.ts, src/app/workspace.ts |
| API, cài đặt và xác thực request | server/application.ts, http.ts, core.ts |
| Lưu trạng thái và chống lặp | server/storage.ts |
| Sheets | server/google.ts, sheets.ts, src/domain/sheetMapping.ts |
| Chrome và điều kiện xác minh | server/agent.ts, instagram.ts, actions.ts |
| Đối chiếu, phân loại và mốc nhắc | src/domain, server/reminders.ts |
| Giọng nói | src/app/workspace.ts, WebSpeechService trong src/services/mock/localServices.ts |
| Chạy và dừng | run.bat, scripts/launcher.mjs, server/main.ts |

Không đưa khóa vào biến VITE_ hoặc cho phép thao tác ghi theo range từ UI. Dữ liệu dev nằm trong localStorage của demo, không tự nhập sang môi trường thật. Các mục chưa xác minh phải giữ nguyên trạng thái trong nhật ký tiếp quản.
