# Báo cáo kiểm thử Flower CRM

Ngày 01/01/2027, Windows, Node 24.15.0, npm 11.12.1, Chrome cài trên máy. Bản gốc dabf490 có 12 Vitest và 6 Playwright. Không xóa bài gốc.

## Kết quả đã chạy

| Phép thử | Kết quả | Phạm vi |
|---|---|---|
| npm run typecheck, npm run lint, npm run build | Qua | TypeScript strict, ESLint, dist và dist-ssr |
| npm run test | 44/44 | 8 domain, 4 workflow frontend, 3 service client, 3 HTTP và hàng đợi, 14 Sheets, 10 Chrome DOM, 2 API và nhắc |
| npm run test:e2e | 8/8 | 6 bài frontend cũ và 2 bài qua bản production trên loopback |
| npm audit và npm audit --omit=dev | 0 cảnh báo | Không có kết luận an toàn tuyệt đối. npm báo node-domexception cũ qua phụ thuộc gián tiếp |
| GitHub Actions | [Qua ở 1ff68c6](https://github.com/tbao4151/quan_ly_IG_local/actions/runs/53125308754) | Ubuntu Node 24, Chromium, không dùng tài khoản thật |
| Windows | Qua các lệnh đã thử | run.bat, chạy lại cùng PID, --check, --stop, --dev. Chrome App Mode và Agent tách profile. DPAPI mã hóa và giải mã đúng chuỗi thử |
| Speech | Nhận end trong cửa sổ thu nhỏ | Microsoft An local trên Chrome Windows. Chưa xác nhận âm lượng hoặc độ rõ qua loa |
| Instagram thật | Dừng ở login_required | Cần đăng nhập và kiểm tra khả năng tài khoản |
| Google thật | Đọc thành công | DPAPI, xác thực, tiêu đề dạng ngắn, mã duy nhất, ngày nhận, giá trị R, vùng gộp A, validation B/D và trạng thái đã kết nối trên UI. Không ghi bảng thật |

## Bằng chứng theo luồng

- Bốn màn hình, 12 cột, chọn thủ công, gửi mô phỏng, chuyển hộp thư, xác nhận cọc, Note, Apps Script chặn bằng fixture, chỉnh giọng, cài đặt và theme. Kiểm tra kích thước 1920×1080, 1536×864, 1440×900, 1366×768 và 1280×720. Không kiểm tra trực quan bằng dữ liệu khách thật.
- e2e/production.spec.ts chạy UI đã build với Fastify thật và SQLite tạm. Grid giả có metadata, kiểm tra đúng B3, D3, XSS trong Note, mất mạng, khóa chỉnh sửa, SSE sau restart, cấu hình sau reload. Không khởi động Agent bên ngoài.
- e2e/browser-workflow.spec.ts dùng ba tab HTML localhost, quan sát preview, mở bằng thao tác người dùng, mốc xem, gửi text dưới dạng chữ, unread, cảnh báo, đóng và phục hồi tab. Các bài server/instagram.test.ts kiểm nhãn song ngữ, DOM mơ hồ, đổi người nhận, bản nháp, thiếu xác nhận, chuyển thư mục và kiểm tra ảnh. Chưa gửi ảnh trên Instagram.
- server/sheets.test.ts kiểm lệch dòng, ngày gộp, tiền, validation thay đổi, ô công thức, ô gộp, trùng mã, tab sai, mất dòng, thay đổi cọc, 401/429/503 và không thử lại ghi. Đối chiếu thêm cấu trúc thật ở chế độ chỉ đọc, không sao chép dữ liệu khách vào fixture.
- server/core.test.ts, application.test.ts và live.test.ts kiểm Host, Origin, Sec-Fetch-Site, khóa phiên, Content-Type, kích thước, schema, URL, đường dẫn, tham số SQL, lệnh trùng, timeout, metadata, khởi động lại, quyền điều khiển, giọng local và không fallback mẫu. Payload lớn có thể bị ngắt TCP trước khi client nhận 413. Bài inject kiểm mã 413 tại Fastify.
- Đã kiểm tra license khai báo trong lockfile. Chỉ fsevents tùy chọn có cờ install script. Không phát hiện tệp thông tin xác thực trong danh sách tệp theo dõi và các mẫu bí mật đã quét. Đây không phải kiểm toán toàn bộ lịch sử bằng tay.
- Chạy thêm bộ domain và application với TZ=UTC. Đã sửa lỗi ngày giờ do runner Ubuntu khác múi giờ Việt Nam. Kết quả 10 bài tại thời điểm sửa đều qua.

## Giới hạn

Đo chạy liên tục trong [báo cáo hiệu năng](PERFORMANCE_REPORT.md). Chưa thử lỗi vật lý hết đĩa, mất điện, sleep/resume thật, hết hạn tài khoản thật hoặc xung đột ghi đồng thời trên Google. Không kiểm thử tấn công dịch vụ ngoài. Không có quyền gửi tin, sửa hội thoại hay sửa đơn thật cho QA.
