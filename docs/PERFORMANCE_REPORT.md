# Hiệu năng đo trên Windows

## Live Inbox ngày 02/01/2027

### Độ trễ

Đo một lượt 5 phút với Agent thật và UI production Chrome headless riêng cùng backend. Trang đo không gửi lệnh bố trí HWND. Mốc đầu là lần MutationObserver đầu tiên của đợt thay đổi ở vùng danh sách. Mốc cuối là khung hình CRM đầu tiên kiểm tra được thứ tự, tên, preview, giờ tương đối và cờ unread của cả nguồn theo phản hồi. Chỉ lấy mẫu khi danh sách thật thay đổi. Không đưa nội dung vào log. Không đo thời gian mạng từ lúc khách gửi đến lúc Instagram cập nhật web.

| Nguồn | Instagram thật, ms | E2E localhost, ms |
|---|---|---:|
| Primary | 90, 88, 98, 91, 93 | 102 |
| General nền | 97, 88 | 91 |
| Requests | Danh sách trống, không có mẫu | 92 |

Bảy mẫu thật nằm trong 88–98 ms. Có thể chỉ là thay đổi nhãn giờ. Không xác định đây là tin nhắn mới. Không suy ra phân vị, cam kết dưới 2 giây hay độ trễ ngoài DOM. Phép thử E2E tạo tình huống D nhận tin nhắn, đổi preview, unread, timestamp và thứ tự ở cả ba tab. Bộ kiểm thử nút ảo native-inbox cũ trên localhost đo preview trước tại b7ddc2d 367,5 ms, sau 249,1 ms. Mốc đó tính bằng Playwright chờ assertion và khác phương pháp ở bảng. Không có mẫu trước sửa cho sự kiện tin đến thật.

### CPU và bộ nhớ

Windows 120 DPI, Profile 1 và Chrome Agent riêng, cùng ba nguồn. Mỗi lượt 31 mẫu cách khoảng 10 giây. CPU tính từ chênh lệch tổng giây CPU chia thời gian thực, quy theo một lõi. RAM là trung bình working set theo MiB, cộng các tiến trình con của riêng Agent, có thể đếm lặp trang dùng chung. Số liệu không bao gồm Chrome cá nhân. Cột hiện là số mẫu Agent có cờ visible. Cột focus là số mẫu foreground nằm trong cặp CRM và Agent.

| Điều kiện | Giây | Hiện / focus | Agent % / MiB | Renderer % | GPU % | Backend % / MiB | Helper % / MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| Trước, b7ddc2d ghép, có lúc ẩn | 305,30 | 13 / 13 | 9,617 / 1341,01 | 5,824 | 2,892 | 0,824 / 142,06 | 0,159 / 91,33 |
| Trước, Agent tách riêng | 305,63 | 31 / 19 | 11,620 / 1147,60 | 8,154 | 2,786 | 0,721 / 137,02 | Không chạy |
| ad227f9 ghép | 305,32 | 30 / 30 | 11,366 / 1347,53 | 7,032 | 3,720 | 0,931 / 135,75 | 0,077 / 90,05 |
| ac710eb ghép và đồng bộ 10 giây/lần | 305,94 | 31 / 31 | 10,505 / 1327,76 | 6,256 | 3,687 | 0,909 / 144,78 | 0,077 / 91,97 |
| 811ef52 ghép, idle | 305,91 | 31 / 31 | 11,324 / 1353,83 | 6,717 | 4,015 | 0,919 / 135,90 | 0,107 / 91,66 |

Lượt idle giữ nguyên cặp cửa sổ, đồng bộ tự động và một trang CRM đo độ trễ. Trong một phần thời gian máy cũng chạy kiểm thử độc lập. Agent tách riêng dùng cùng backend và profile, không loại Playwright khỏi quá trình. Chrome có lúc thu nhỏ, các lượt khác nhau về foreground, số dòng DOM và tải hệ thống. Không dùng chênh lệch này để khẳng định CPU giảm hay tách chính xác toàn bộ chi phí của Playwright. Riêng hai tiến trình backend và helper cộng khoảng 1,026% một lõi khi idle, gồm cả Sheets. Renderer và GPU chiếm phần lớn CPU Agent. Không đổi clipping hoặc giảm tần suất đọc.

