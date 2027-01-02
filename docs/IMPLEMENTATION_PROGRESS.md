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
| 9–10 | 30 phút 8 giây fixture, 360 khóa lệnh, 1 thông báo. 44 Vitest, 8 E2E, npm audit, build và tài liệu. [PR nháp #2](https://github.com/tbao4151/quan_ly_IG_local/pull/2) dựa trên feature/frontend-ui. | Chờ xác minh tài khoản và quyền thao tác thật. Không merge |

5290784 đã push launcher. --dev trả HTTP 200 tại 5276 và thoát bằng q. Hai E2E mới kiểm tra bản production qua HTTP và 3 tab fixture localhost. Quan sát Microsoft An là giọng local của Chrome Windows.

GitHub Actions của 2c3eccb phát hiện test giao hoa sai khi máy chạy UTC. Dùng ngày tại Asia/Ho_Chi_Minh và thời điểm nhận UTC+07, thêm lượt kiểm tra dưới UTC. Giữ nguyên assertion ban đầu. Bản sửa 6245b6d qua 10 bài liên quan khi chạy TZ=UTC và qua GitHub Actions 53124692871.

7c6f282 đã push sau 40 Vitest và 8 E2E. Thử DPAPI với chuỗi giả ngoài thư mục dự án trả lại đúng giá trị. Chrome thu nhỏ báo sự kiện end cho giọng ngoại tuyến Microsoft An. Không kiểm tra được chất lượng âm thanh qua loa.

Commit 1ff68c6 qua GitHub Actions 53125308754. Nhận được khóa DPAPI do người dùng cấp trong lúc QA. Đọc Google Sheets thật phát hiện tiêu đề rút gọn tại H, J, K, T, V, W. Bổ sung đối chiếu đúng vị trí và test từ chối đổi H thành cột thông tin người nhận. Xác nhận metadata B BOOLEAN, D ONE_OF_LIST và có vùng gộp A. Không sửa cấu trúc, không ghi thử trên file thật.

8a15ed6 đã push. API đọc thật và UI production đã kết nối. Đối chiếu đủ mã riêng biệt, ngày nhận, cột R và dropdown D. Có ô giờ K trống hoặc không chuẩn, không tạo lịch nhắc cho các ô đó. Không lưu số liệu cá nhân. Máy đã có file DPAPI. Chưa xác minh quyền ghi. Xem [báo cáo kiểm thử](TEST_REPORT.md) và [đo hiệu năng](PERFORMANCE_REPORT.md).

## Bổ sung khởi động Chrome trên Windows

- Đã đối chiếu đúng một hồ sơ Chrome hiện có và lưu lựa chọn vào `%LOCALAPPDATA%\FlowerCRM\config\chrome.json` trên máy. Launcher kiểm tra lại tài khoản mỗi lần khởi động. Không chép thông tin đăng nhập. Xem [cấu hình Chrome](CHROME_AGENT_SETUP.md).
- Mở App Mode qua Chrome cá nhân đang chạy. Riêng cờ `--start-maximized` không đủ khi dùng lại tiến trình. Launcher đánh dấu cửa sổ CRM mới và phóng to đúng cửa sổ đó. Khi dừng chỉ gửi yêu cầu đóng đến cửa sổ đã đánh dấu và còn đúng tiêu đề, chương trình Chrome.
- Đã thử trực tiếp `run.bat --check`, mở, thu nhỏ, chạy lại, `--stop` và khởi động lại. Windows xác nhận định danh ứng dụng khớp hồ sơ, không xuất hiện màn hình chọn, cửa sổ đã phóng to, có Thu nhỏ, Khôi phục và Đóng. Lần chạy lại giữ nguyên cửa sổ. Sau khi dừng, tiến trình Chrome cá nhân, cửa sổ ban đầu và số tab vẫn giữ nguyên.
- Agent dùng tiến trình khác với `browser-profile\Default`. Trước và sau khi khởi động lại, trang Instagram có các nhãn Messages và Message requests. CRM chưa có username của shop nên ba nguồn báo lỗi đối chiếu. Cần chủ shop xác nhận username trong Cài đặt và kết nối lại. Chưa thử gửi tin, thay đổi hội thoại hoặc ghi dữ liệu thật.
- Typecheck, lint, 51 Vitest (7 ca cấu hình mới), build và 8 Playwright E2E qua trên Windows. Kiểm tra npm audit cho dependency production ghi nhận 0 lỗ hổng.

## Sửa kết nối Instagram sau khi đăng nhập

- Đã xác nhận username được lưu đúng và truyền từ CRM tới backend. DOM thật có nhãn Profile ẩn, tiêu đề tài khoản trong vùng điều hướng, Requests có tiêu đề riêng và danh sách dùng nút thay cho liên kết trong fixture cũ. Chờ danh sách ổn định, đối chiếu tài khoản và thẻ đã chọn, phân biệt lỗi bằng mã IG_*. Xem [bảng chẩn đoán](CHROME_AGENT_SETUP.md).
- Đã thay cờ mặc định của Playwright bằng danh sách tường minh, bật sandbox và giữ profile cũ. Xác minh sau khởi động lại trên Windows, Agent có 3/3 nguồn connected, không có cờ tắt sandbox. Chrome cá nhân vẫn chạy. Không có thay đổi trong tích hợp Sheets.
- Kiểm tra trực tiếp 5 dòng Chính, 5 Chung, 1 Chờ chưa đọc. CRM khớp 11/11 dòng về tên, preview, thời gian tương đối và trạng thái đọc. Đối chiếu 126 đơn cho 3 khớp, 1 mơ hồ và 7 không khớp. Không ghi dữ liệu thật. Typecheck, lint, build, 61 Vitest, 8 E2E qua. npm audit không có cảnh báo. Xem [báo cáo](TEST_REPORT.md).
- Dòng thiếu mã hội thoại chỉ có thể xem trước và đối chiếu tên. Không tạo mã Instagram giả hoặc dùng tên để gửi tin. Chưa thử thao tác trong hội thoại thật. Chỉ xem xét mở một hội thoại thử sau khi chủ shop đồng ý vì thao tác đó có thể đánh dấu đã xem.

## Nhánh thử nghiệm Chrome Windows

Bắt đầu từ 2b6dbf4. Trước thay đổi, 61 Vitest, 8 E2E, build, typecheck, lint và audit qua. `node scripts/native/probe.mjs` kiểm tra hai hồ sơ Chrome dùng một lần với HTML cục bộ ở DPI 120. SetParent tạo được quan hệ con nhưng liên kết vòng đời cửa sổ và có rủi ro khi DPI khác nhau. Chọn thử ghép cửa sổ độc lập. Chrome tự nới 560 px thành 643 px. Với 800 × 700 và 680 × 470, tọa độ sau di chuyển khớp, hit-test trúng Chrome khi host có focus. Có thể khôi phục rect và style. Dữ liệu giả qua các bài nhập chữ có dấu, phím, cuộn, chọn tệp. Cần kiểm tra tiếp quản lý foreground, modal, kích thước tối thiểu và phiên thật.

### Ghép cửa sổ và khôi phục

Bản thử f0fc621 đã push. Đã tích hợp ghép cửa sổ độc lập với WinEventHook, pipe stdin và kích thước vật lý. Kiểm tra trên Windows 11 tại 125%, vùng giữa 1030 × 937 px. Hit-test trúng PID Agent, focus vẫn ở CRM. Chuyển sang Cài đặt, Đơn hàng, Thông báo và thu nhỏ đều ẩn Agent. Quay lại Hộp thư và khôi phục đều hiển thị lại. Cả ba nguồn kết nối, Requests có trạng thái trống xác thực. Dùng `run.bat --stop` rồi `run.bat --separate` nếu ghép cửa sổ gặp lỗi. Tiếp theo là điều hướng theo thao tác người dùng, quan sát danh sách ảo và đo hiệu năng.

### Kiểm tra định dạng dữ liệu

05f1e0b đã push, 64 Vitest và 8 E2E qua. Khi chỉ đọc các ô thật, formattedValue thể hiện đơn vị khác số gốc ở 125 giá, 42 phí giao và 126 cọc dương. Dùng chuỗi của từng ô M/P/Q/R để hiển thị, không nhân số cố định, không thay đổi công thức, số gốc hoặc đường ghi. Tách nhãn Tên và SĐT trong cột L vì 106 kết quả cũ lẫn nhãn điện thoại vào địa chỉ. Đối chiếu khách vẫn chỉ theo H.

### Điều hướng do người dùng yêu cầu

455508e đã push. Đọc lại 126 đơn, 125 giá dương có định dạng, không còn nhãn SĐT trong phần địa chỉ. Chọn dòng CRM qua hàng đợi, đối chiếu tài khoản, nguồn, phiên bản và khóa gắn với phần tử, chặn bản nháp và tên trùng. Không lấy tên làm định danh. Chỉ đồng bộ lựa chọn sau khi có bằng chứng từ đường dẫn, dòng và tiêu đề. Dùng thao tác gốc cho gửi tin và chuyển hộp thư. Đổi giữa ba tab thật 26–51 ms trong lượt đo. Không thử mở khách thật. Một lần cuộn thử thay 5 dòng bằng 6 dòng khác. Bộ đếm tooltip phân biệt số dòng trong vùng nhìn, DOM và số khóa quan sát có giới hạn.

### Checkpoint trước đợt nâng cấp giao diện và đồng bộ

Bản 5e04072 đã push. 68 Vitest, 9 E2E, lint, typecheck, build và audit qua. Phiên thử có 3 nguồn, không mở hội thoại thật. Sau đóng Agent, 3 nguồn báo lost và Kết nối lại phục hồi đủ 3. Đã thử chế độ riêng và quay lại ghép. Đã đóng riêng CRM rồi mở hai lần vẫn giữ backend và Agent. Xem docs/NATIVE_CHROME_INTEGRATION.md.

Phase 1 đối chiếu với 2b6dbf4. Đường đọc server/sheets.ts chỉ thêm formattedValue hiển thị. Sync đang gộp cả yêu cầu thủ công vào lượt đang chạy, chưa kiểm tra thứ tự SSE và response. Log có sheets_unavailable nhưng không lưu lỗi nhạy cảm. Đọc thật trước nâng cấp có 127 đơn với phiên bản, dòng cuối 129, 1.112 ms. DOM Primary có 7 dòng trong khi đã quan sát 47 khóa. General tương ứng 7 và 26. this.rows.set thay thế toàn bộ danh sách. Đang bỏ qua click khi loading và xóa lựa chọn trước xác minh. Dự kiến sửa scripts/native, server/agent*, instagram, navigation, sheets, application, live service, workspace, các store, panel và test liên quan.

### Phase 2 — Cắt cửa sổ Agent

Từ checkpoint 535f7c0. Windows.cs đo Chrome_RenderWidgetHostHWND theo client và DPI, Dock.cs dùng SetWindowRgn và bù khung ngoài. Style tiêu đề đơn thuần không cắt được toolbar trong client. Giữ ba tab do đó không đổi sang App Mode một trang cho Agent. dock.ps1 chờ đúng PID và cửa sổ có marker, ẩn khi khởi động, trả lại khung đầy đủ khi tách. server/agentBrowser.ts mở thẳng ba URL Direct, không truyền about:blank. NativeChromePanel dành 24px cho trạng thái và mở riêng vì giới hạn chiều cao window ở 125%. Đổi sang cửa sổ riêng khi tab ra ngoài Direct hoặc cần xác minh.

Windows thật khởi động backend 2,25 giây. Chrome có sandbox, ba nguồn connected, 8/6/0 dòng và 127 đơn. Thử Windows khi ShellHost giữ foreground, chuyển chiều rộng 1030 → 865 → 1030, viewport đo cuối 500,83 kích thước 1030×907 khớp vùng clip 9,178 kích thước 1030×907. Không coi đây là kiểm chứng hiển thị foreground, file picker, đổi màn hình, IME hay không lóe cửa sổ trong vài khung hình đầu. Chrome đôi khi bỏ qua start-minimized. Khi thiếu viewport hợp lệ phải ẩn hoặc mở riêng. Tên lớp renderer có thể thay đổi theo Chrome.

Phase 2 qua typecheck, lint, 68 Vitest, build, 9 E2E (21,9 giây), audit 0. Lượt đầu E2E đợi composer sau khi cảnh báo đã khóa nhập. Sửa thứ tự fixture nhập trước khi tạo cảnh báo và xác nhận số tin không tăng.

### Phase 3 — Điều hướng và kiểm chứng

Sau a8d695b. server/navigation.ts và agent.ts giữ một thao tác đang chạy, chỉ nhận lựa chọn mới nhất đang chờ, kiểm tra thứ tự request và đọc song song trạng thái bản nháp. Xác nhận cọc yêu cầu đúng thread đang mở cả trước và sau kiểm tra Sheets. instagram.ts đối chiếu chỉ dấu lựa chọn hoặc lượt bấm vào đúng phần tử, URL thread và tiêu đề. Không theo dõi bàn phím hay nội dung nhập. workspace.ts, live.ts, inboxStore và các panel tách highlight, yêu cầu, lựa chọn thực và lựa chọn đối chiếu. Khi chưa xác minh, ẩn thao tác theo khách.

Lượt thử A → B → C ban đầu bị lần quét nền xóa lựa chọn. Giới hạn lần quét sau mở theo đúng nguồn. E2E localhost với Chrome, Fastify, DOM và UI thật của CRM đo 76,4 ms mở và 344,3 ms cập nhật preview so với 125,6 và 849 ms trước đây. Một mẫu mỗi lần, không suy ra SLA của Instagram. Đã thử lượt bấm trực tiếp, chuyển nhanh và bảo toàn bản nháp bằng fixture. Chưa mở thread khách thật.

Phase 3 qua typecheck, lint, 69 Vitest, build, 9 E2E trong 26,5 giây và audit 0.

### Phase 4 — Danh sách phân trang

Sau 78c3719. server/scrollList.ts chỉ cuộn trong danh sách không focus, tối đa 8 bước cách nhau 650 ms, dừng khi có tương tác hoặc điều hướng. server/agent.ts và inboxIndex.ts giữ tối đa 500 dòng trong 24 giờ. Chỉ lưu metadata ID số trong SQLite sau khi xác minh shop. Các nút không có ID dùng khóa DOM phiên hiện tại, dấu hiệu ảnh và tên hoặc nội dung hiển thị để thay bản xem trước trùng. Không tải URL ảnh ra ngoài. Không dùng dấu hiệu này để mở chat. Nếu virtual scrolling đã thay phần tử, cần chọn lại dòng mới. Không bảo đảm khử trùng khi cả tên và ảnh thay đổi. Không tự kết luận username từ tên thường. ConversationListPanel đánh dấu Đã lưu, tooltip nhắc giới hạn lịch sử.

Instagram thật sau khởi động có 16 Chính (8 đang trong DOM), 6 Chung và 2 Requests. Cả 24 có preview và nhãn thời gian, 3 chưa đọc, không trùng cặp tên/preview. Không thấy tên 1 nên không thể quy kết nguyên nhân trường hợp cũ. Đã siết server/instagram.ts dựa trên DOM thật và thử badge lẫn tên số hợp lệ bằng fixture. 12 tên khớp cột H, 1 tên có nhiều dòng. Chưa xác minh toàn bộ lịch sử, thao tác đổi folder thật hay thay đổi avatar. Qua typecheck, lint, 72 Vitest, build, 9 E2E (22 giây), audit 0.

### Phase 5 — Đồng bộ Sheets

Sau f3a1b8c. ID, tab và địa chỉ Apps Script đang cấu hình trùng cấu hình cục bộ. Đọc trực tiếp GoogleGrid, không qua Apps Script. Không mở hoặc thực thi deployment tạo đơn. Kiểm tra A2:W thật có 535 dòng do định dạng, 127 dòng nghiệp vụ tới dòng 129, không dòng trống xen giữa, không lệch H, đủ 127 phiên bản và ngày, A và J khớp, múi giờ máy Asia/Saigon. Tab mang tên tháng trước vẫn chứa dữ liệu tháng này. Giữ tab người dùng đã chọn.

server/application.ts và sheets.ts xếp lượt đọc mới khi /sync đến trong lúc đang đọc, gộp các yêu cầu cùng chờ, giữ lịch 45 giây. src/services/live.ts bỏ response cũ theo phiên backend và số lần cập nhật. ordersStore.ts để workspace cập nhật dữ liệu live từ một nguồn. nameMatching.ts bỏ ký tự ẩn trước NFC. Giữ mapping, quyền, cách chọn ngày và liên kết thủ công.

Thật trên Windows, /sync 922 ms (revision 1 → 2), khớp snapshot. Chrome headless trên UI production cùng backend 5173 chặn riêng lệnh ghép cửa sổ để không tranh điều khiển, bấm nút đồng bộ nhận HTTP 200 trong 1.080 ms tính đến thông báo, 127 đơn, hiển thị đúng 2/2 đơn ngày hiện tại. Không lỗi JS. Đã kiểm chứng thêm đơn sau dòng trống, sửa mô tả, nhãn và panel đang mở, thêm đơn trùng thành ambiguous trong E2E localhost, không ghi Sheets thật. Typecheck, lint, 75 Vitest, build, 9 E2E (27,1 giây), audit 0.

### Phase 6 — Kiểm tra tích hợp tại Windows

Sau 719f10e. Phát hiện Playwright mô phỏng focus trên tất cả tab. Thử với hai tab Chrome dùng một lần cho kết quả cả hai đều true. agent.ts khôi phục tín hiệu thật bằng cách tắt mô phỏng focus qua phiên CDP cục bộ rồi detach, chỉ theo dõi lựa chọn trên nguồn được kích hoạt. Không thay đổi fingerprint hay gọi API Instagram. Khi đã biết thread thật, kiểm tra lại URL, tài khoản, nguồn, dòng và tiêu đề trước khi cho phép lưu liên kết đơn thủ công. Test E2E gắn đúng ID số sau khi có nhiều đơn. Các nút không có bằng chứng vẫn bị khóa.

Sửa probe.mjs để thử độc lập trên HTML cục bộ. Khi thử SetParent trước, Chrome có thể xóa vùng cắt. Không dùng SetParent cho Agent. Thử cắt trước trên cửa sổ mới qua cả ba kích thước và hit-test. run.bat --check biên dịch helper và kiểm tra tham số thực tế, không in dữ liệu riêng. Tự động kiểm duyệt đã chặn lệnh dọn hồ sơ thử trong .tmp. Các file tạm nằm ngoài Git. ESLint bỏ qua .tmp và dist-ssr, chạy lại 4,14 giây.

Máy thật 125%, khởi động 2,59 giây đến khi launcher trả về, tái dùng backend thành công. Chrome cá nhân giữ nguyên PID qua nhiều lần --stop. 14 tiến trình Agent không có cờ tắt sandbox. Thử điều khiển panel CRM qua Chrome headless, Win32 kiểm tra viewport và vùng cắt khớp 1420 → 1030 → 1420 px, cao 888 px khi Agent ẩn. Chuyển sang Đơn hàng gửi hide, HTTP 200. ShellHost vẫn giữ foreground nên chưa kết luận về ghép toàn bộ cửa sổ ở foreground. Không chứng nhận mọi khung hình lúc khởi động, DPI khác, Alt+Tab vật lý, bộ gõ, hộp chọn file Windows, gửi sticker, ảnh hoặc thay đổi dữ liệu thật.

Lượt cuối Instagram thật 26/6/1, 18 dòng đã lưu, 33 có preview và giờ, 2 chưa đọc. Không trùng cặp tên và preview. Có 16 tên khớp H, 2 tên nhiều dòng. Đồng bộ Sheets thật từ UI 1.450 ms, 127 đơn, 2/2 đơn hôm nay. Không tự mở thread, gửi tin, đổi trạng thái, chuyển khách hoặc ghi Sheets. Kiểm tra cuối qua typecheck, lint, 75 Vitest, build, 9 E2E (29,9 giây), audit 0. Xem TEST_REPORT.md và PERFORMANCE_REPORT.md. Còn cần hội thoại thử được chỉ định và quyền riêng cho hành động có tác động thật.

### Kiểm tra CI sau 208b940

Đã truy cập được trạng thái GitHub Actions. Lượt 53169097685 và các lượt trước thất bại ở server/instagram.test.ts khi Chromium headless shell trên Ubuntu báo không có sandbox khả dụng. Không bỏ sandbox hoặc chỉnh chính sách máy. Cố định runner Ubuntu 24.04, dùng Google Chrome có sẵn và cùng PW_CHANNEL cho Vitest và Playwright, chỉ yêu cầu quyền đọc repository. Xem kết quả ở tab Actions theo commit.

Windows với PW_CHANNEL=chrome qua typecheck, lint, 75 Vitest, build, 9 E2E (28,4 giây), audit 0.

### Hotfix ngày 02/01/2027 — Chẩn đoán và clipping

Baseline sạch 2fb7ab4, Git checkpoint cục bộ checkpoint/hotfix-native-2fb7ab4. Ảnh desktop riêng trong %LOCALAPPDATA%\FlowerCRM\diagnostics, không đưa lên Git. Ở 120 DPI, nội dung và hit-test bắt đầu tại (500,82), vùng cắt (9,178) rộng 1030 cao 907 trong cửa sổ ngoài (491,-96). Desktop trước sửa có nền #f3f3f3 phía trên, dù Windows báo hit-test vùng này thuộc CRM. Thử độc lập tắt DWMWA_SYSTEMBACKDROP_TYPE trên đúng HWND Agent làm mất vùng xám. Tắt vẽ khung ngoài của DWM làm mất bóng cửa sổ. Khôi phục thuộc tính khi tách, không sửa Profile 1. NativeChromePanel làm tròn theo hai mép, Sonner nằm bên panel trống. Ảnh sau sửa lấy đủ desktop với CRM ở foreground. Kiểm tra 75 Vitest, 9 E2E (29,9 giây), gồm toast khi đóng và mở panel, typecheck, lint, build và audit 0.

Lượt baseline chọn một dòng đã đọc có preview cuối từ shop và đúng một đơn. Highlight 24 ms, endpoint mở trả 502 sau 4.392 ms, unverified và panel không có đơn. CommandQueue đang đổi mọi lỗi sau click thành cảnh báo gửi lại. Không thay đổi backend Sheets.

Đo hai lượt liên tiếp 67,02 và 67,11 giây. Tổng 844 mẫu cùng focus CRM và cùng client, viewport và region. Đếm tạm trong helper, khoảng 65 giây đầu có 37 gói, 1 SetWindowPos, 2 SetWindowRgn và 2 DWM. Khoảng 65 giây idle tiếp theo có 36 gói giống nhau, 244 lượt kiểm tra và 0 lần ghi ở cả ba loại. CPU một lõi lần hai của helper 0,070%, backend 0,885%, nhóm Agent 17,137%. Không thay heartbeat. Thanh tự động hóa do Chrome tự vẽ vẫn tồn tại ngoài vùng cắt. Không có bằng chứng vòng lặp ghi lúc idle, chưa khẳng định mất nhấp nháy trước lúc ghép.

### Hotfix xác minh Direct

Sau da301dc. Với một hội thoại đã đọc trên Instagram thật, khoảng 142–4.830 ms sau mở, URL thread, dòng chọn, tài khoản, nguồn và visibility đều đúng nhưng title trống. DOM có main → a[role=link][href] → h2[dir=auto] → span[title]. Selector cũ chỉ xét header hoặc nút. Bổ sung dạng liên kết cùng origin, loại vùng danh sách và nội dung tin. Duy trì bằng chứng thread và dòng chọn, không xác nhận chỉ bằng tên. Tách visible, document.hasFocus, nguồn và định danh Page. Khóa panel khi route đổi, kiểm tra lại có giới hạn khi tiêu đề đến muộn. CommandQueue giữ lỗi mở chat riêng với lỗi đã thử gửi. Log native_navigation trong service.log ghi thời lượng tích lũy, mã băm tạm theo phiên cho ID, không có tên, nội dung, đường dẫn, khóa lệnh hoặc dữ liệu đăng nhập.

Lượt sau sửa chọn dòng đã đọc từ UI production Chrome headless nối Agent thật và Sheets thật. Từ sự kiện click đến highlight 9 ms, từ backend nhận đến click DOM 51 ms, URL đúng 70 ms, tiêu đề và xác minh 297 ms. Từ click UI đến panel đúng khách 323 ms, HTTP 200. Chọn trực tiếp dòng khác qua Windows UI Automation trên Instagram, backend xác nhận trong tối đa 338 ms gồm cả thời gian đo. Không mở dòng chưa đọc. Kiểm thử typecheck, lint, 77 Vitest, build, 9 E2E (31 giây) và audit 0.

### Hotfix liên kết đơn sau e89323b

InboxScreen chỉ cấp đơn cho hội thoại đã xác minh khớp ID, giữ highlight ngay khi chọn. Sau lỗi mở đọc lại /inbox một lần, bỏ qua ý định cũ. Giữ nguyên Orders Store, OrderInfoPanel, cột H, đối chiếu thủ công và tích hợp Google Sheets. Lượt A → B → C trên dữ liệu thật hiện đúng đơn C sau 373 ms và không có toast lỗi. Đồng bộ Sheets chỉ đọc trả 128 đơn, hiển thị 2/2 đơn hôm nay. Alt+Tab, minimize, maximize, di chuyển và chuyển bốn màn hình đạt. Typecheck, lint, 77 Vitest, build, 9 E2E (31,1 giây), npm audit 0. CI của e89323b thành công. Xem [báo cáo Windows](NATIVE_CHROME_HOTFIX.md) về cách đo, log đã ẩn dữ liệu, giới hạn và lần phục hồi sau popup Restore. Còn kiểm tra nhấp nháy trước ghép, modal/dropdown khi có trường hợp thực tế phù hợp và DPI khác. Không ghi dữ liệu thật.

### Live Inbox 1 — 02/01/2027

Mốc sạch b7ddc2d. Khi tiếp quản cả ba tab IG_TAB_LOST, kết nối lại bằng đúng Agent, cả ba connected. Tái hiện 17 dòng cache đứng trước 9 dòng Primary, dòng ghim và dòng chưa đọc đã có trong snapshot. Đọc [phân tích và cơ chế mới](LIVE_INBOX_SYNC.md). Đã thêm kiểm tra version độc lập, sự kiện khi root thay thế, thứ tự hiển thị và vị trí cuộn. E2E localhost đo Primary 104 ms, General 101 ms, Requests 92 ms. Chưa suy ra độ trễ tin thật. Không thay clipping hay Sheets. Tiếp theo là đồng bộ thủ công và quản lý dữ liệu cục bộ.

Lượt kiểm tra Windows phase 1 đạt typecheck, lint, 78 Vitest, build, 10 E2E (33,7 giây) và npm audit 0.

### Live Inbox 2 — Đồng bộ thủ công

Commit 661dad3 đã qua GitHub Actions. Nút Đồng bộ Instagram đọc ba trang qua /inbox/sync, đợi lần quét đang chạy và khóa tác vụ trùng ở cả hai phía. Không reload, focusTab, gọi Sheets hoặc click dòng. Lưu giờ đồng bộ đủ ba nguồn và trạng thái lỗi. E2E giữ hội thoại, focus DOM và bản nháp sau khi sync. Typecheck, lint, 78 Vitest, build, 10 E2E (29,1 giây), audit 0. Trước nâng cấp lưu trữ, SQLite thật chỉ có một giá trị threads:* là mảng trống 2 byte, các nút ảo không sống qua restart.

### Live Inbox 3 — Cache

CI ad227f9 thành công. Cache theo tài khoản tại [CACHE_MANAGEMENT.md](CACHE_MANAGEMENT.md). Bỏ dọn threads sau 24 giờ cả trong index lẫn SQLite, bỏ giới hạn loại bỏ dòng cũ tự động. Chỉ giữ metadata rút gọn trên đĩa. Cài đặt hiển thị số dòng, byte SQLite, trạng thái, thời gian, nút đồng bộ và xác nhận reset. Thay nguyên tử một giá trị sau khi xác minh ba DOM, giữ dữ liệu nếu bị chặn. Windows sau khởi động mới đọc 15 dòng, 4.373 byte, khớp truy vấn SQLite chỉ đọc, cả ba nguồn connected. Không reset thật. Fixture đã thử hủy, reset liên tiếp, mất nguồn, khóa song song, lỗi ghi, giữ bản nháp, khóa nghiệp vụ, khôi phục. Đạt typecheck, lint, 81 Vitest, build, 10 E2E (33,8 giây) và audit 0. Đang đo CPU và nghiệm thu Windows.

### Tiếp quản và checkpoint phase 4 — Live Inbox

- HEAD khi tiếp quản ac710eb trên feature/native-chrome-integration, cùng remote. Không có staged, stash hay file chưa theo dõi. Kiểm tra 20 commit, diff, mã và tài liệu. Một backend, một helper, một Agent riêng với ba nguồn connected và một App Mode. Các commit 661dad3, ad227f9, ac710eb có CI thành công.
- Giữ và hoàn thiện bốn tệp đang sửa server/agent.ts, server/instagram.ts, server/inboxIndex.ts, e2e/live-sync.spec.ts. Gộp callback MutationObserver đến lần đọc tiếp theo, đo thời điểm thay đổi danh sách, bỏ qua upsert nếu dữ liệu quét không đổi. Khi ngắt nguồn, bản sao trong rows từng có thể trùng ID với dòng đã chuyển nơi khác và bị loại cả hai. Đồng nhất trạng thái cached tại index và vô hiệu hóa chữ ký từng nguồn. Giữ khóa dòng khi đổi tên trên cùng nút cùng ảnh, luôn kiểm tra lại phiên bản trước click.
- Thêm kiểm tra server/instagram.test.ts, server/inboxIndex.test.ts, e2e/native-inbox.spec.ts và hai cửa sổ trong e2e/live-sync.spec.ts. Phản hồi thủ công từ trước reset giao trễ sau reset, dòng cũ vẫn bị loại. Đã chạy typecheck, lint, 83 Vitest, build, 10 E2E (33,7 giây), npm audit 0. Lượt localhost đơn 102/91/92 ms tương ứng Chính/Chung/Chờ. Mẫu đầu Primary thật từ sự kiện DOM đến CRM 90 ms. Không xác định đây là tin nhắn mới.
- Chưa reset cache thật, gửi tin hoặc ghi Sheets. Còn thu mẫu idle và nghiệm thu popup, focus, các tương tác Windows khả thi. Bổ sung PERFORMANCE_REPORT và TEST_REPORT, theo dõi Actions commit cuối. Có thể dùng git log -1 để xác định chính xác checkpoint.

### Phase 4–7 — Nghiệm thu Windows và phục hồi thẻ Instagram

- Checkpoint 811ef52 và CI thành công. Đã thu 5 lượt CPU, RAM trên 305 giây mỗi lượt, bảy mẫu thay đổi danh sách thật 88–98 ms, kiểm tra 9 dòng Primary bằng UI Automation và 30/30 lượt đồng bộ thật. Xem [hiệu năng](PERFORMANCE_REPORT.md) và [nghiệm thu](TEST_REPORT.md). Có ảnh desktop live-before.png và live-after.png trong diagnostics cục bộ.
- Sau khi đo, cả hai trang Instagram đang hiển thị General. Chính báo IG_FOLDER_MISMATCH và đang dùng cache. Hội thoại ở Chung vẫn được xác minh. Bản chạy 811ef52 từ chối chọn lại thẻ sai. Thay đổi tiếp theo ở server/agent.ts, server/inboxConnection.ts và e2e/live-sync.spec.ts phục hồi theo thao tác bấm thẻ Chính/Chung, giữ quét nền chỉ đọc. Cập nhật LIVE_INBOX_SYNC, PERFORMANCE_REPORT, TEST_REPORT. Windows chạy lại typecheck, lint, 83 Vitest, build, 10 E2E (40,1 giây), audit 0.
- Phiên đang sử dụng vẫn chạy backend 811ef52. Không restart khi người dùng đang có hội thoại mở. Chờ quyền trước khi thao tác chọn lại thẻ trên phiên thật. Khi người dùng sẵn sàng, đóng an toàn CRM sau khi kiểm tra bản nháp, khởi động lại qua run.bat để dùng backend mới, kiểm tra trạng thái cả ba nguồn. Không reset cache thật. Giới hạn còn lại là đo Requests có dữ liệu, sự kiện tin mới thật, crash/Restore, IME, picker trên Instagram và DPI khác. Không có yêu cầu thay đổi nghiệp vụ hay clipping.
- Git log -1 cho mã commit checkpoint này. Kiểm tra Actions theo SHA trên feature/native-chrome-integration, không merge main.

### 2027-01-02 · Đồng bộ hai chiều, phase 1–2 và 4

- Nhận nhánh feature/native-chrome-integration sạch ở 5cbe30d. Runtime 811ef52 khởi động trước build mới, UI giống nhau. Kiểm tra không có lệnh hoặc bản nháp, dừng và chạy lại qua run.bat. Bản 5cbe30d kết nối 3/3 và Sheets. Trước đó hai trang cùng chọn General, Primary chỉ còn cache. Bộ lọc đổi ngay trên click và định tuyến cố định theo nguồn cũ của page, xem LIVE_INBOX_SYNC.md.
- Đã sửa server/agent.ts, application.ts, folderSync.ts, stores/inboxStore, services/live, workspace, InboxScreen, ConversationListPanel. Định danh trang theo target, đổi ánh xạ sau khi xác minh DOM, phục hồi trang nền, tuần tự hóa ý định chọn nguồn và khách. Tất cả giữ thứ tự nội nguồn và ghép theo thời gian đáng tin cậy. vite.config.ts và main.tsx cho phép kiểm tra phiên bản thực.
- Windows chạy typecheck, lint, 84 Vitest, build, 10 E2E Chrome (38,3 giây), audit 0. Các bài mới ở inboxIndex.test, live.test và live-sync.spec. Lượt riêng 101/105/95 ms từ thay đổi fixture đến UI. Chưa phải đo tin đến thật. Đã thu mẫu docked 305 giây trên bản cũ, đang đo tách cửa sổ.
- Tiếp theo kiểm tra Actions của checkpoint này bằng git log -1, build lại ở HEAD sạch và restart có kiểm tra bản nháp. Nghiệm thu UIA trên Windows, phase 3–7, thu ảnh chỉ cục bộ và cập nhật báo cáo. Không ghi Sheets, không gửi tin hay reset cache thật.

### 2027-01-02 · Xác minh danh sách trên Windows và khôi phục target, phase 1–3, 6, 9

- Checkpoint 0dbe046 đã qua Actions 53251026975. Phát hiện thêm trên Windows 125% và tái hiện trong profile Chrome bỏ đi. document.hidden báo false ở cả ba trang. Sau một lần quét, verifiedFolder có thể bị ghi đè bởi Requests. Chỉnh server/agent.ts và folderSync.ts để gắn lựa chọn với page được kích hoạt, bảo vệ tương tác mới, giữ thứ tự ý định theo từng client và đợi tác vụ đang đồng bộ. Khi đổi từ General sang Requests, cần đợi trang nền tải lại đúng danh sách trước khi chọn General. Đã điều chỉnh inboxConnection.ts và instagram.test.ts. Bổ sung số lượng lỗi cấu trúc trong instagram.ts. Có lần Primary chỉ đọc được 8/9 dòng. Chưa xác định chắc chắn loại dòng tại thời điểm đó. Không ghi nhận thành công khi thiếu dòng.
- Trên bản cục bộ sau khi sửa, UI Automation xác nhận Chính, Chung, Chờ khớp Primary, General, Message requests, cả ba chiều ngược và chuỗi năm lần nhanh về Primary. Đối chiếu 9/9 dòng thật Primary, 3/3 nguồn và Sheets. Ảnh ready-* lưu riêng trong diagnostics. Thử mất renderer trên localhost cho thấy reload bị Playwright từ chối. Chỉ thay target danh sách đã crash khi reconnect có đủ điều kiện. E2E live-sync.spec.ts kiểm tra khôi phục Requests, mất context, thay target, khách trùng tên khác nguồn, reconnect không rời thread, phản hồi trễ và lệnh đồng thời.
- Đã chạy typecheck, lint, 84 Vitest, production build, 11 E2E Chrome (46,4 giây), npm audit 0. Tiếp theo kiểm tra Actions, hoàn tất 3 lượt đo liên tục, nghiệm thu khách đã đọc, OrderInfoPanel, kiểm tra lại native và nạp bản build sạch. Không reset cache thật, không gửi tin, không ghi dữ liệu nghiệp vụ. Xem mã checkpoint bằng git log -1.

### 2027-01-02 · Kiểm tra lại sau khi tiếp tục, phase 3, 6 và 9

- HEAD 9934aa3 sạch, phiên thử cục bộ từ 0dbe046 có sửa đổi đang đo, vẫn kết nối 3/3 và Sheets. Trên hai hội thoại khác nhau ở General đã đọc, tin cuối do shop gửi, UIA chọn từ CRM rồi chọn trực tiếp trên Instagram. Cả hai xác minh được ID thread, đúng tên trên panel, số dòng chưa đọc không đổi. Lần chọn ngược khớp cả tên, mô tả, giờ, còn lại và tình trạng trên Sheets. Ảnh lưu cục bộ.
- CI 53252709715 hết thời gian chờ sự kiện crash 2,5 giây ở cả hai lần. Tách giới hạn chờ renderer trong e2e/live-sync.spec.ts thành 15 giây, giữ kiểm tra trạng thái mất trang và hồi phục. Trên Windows luồng bốn màn hình từng hết 30 giây giữa bài, tăng riêng thời lượng toàn bài trong e2e/flower-crm.spec.ts. Không nới ngưỡng Live Inbox. Đã chạy lại typecheck, lint, 84 Vitest, build, 11 E2E (46,2 giây), audit 0. Đợi CI theo SHA mới.
- Đã thu đủ năm lượt trên 300 giây, 30/30 đồng bộ thủ công. Đang kiểm tra các picker, native và chuẩn bị báo cáo cuối. Không thao tác dữ liệu thật ngoài đọc.

### 2027-01-02 · Sự kiện mất trang trên runner Linux

- CI 53284761092 của 6213ae1 vẫn không phát sự kiện crash sau 15 giây, loại trừ giả thuyết chỉ thiếu thời gian chờ ngắn. e2e/live-sync.spec.ts dùng Page.crash trên Windows, Target.closeTarget trên hệ điều hành khác. Kiểm tra chung mất trang, từ chối reset, target mới, khôi phục đủ ba nguồn và context mới. Đã thử riêng Target.closeTarget thành công trên Chrome Windows biệt lập. Không làm sập Agent thật.
- Chạy lại trên Windows đạt typecheck, lint, 84 Vitest, build, 11 E2E trong 49,5 giây, audit 0. Cần kiểm tra CI mới. Đã thử emoji, sticker, mở rồi hủy chọn tệp, menu, Note, dropdown, resize và scripts/native/probe.mjs. Tiếp tục cập nhật báo cáo và nạp bản đã kiểm tra.

### 2027-01-02 · Đổi danh sách khi hai trang đều có hội thoại mở

- cfbf98e đã qua Actions 53285183639. Bấm trực tiếp General trên cửa sổ Primary khi cả hai trang đều có thread xác minh lại được General, nhưng Primary trên trang nền dư thừa còn IG_FOLDER_MISMATCH vì điều kiện cũ chặn mọi trang có thread.
- Đã chỉnh server/agent.ts, server/folderSync.ts, e2e/live-sync.spec.ts và LIVE_INBOX_SYNC. Trước khi đổi thẻ, kiểm tra đúng URL quan sát được, cả ba bản nháp, nội dung đang nhập, tệp đính kèm, menu và thao tác mới. Fixture hai thread trùng tên giữ nguyên cả hai URL, chỉ đổi danh sách. Không cấp quyền hiển thị đơn nếu mất bằng chứng khách.
- Typecheck, lint, 84 Vitest, build, 11 E2E (48,2 giây), audit 0. Tiếp theo nạp bản sạch, xác minh lại hai thread đã đọc nếu an toàn, hoàn tất tài liệu với kết quả hiệu năng và kiểm tra Actions.

### 2027-01-02 · Nghiệm thu cuối và bàn giao

- Windows đã chạy frontend và backend 9ea4033, [CI mã nguồn thành công](https://github.com/tbao4151/quan_ly_IG_local/actions/runs/53285553131). Đã xác nhận /snapshot và data-build, 3/3 nguồn đúng tài khoản, cùng cửa sổ nhưng ba target khác nhau, Sheets connected, phiên đăng nhập còn nguyên. Đổi trực tiếp khi cả hai thread đang mở vẫn đủ ba nguồn. Chế độ Tất cả không bị thoát. Chọn một khách đã đọc ở General từ Tất cả kích hoạt đúng trang, đúng ID và panel. Ảnh chỉ lưu trong diagnostics cục bộ.
- Tài liệu thay đổi ở checkpoint này gồm TEST_REPORT, PERFORMANCE_REPORT, CACHE_MANAGEMENT, NATIVE_CHROME_HOTFIX và IMPLEMENTATION_PROGRESS. Đã chạy lại typecheck, lint, 84 Vitest, build, 11 E2E (47,5 giây), audit 0. Xác định SHA tài liệu bằng git log -1. CI theo SHA mới cần kiểm tra sau push. Không merge main.
- 33 dòng, 18 trực tiếp khi kiểm tra cuối. 30/30 lượt đồng bộ thành công. Đã phân tách số đo DOM đến UI, không có mẫu tin đến thật xác định được và Requests trống. Hiệu năng chưa chứng minh giảm CPU. Xem báo cáo về một lần lỗi nhận diện dòng, giới hạn xác minh khách ngoài danh sách và DPI. Không thay đổi Google Sheets, dữ liệu hội thoại Instagram, hồ sơ, clipping, không reset cache thật. Lần tiếp theo cần đo với tin đến tự nhiên hoặc chủ shop tự gửi từ tài khoản khác, ghi giờ gửi và giữ thread đích chưa mở. Chưa nghiệm thu IME thật, 100/150%, đa màn hình và popup Restore ở hồ sơ thật.

## Tiếp tục sau khi cấp quyền

1. Kiểm tra trạng thái Cài đặt. Nếu login_required, chủ shop đăng nhập trực tiếp, lưu username và bấm Kết nối lại. Không yêu cầu cookie, token hoặc ảnh dữ liệu khách.
2. Chỉ xác nhận trạng thái từng nguồn sau đăng nhập. Nếu thiếu selector, tạo DOM fixture đã loại dữ liệu riêng rồi bổ sung nhận diện có kiểm tra.
3. Chờ ủy quyền riêng trước khi thử bất kỳ hành động làm đổi trạng thái hội thoại, gửi tin hoặc ghi Sheets. Ưu tiên tài khoản và bảng thử. Không đánh dấu sẵn sàng vận hành trước các bước này.

Dữ liệu riêng chuyển sang %LOCALAPPDATA%\FlowerCRM\config\initial.json. Không lưu private key, cookie hay dữ liệu khách trong repository. Đối với máy mới, cấu hình Google qua scripts/import-google.ps1, không gửi khóa qua chat. Giữ nguyên 4 màn hình và 12 cột. Tiếp tục kiểm tra bằng npm run typecheck, npm run lint, npm run test, npm run build và npm run test:e2e. Chỉ ghi lại kết quả đã đo.
