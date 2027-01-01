# Hiệu năng đo trên Windows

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