MutationObserver gộp callback cho đến lần inspect tiếp theo, backend gom các nguồn bẩn sau 70 ms, kiểm tra dự phòng sau 24 nhịp rảnh. Dừng xử lý index sớm khi mã băm dữ liệu quét không đổi. Khi đổi nguồn hoặc mất kết nối, vô hiệu hóa kết quả lần trước để tránh bỏ qua lần đọc khôi phục. Không gọi API Instagram.

30/30 lượt POST /inbox/sync thành công, trung bình 21,57 ms, khoảng 17–37 ms đến phản hồi cục bộ. Trong cùng lượt 305,94 giây, 15 bản ghi giữ nguyên 4.373 byte, tăng 0 byte. Bản gốc từng lưu [] 2 byte. Sau khi quan sát thêm, 22 dòng chiếm 6.407 byte, tương ứng 16 Chính và 6 Chung. Sau khi sử dụng hội thoại, vẫn có 22 dòng với 6.690 byte. Đây là byte thực của giá trị JSON SQLite, không tính cả DB hoặc RAM.

## Nâng cấp Native Chrome ngày 01/01/2027

- E2E localhost trên Chrome, đo từ lúc bấm đến khi trạng thái chưa đọc đổi và backend xác nhận chọn đúng khách. Một mẫu trước nâng cấp 125,6 ms, sau Phase 3 là 76,4 ms. Tương ứng, từ lúc sửa preview trên DOM thử đến lúc CRM hiển thị là 849 và 344,3 ms. Chưa đo trên hội thoại Instagram thật.
- Đọc Sheets thật qua /sync với 127 đơn, trước 1.112 ms và sau 922 ms. Thử bấm nút đồng bộ trên UI production Chrome headless cùng backend, mất 1.080 ms đến khi báo đã đọc. Lượt cuối với 33 hội thoại là 1.450 ms. Giới hạn vào giao diện CRM, không điều khiển cửa sổ Agent trong phép đo này.
- Lấy mẫu 15 giây sau điều chỉnh focus, khi Agent đăng nhập nhưng cửa sổ bị ẩn. Backend 134,54 → 134,58 MiB và 0,412% một lõi. Helper 91,56 → 91,58 MiB và 0,103%. Agent 14 tiến trình 1.321,48 → 1.320,33 MiB và 4,635%. Không quy toàn bộ bộ nhớ Chrome cá nhân cho Flower CRM. Máy đồng thời chạy kiểm tra dự án.

## Số liệu trước nâng cấp

Ngày 01/01/2027, Node 24.15.0 và Google Chrome trên laptop thực thi. Số liệu từng lượt, không phải cam kết tốc độ. Các phép đo không bao gồm hội thoại Instagram đã đăng nhập.

| Phép đo | Kết quả | Điều kiện |
|---|---|---|
| Cài mới dependency và --check | 17,30 giây | Thư mục tạm sạch từ git archive 1ff68c6, npm ci --ignore-scripts, cache npm của máy |
| Cài, kiểm tra và build | 26,79 giây tổng cộng | Cùng thư mục, chưa khởi chạy cửa sổ trong bản sao |
| run.bat có build | 10,77 giây | Có sẵn node_modules. Đến khi launcher trả về, chưa cộng thời gian đăng nhập |
| run.bat có sẵn build | 2,64 giây | Backend chưa chạy |
| Backend khi chờ đăng nhập | 104,1 MiB working set, 0,0625 giây CPU trong 20,023 giây | Khoảng 0,31% của một lõi, trước khi cấp quyền Google |
| Chrome Agent và App Mode | 688,41 và 457,21 MiB | Tổng working set theo profile, có thể đếm chung trang bộ nhớ. Agent dừng tại login_required. Một tiến trình gốc mỗi profile |
| Đọc thật một tab | 1,69 giây | Một lượt adapter mới gồm DPAPI, xác thực, đọc grid và ánh xạ, không ghi |
| Preview đổi đến khi UI thấy thay đổi | 3.933 ms | E2E localhost, bao gồm quan sát, SSE và thời gian Playwright đợi assertion. CPU tiến trình test cùng backend 79 ms, không đo CPU render Chrome riêng |
| Checkbox đến khi UI xác nhận | 98,8 ms | Grid giả cục bộ. Lần tải đầu một read, mỗi thay đổi một read trước, một write và một read xác minh. Hai thay đổi tổng 5 read, 2 write |
| Log và DB | 1.655 byte log, 45.056 byte DB khi dừng trong lần kiểm tra launcher | Hai mẫu ở thời điểm khác nhau, không bao gồm profile |

