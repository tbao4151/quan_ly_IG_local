# Hiệu năng đo trên Windows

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
