# Nhật ký triển khai Flower CRM

Ngày 01/01/2027 trên Windows, Node 24.15.0, npm 11.12.1. Nhánh feature/backend-integration dựa trên dabf490 của PR #1 còn mở. Không merge.

| Giai đoạn | Bằng chứng | Còn lại |
|---|---|---|
| 0 | Fetch, đối chiếu GitHub. Bản gốc qua typecheck, lint, build, 12 Vitest, 6 E2E, run.bat --check. npm audit không báo lỗi. README có thay đổi BOM sẵn. | URL riêng có trong lịch sử, kiểm tra quyền chia sẻ |
| 1 | 3c55e28 đã push. Fastify, Zod, SSE qua POST có header phiên, SQLite tích hợp Node 24, TTL và nhật ký lệnh. 15 Vitest và 6 E2E qua. | Không bảo vệ khỏi mã độc cùng tài khoản Windows |
| 2 | f149433 đã push. Service account dùng DPAPI, scope Sheets. Đọc GridData gồm formattedValue, effectiveValue và validation một lần. RAW một ô B hoặc D. 27 Vitest và 6 E2E qua. | Cập nhật sau khi cấp quyền ở cuối trang. Chưa ghi thật. Không có compare-and-swap nguyên tử |
| 3–5 | ae608aa đã push. Một profile Chrome riêng, nhận diện DOM, watch, hàng đợi và xác minh. 36 Vitest gồm 9 ca Chrome fixture, 6 E2E qua. Chrome sạch vào Direct thực sự chuyển sang đăng nhập. | Cần người dùng đăng nhập và xác nhận DOM tài khoản. Không gửi, chuyển hộp thư hay mở hội thoại thật để thử |
| 6–7 | 2c3eccb đã push. 40 Vitest và 6 E2E qua, có test phiên HTTP, SSE, SQLite, lời nhắc, TTS. | Đã bổ sung E2E production và khôi phục kết nối |
| 8 | run.bat --check, mở và mở lại với cùng PID, nhận login_required thật, --stop đóng hai profile riêng, port chỉ 127.0.0.1. 10,77 giây gồm build, 2,64 giây khi đã build. | Đã qua E2E production |
| 9–10 | Chạy thử độ ổn định bằng server/soak.ts, xem .tmp/metrics.log trên máy. | QA, tài liệu, PR |

5290784 đã push launcher. --dev trả HTTP 200 tại 5276 và thoát bằng q. Hai E2E mới kiểm tra bản production qua HTTP và 3 tab fixture localhost. Quan sát Microsoft An là giọng local của Chrome Windows.

GitHub Actions của 2c3eccb phát hiện test giao hoa sai khi máy chạy UTC. Dùng ngày tại Asia/Ho_Chi_Minh và thời điểm nhận UTC+07, thêm lượt kiểm tra dưới UTC. Giữ nguyên assertion ban đầu. Bản sửa 6245b6d qua 10 bài liên quan khi chạy TZ=UTC và qua GitHub Actions 53124692871.

7c6f282 đã push sau 40 Vitest và 8 E2E. Thử DPAPI với chuỗi giả ngoài thư mục dự án trả lại đúng giá trị. Chrome thu nhỏ báo sự kiện end cho giọng ngoại tuyến Microsoft An. Không kiểm tra được chất lượng âm thanh qua loa.

Commit 1ff68c6 qua GitHub Actions 53125308754. Nhận được khóa DPAPI do người dùng cấp trong lúc QA. Đọc Google Sheets thật phát hiện tiêu đề rút gọn tại H, J, K, T, V, W. Bổ sung đối chiếu đúng vị trí và test từ chối đổi H thành cột thông tin người nhận. Xác nhận metadata B BOOLEAN, D ONE_OF_LIST và có vùng gộp A. Không sửa cấu trúc, không ghi thử trên file thật.

Dữ liệu riêng chuyển sang %LOCALAPPDATA%\FlowerCRM\config\initial.json. Không lưu private key, cookie hay dữ liệu khách trong repository. Cần cấu hình Google qua scripts/import-google.ps1, không gửi khóa qua chat. Giữ nguyên 4 màn hình và 12 cột. Tiếp tục kiểm tra bằng npm run typecheck, npm run lint, npm run test, npm run build và npm run test:e2e. Chỉ ghi lại kết quả đã đo.