## Baseline tích hợp Windows tại 125%

Đo bằng `scripts/native/measure.ps1 -Seconds 15` trên hai lượt chạy Chrome thật, ba thẻ, Node 24.15.0. Working set MiB đầu và cuối, CPU theo phần trăm một lõi. Có tiến trình và trang bộ nhớ chia sẻ nên các tổng chỉ có tính tham khảo.

| Nhóm | Cửa sổ riêng | Ghép | CPU riêng / ghép |
| --- | --- | --- | --- |
| Backend, 1 tiến trình | 132,12 → 134,51 | 176,64 → 121,13 | 2,877 / 1,237 |
| Agent, 14 tiến trình | 1593,91 → 1467,85 | 1592,79 → 1478,67 | 6,985 / 7,113 |
| Helper, 1 khi ghép | 0 | 88,73 → 88,49 | 0 / 0 trong độ phân giải đo |
| Chrome chung với CRM, 31 rồi 30 tiến trình | 3505,47 → 3476,12 | 3541,53 → 3440,59 | 2,26 / không so sánh do thay đổi PID |

Tổng cuối phiên kể cả Chrome cá nhân 5.078,48 và 5.128,88 MiB. Không tách được riêng phần CRM. Thời gian chạy launcher với build sẵn 2,59 và 2,71 giây. 40 lần di chuyển trong 3,90 giây dùng 0,078 giây CPU cộng dồn của backend, helper và tiến trình gốc Agent. Không đo CPU khi gửi tin thật. Đo ngắn không kết luận xu hướng RAM dài hạn. Lượt localhost trước nâng cấp cho 125,58 ms mở một dòng và 849,46 ms cập nhật preview qua backend. Không coi đây là độ trễ Instagram thật.

## Chạy liên tục

Đã chạy server/soak.ts trong 1.808.021 ms. Dùng Fastify loopback, SQLite tạm, một kết nối SSE, ba trang HTML tĩnh trong một context Chrome, mỗi 5 giây một lệnh đọc và một yêu cầu trùng cùng khóa. Thử chèn cùng thông báo ở mọi lượt. 31 mẫu gồm mốc đầu và 30 mốc phút.

- 360 lệnh duy nhất, 360 lần gửi lại cùng khóa không tăng số bản ghi. Một thông báo sau lần đầu. Tất cả mẫu giữ một context, ba trang, một luồng.
- Heap Node dao động 48.471.616 đến 50.413.016 byte. Tổng CPU Node 1.687 ms cho cả phép đo. RSS từ 137.523.200 xuống 38.649.856 byte, có thể do Windows điều chỉnh working set. DB cuối 143.360 byte, WAL 4.140.632 byte và ổn định sau khi chạm mức này.
- Đây là kiểm tra phần nền được khởi động trong giai đoạn đầu. Chưa đo ngâm tải đầy đủ Agent, React và Sheets thật. Chưa định lượng mọi listener hoặc timer. Không suy ra không có rò rỉ từ một lần chạy.

Tái hiện trong thư mục dự án sau khi cài dependencies.

```powershell
npx vite build --ssr server/soak.ts --outDir .tmp/soak
node .tmp/soak/soak.js
```

Hai E2E production gắn thời gian vào annotations của Playwright. Chạy với một worker và reporter JSON để so sánh. Không đưa ảnh, trace hoặc số liệu định danh của khách thật vào CI.
