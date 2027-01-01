# Báo cáo kiểm thử Flower CRM

Ngày 01/01/2027, Windows, Node 24.15.0, npm 11.12.1, Chrome cài trên máy. Bản gốc dabf490 có 12 Vitest và 6 Playwright. Không xóa bài gốc.

## Nâng cấp giao diện và đồng bộ

| Hạng mục | Môi trường và bằng chứng |
| --- | --- |
| Cắt cửa sổ | Windows 125%, Chrome thật với hồ sơ dùng một lần, HTML cục bộ. Ba vùng 720×530, 890×640 và 800×700 trùng viewport. Hit-test ở giữa vào Agent, trên mép 2 px không vào Agent. Đã thử nhập chuỗi tiếng Việt, chọn chữ, sự kiện copy/paste, cuộn và filechooser trong Playwright. |
| Tách biệt thử nghiệm | Thử SetParent trước khi thử cắt trên cùng cửa sổ làm mất region. Thử cắt trên Chrome mới trước SetParent qua được cả ba kích thước. Agent sản xuất không gọi SetParent. |
| Agent thật | Xác minh tham số 14 tiến trình, Profile 1 cho CRM, Agent giữ phiên riêng. Ba nguồn connected. Sau khi tắt mô phỏng focus, hai lần khởi động có 16/6/1 và 26/6/1 dòng. Lượt cuối có 18 dòng Chính đã lưu ngoài DOM, 33/33 có preview và nhãn giờ. Thu gọn và mở lại panel từ UI Chrome headless cho vùng 1420 → 1030 → 1420, cao 888 px. Clip trùng viewport cả ba lần khi Agent ẩn. Số liệu theo thời điểm. |
| Sheets thật | 127 ID đơn có phiên bản, không bỏ dòng có dữ liệu, cột H và ngày chính xác. UI production báo HTTP 200, hiển thị 2/2 đơn trong ngày. |
| Điều hướng và đồng bộ nghiệp vụ | E2E localhost gồm A → B → C, chọn từ trang Instagram mô phỏng, bảo toàn bản nháp, thêm và sửa đơn, cập nhật panel, phát hiện trùng và lưu liên kết thủ công bằng ID đã xác minh. Tổng cộng 75 Vitest, 9 E2E. |
| Chưa nghiệm thu | ShellHost giữ foreground trong lượt cuối. Chưa xác nhận toàn bộ tương tác trên Agent thật đang nằm trên cùng, Alt+Tab thật, file picker của Windows, bộ gõ, màn hình có DPI khác, sticker, thay đổi đơn hoặc hội thoại thật. Chưa xác minh hết lịch sử. |

## Checkpoint ghép Chrome

Bản 5e04072 qua 68 Vitest và 9 E2E trên Windows. E2E mới kiểm tra một click, thay đổi preview, giữ bản nháp và không tạo ô chat React. Đã kiểm tra run.bat, --stop, --separate, mở lại, đóng Agent, kết nối lại, đóng riêng CRM, thu nhỏ và chuyển màn hình. Xem [giới hạn](NATIVE_CHROME_INTEGRATION.md).

## Kết quả đã chạy trên nhánh Backend

| Phép thử | Kết quả | Phạm vi |
|---|---|---|
| npm run typecheck, npm run lint, npm run build | Qua | TypeScript strict, ESLint, dist và dist-ssr |
| npm run test | 61/61 | Gồm 7 ca cấu hình Chrome, 19 ca Instagram và trình duyệt, 4 ca service client và các kiểm thử nghiệp vụ, HTTP, Sheets và nhắc việc |
| npm run test:e2e | 8/8 | 6 bài frontend cũ và 2 bài qua bản production trên loopback |
| npm audit và npm audit --omit=dev | 0 cảnh báo | Không có kết luận an toàn tuyệt đối. npm báo node-domexception cũ qua phụ thuộc gián tiếp |
| GitHub Actions | [Qua ở 1ff68c6](https://github.com/tbao4151/quan_ly_IG_local/actions/runs/53125308754) | Ubuntu Node 24, Chromium, không dùng tài khoản thật |
| Windows | Qua các lệnh đã thử | run.bat, chạy lại cùng PID, --check, --stop, --dev. Chrome App Mode và Agent tách profile. DPAPI mã hóa và giải mã đúng chuỗi thử |
| Speech | Nhận end trong cửa sổ thu nhỏ | Microsoft An local trên Chrome Windows. Chưa xác nhận âm lượng hoặc độ rõ qua loa |
| Instagram thật | 3/3 nguồn đã kết nối | Đọc danh sách sau đăng nhập, đối chiếu trên CRM. Không mở hội thoại, gửi tin hoặc đổi trạng thái |
| Google thật | Đọc thành công | DPAPI, xác thực, tiêu đề dạng ngắn, mã duy nhất, ngày nhận, giá trị R, vùng gộp A, validation B/D và trạng thái đã kết nối trên UI. Không ghi bảng thật |

## Kiểm tra sau đăng nhập trên Windows

- Chạy lại với thư mục Agent cũ. Tên tài khoản trong giao diện, snapshot backend và DOM khớp. Không cần đăng nhập lại. Đối chiếu 11 dòng đang hiển thị từ ba nguồn với DOM, sau đó kiểm tra lại 11 dòng từ snapshot trên giao diện CRM. Kiểm tra tên, preview, nhãn thời gian, dấu chưa đọc và phân nhóm. Dữ liệu thật chỉ dùng cục bộ khi kiểm tra.
- CRM có 3 trường hợp khớp đơn, 1 trường hợp mơ hồ, 7 trường hợp không khớp. Không chọn đơn thay người dùng. Đây là ảnh chụp số lượng tại thời điểm thử, không đại diện cho toàn bộ lịch sử.
- Kiểm tra command line trong Windows, không thấy cờ tắt sandbox trong cây tiến trình Agent đã kiểm tra. Trang chrome://sandbox trên Chrome chạy bằng cùng hàm khởi động cho thấy 12/12 renderer được kiểm tra có Lockdown và Untrusted.
- Fixture mô phỏng nhãn Profile thu gọn, tiêu đề shop, tab tiếng Anh và tiếng Việt, trang Requests, hàng không có liên kết, đổi tài khoản, nội dung tải chậm, chuyển thẻ còn dữ liệu cũ. E2E xác nhận chọn bản xem trước không phát lệnh mở hội thoại.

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
