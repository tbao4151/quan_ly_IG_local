# Báo cáo kiểm thử Flower CRM

## Nghiệm thu đồng bộ hai chiều ngày 02/01/2027

Nhận nhánh feature/native-chrome-integration ở 5cbe30d sạch, backend 811ef52 đang chạy trước khi build 5cbe30d, frontend không đổi giữa hai mốc. Cả hai trang đều ở General. Sau khi kiểm tra lệnh và bản nháp, restart đúng run.bat và xác minh đủ ba nguồn. Bản mã cuối 9ea4033 có [Actions thành công](https://github.com/tbao4151/quan_ly_IG_local/actions/runs/53285553131). Bản báo cáo sau đó chỉ cập nhật tài liệu. /snapshot và data-build trên UI production cùng trả về 9ea4033, 33 dòng trong đó 18 dòng trực tiếp, 3/3 nguồn. Một lần đo giá trị JSON cache là 9.634 byte trên file SQLite chính 102.400 byte sau các phép thử.

| Phân loại | Kết quả và bằng chứng |
|---|---|
| PASS — Real Instagram | Windows UI Automation kiểm tra cả tab CRM và document Instagram thật trong vùng docked. Chính → Primary, Chung → General, Tin nhắn chờ → Message requests. Đổi trực tiếp từng nguồn, CRM cập nhật. Chuỗi Chính → Chung → Chính → Chờ → Chính trở về Primary. Trước sửa, quét đủ ba nguồn có thể báo nhầm Requests dù Windows hiển thị Primary. |
| PASS — Real Instagram | Với hai thread đã đọc trên hai trang, đổi trực tiếp sang General. Sau sửa 9ea4033, ba nguồn vẫn kết nối, page 1 hiển thị General và page 2 phục hồi Primary. Chọn Tất cả, đổi ngược sang Primary, CRM vẫn ở Tất cả. Chọn khách Chung từ Tất cả đưa đúng General lên trước, khớp thread, panel và không đổi unread. |
| PASS — Real Instagram | Trước mỗi lần chọn khách, đối chiếu dòng chưa có cờ unread, preview cuối từ shop, phiên bản, tài khoản và bản nháp. Chọn từ CRM và từ Instagram trên các dòng khác nhau. Xác minh ID thật, dòng chọn, tên trên panel. Trường hợp khớp duy nhất đối chiếu thêm mô tả, giờ nhận, số tiền còn lại và trạng thái. Google Sheets connected, 128 dòng khi đo. Không ghi Sheets. |
| PASS — Real Instagram | Đối chiếu 9/9 dòng Primary gồm tên, preview, thứ tự, nhãn giờ và trạng thái chưa đọc. Nút đồng bộ báo thành công, bounds không đổi. Đo 30/30 lần POST đọc lại ba nguồn. Bấm Hủy trong modal reset. Không reset cache thật. Xem [độ trễ và CPU](PERFORMANCE_REPORT.md) và [dung lượng](CACHE_MANAGEMENT.md). |
| PASS — Real Instagram | Cùng Chrome cá nhân PID 15660 qua các lần dừng và khởi động. Profile riêng của Agent giữ đăng nhập. Kiểm tra tham số sandbox và clipping bằng run.bat --check. Popup emoji, sticker và chọn tệp rồi hủy. Note, dropdown, menu, di chuyển, resize, maximize, cửa sổ nhỏ và khôi phục. Có lượt UIA mất foreground, dừng thao tác đó và thử lại sau khi kiểm tra HWND. |
| PASS — Fixture | E2E localhost có D lên đầu sau mutation trên cả ba nguồn, pin, preview đi, thời gian, unread, bản nháp, đổi thư mục, trùng tên, mở khách khác nguồn, reset lặp, mất nguồn, phản hồi trước reset giao trễ, kết nối lại. Windows gây crash renderer thử và phục hồi target mới. Ubuntu dùng đóng target qua CDP vì Page.crash không phát sự kiện trên runner. Kiểm tra SQLite cô lập có lỗi ghi, khôi phục sau reset và bảo toàn khóa nghiệp vụ. |
| PASS — Automated | Typecheck, lint, 84 Vitest, build, 11 E2E Chrome trên Windows trong 48,2 giây, npm audit 0. Probe native hồ sơ riêng qua ba cỡ viewport và thao tác bàn phím, selection, scroll, tệp giả. |
| NOT TESTED | Không có bằng chứng đo từ lúc gửi tin thật đến UI. Requests trống. Không xác nhận toàn bộ lịch sử ngoài DOM. Chưa thử IME tiếng Việt thật, DPI 100/150%, chuyển màn hình, popup Restore sau sự cố trên hồ sơ thật, quay infobar trước docking hoặc kiểm thử Alt+Tab riêng ở lượt cuối. |
| BLOCKED | Không tự tạo tin đến, gửi tin hoặc tệp, chuyển khách, ghi Sheets, mở hội thoại chưa đọc hay reset dữ liệu thật. Nếu cần nghiệm thu tin đến, nhờ tài khoản thứ hai gửi tin vào từng nguồn cần đo và ghi giờ gửi. |

### Giới hạn xác minh

Có lần chỉ nhận diện 8/9 dòng Primary, Agent trả IG_ROWS_SELECTOR và giữ cache. Sau đó nhận diện đủ 9/9. Không có dữ liệu cấu trúc đủ để kết luận nguyên nhân dòng đó. Đã bổ sung rowIssues đếm loại lỗi. Khi Instagram vẫn để thread cũ mở sau khi đổi thẻ danh sách, dòng tương ứng có thể biến mất. CRM bỏ chọn và tạm ẩn đơn khi thiếu bằng chứng, quay về danh sách chứa khách hoặc chọn lại dòng sẽ xác minh lại. Không đoán khách theo tên. Một số dòng ảo thay ID khi được dựng lại.

### Bằng chứng cục bộ và thay đổi

Ảnh trên máy Windows trong %LOCALAPPDATA%\FlowerCRM\diagnostics. Các ảnh ready-01-primary, ready-02-general, ready-03-requests, ready-04-direct, ready-04-primary, ready-04-requests, ready-04-open-threads, ready-04-all, ready-05-order, ready-06-panel, ready-06-reverse và ready-06-all có đuôi .png. Không chia sẻ hoặc lưu vào Git. Các ảnh thuộc nhiều lượt, trong đó ready-04-open-threads, ready-04-all và ready-06-all thuộc bản 9ea4033.

- Backend sửa server/agent.ts, server/application.ts, server/folderSync.ts, server/inboxConnection.ts và server/instagram.ts.
- UI và build sửa src/app/workspace.ts, src/features/inbox/ConversationListPanel.tsx, src/features/inbox/InboxScreen.tsx, src/main.tsx, src/services/live.ts, src/stores/inboxStore.ts và vite.config.ts.
- Kiểm thử sửa server/inboxIndex.test.ts, server/instagram.test.ts, src/services/live.test.ts, e2e/live-sync.spec.ts và e2e/flower-crm.spec.ts.
- Tài liệu sửa IMPLEMENTATION_PROGRESS, LIVE_INBOX_SYNC, CACHE_MANAGEMENT, PERFORMANCE_REPORT, TEST_REPORT và NATIVE_CHROME_HOTFIX trong docs. Không đổi giao diện bốn màn hình, công thức đối chiếu, Google Sheets, Win32 hoặc cấu hình profile.

## Live Inbox và cache ngày 02/01/2027

Baseline b7ddc2d. Khi nối lại công việc, ac710eb đã có ba commit triển khai và bốn tệp chưa commit. Đã kiểm tra source, trạng thái runtime, Git history, diff và tài liệu. Không có thay đổi đã stage hoặc stash. Hoàn thiện tại 811ef52. Không thay Native Chrome clipping, profile, xác minh hội thoại, luồng đọc và ghi đơn hoặc giao diện OrderInfoPanel.

| Hạng mục | Bằng chứng |
|---|---|
| Primary thật | Tại baseline, 17 bản lưu đứng trước 9 dòng trực tiếp dù các dòng 1m, 37m chưa đọc đã về snapshot. Sau sửa, Windows UI Automation đối chiếu cửa sổ CRM và cây accessibility thuộc đúng document hiển thị của Agent. 9/9 dòng khớp vị trí, tên, preview, trạng thái đọc với snapshot. CRM khớp cả nhãn giờ. Một dòng ghim 11w đứng trước các dòng phút. |
| Trạng thái | Primary, General, Requests connected, Requests trống khi đo. Sheets connected, 128 đơn. Khởi động lại giữ đăng nhập, không có cặp tên và preview trùng khi lấy mẫu. Không đọc nội dung hội thoại để tạo tin mới. |
| Đồng bộ thủ công | 30 lượt gọi /inbox/sync thật, 30 thành công. E2E kiểm tra đúng ba nguồn, không chuyển khỏi B, bản nháp giữ nguyên, textarea còn focus. |
| Dữ liệu thật | Dùng SELECT đo số byte tại SQLite và đối chiếu API. Không gửi tin, mở hội thoại chưa đọc, di chuyển khách, chỉnh Sheets hoặc reset cache thật. Ảnh desktop chỉ nằm trong %LOCALAPPDATA%\FlowerCRM\diagnostics. |
| E2E localhost | A B C D → D A B C trên ba tab khi B đang mở. Có unread count, timestamp, CSS order, dòng ghim, shop trả lời, tên trùng, đổi tên, root thay thế, chuyển folder, scroll. Kiểm tra thêm nút ảo không href. Hồi quy chọn hai chiều, chọn nhanh, OrderInfoPanel, phân loại và Priority Bar. |
| Reset thử | Hủy, xác nhận, reset liên tiếp, chặn thao tác trùng, mất nguồn, giữ bản nháp, loại phản hồi cũ đến trễ ở cửa sổ thứ hai. Vitest kiểm tra khóa nghiệp vụ nguyên vẹn, lỗi ghi, khôi phục không nhân đôi và tách shop. |
| Kiểm tra mã cuối | Windows Node 24.15.0, PW_CHANNEL=chrome. Typecheck, lint, 83 Vitest, build, 10 E2E trong 33,7 giây và npm audit 0. |

### Windows 125% và giới hạn

- Hai lượt khởi động lại có kiểm tra bản nháp và không có hội thoại đang mở. Sau khi launcher trả về, Agent được quan sát ở trạng thái ẩn tại 646 và 666 ms, chuyển hiện tại 7.244 và 7.344 ms. Không thấy chuỗi ẩn hiện liên tục trong hai lần quan sát 17 giây. Không bắt được chính nhãn infobar bằng UI Automation. Không khẳng định hết nhấp nháy trước ghép. Sandbox và cảnh báo vẫn giữ nguyên.
- Chạy run.bat liên tiếp tái sử dụng backend. Đóng rồi mở lại riêng cửa sổ App Mode giữ nguyên PID backend, Agent và Chrome cá nhân, tạo lại đúng một helper. run.bat --check xác nhận vùng cắt khớp viewport và cờ Agent hợp lệ.
- Thử di chuyển 40 bước, resize hẹp, maximize, minimize, restore, Alt+Tab ra vào và chuyển bốn màn hình. Hit-test vùng giữa về Agent, ẩn khi thu nhỏ hoặc rời ứng dụng. Mở Note từ Đơn hàng. Cửa sổ Agent không che modal. Hộp xác nhận reset trên dữ liệu thật chỉ thử Hủy. Bấm nút Đồng bộ Instagram báo thành công và Agent không đổi bounds. Context menu trên ô tìm kiếm CRM có 12 mục, đóng bằng Escape. Dropdown đơn có 4 lựa chọn trên UI production Chrome headless, Escape đóng, chặn đường ghi. Chưa xác minh trực quan dropdown đó trên desktop.
- Probe Windows hồ sơ thử với HTML cục bộ đạt ba kích thước vùng cắt, nhập chuỗi tiếng Việt, chọn chữ, sự kiện copy/paste, scroll và filechooser Playwright. Không dùng clipboard thật để chứa dữ liệu khách. Không coi các thử nghiệm này là xác minh bộ gõ tiếng Việt, hộp chọn file của Windows trong Instagram, emoji, sticker hoặc menu của hội thoại thật.
- Không ép crash hay tạo popup Restore trên profile thật. Có kiểm tra khôi phục khi mất tab và khởi động sạch. Xem sự cố Restore ở lần trước trong [hotfix](NATIVE_CHROME_HOTFIX.md). Chỉ nghiệm thu DPI 125%. Không thử gửi tin thật, sửa Sheets, thao tác đổi trạng thái hoặc reset cache vận hành.
- Xem [đo độ trễ và tài nguyên](PERFORMANCE_REPORT.md), [cách đồng bộ](LIVE_INBOX_SYNC.md) và [phạm vi reset](CACHE_MANAGEMENT.md).

### Phát hiện sau khi nghiệm thu ba nguồn

Lúc sử dụng sau phép đo, UI Automation nhận diện hai document đều có General được chọn, một document thuộc trang nền. Agent của Chính từ chối nhận danh sách này với IG_FOLDER_MISMATCH. Lỗi trong luồng bấm Chính trước đây là kiểm tra đúng thẻ trước cả khi cho phép người dùng khôi phục thẻ. Đã thêm khôi phục khi chọn rõ nguồn ở CRM. E2E tải lại trang Chung về Primary, xác nhận quét không tự đổi thẻ, chặn khi có draft và xác minh lại sau khi bấm Chung khi hết draft. Gắn observer ngay cả nếu lần đọc đầu sau reload sai nguồn. Không dùng phép thử này làm bằng chứng đã sửa phiên đang mở trên máy người dùng.

## Các lần kiểm tra trước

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
