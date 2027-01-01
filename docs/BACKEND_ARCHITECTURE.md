# Kiến trúc thực thi

run.bat chọn bản build Vite cho UI và bundle Node ESM tại dist-ssr/main.js. Node 24 chạy một tiến trình Fastify trên 127.0.0.1 cổng 5173. Chỉ dist được phục vụ. UI dùng React, Zustand và các service trong src/services. Khi phát triển bằng Vite, registry dùng mock và có nhãn mô phỏng. Build production luôn dùng transport thật và báo lỗi nếu thiếu backend.

## Dữ liệu và sự kiện

- server/http.ts phục vụ tệp tĩnh theo danh sách cho phép, kiểm tra request, phát SSE và nhịp giữ kết nối 12 giây. Các thao tác đọc nghiệp vụ cũng dùng POST để yêu cầu Origin và header phiên. SSE dùng fetch có header, không đặt khóa trên URL.
- server/application.ts nối HTTP với cài đặt, Sheets, Agent và lịch nhắc. /snapshot trả trạng thái tổng. /orders, /inbox và /alerts chỉ lấy cache. /sync và /test-sheets đọc Google. /order nhận mã đơn, phiên bản nội dung, trường và giá trị. /command nhận ý định có UUID. /read và /clear chỉ tác động lịch sử thông báo. /settings và /links lưu metadata. /connect kiểm tra lại các tab.
- src/services/live.ts theo dõi sequence và thời điểm của event, bỏ bản lặp hoặc cũ, đồng bộ lại snapshot khi mất thứ tự hay kết nối. src/app/workspace.ts cập nhật store, tái sử dụng các hội thoại không đổi. Không dựng lịch sử từ preview.
- server/storage.ts dùng node:sqlite, user_version 1, busy_timeout 2,5 giây, WAL. kv lưu cài đặt, liên kết và dấu mốc đã xem. alerts lưu lịch sử rút gọn và khóa chống lặp. commands ghi ID, khóa yêu cầu, loại, đích băm, thời điểm, timeout, trạng thái và mã kết quả. Khi khởi động, lệnh dở dang chuyển sang unknown, không phát lại.
- server/google.ts dùng google-auth-library và Sheets REST v4. server/sheets.ts đọc A2:W theo trường cần thiết. Cache trong RAM, nhịp 45 giây, tránh đọc chồng nhau, chặn sửa sau lỗi hoặc khi dữ liệu quá 90 giây. Khi mất mạng, bảng hiện bản đọc gần nhất của phiên. Khởi động lại sẽ cần đọc mới.
- server/agent.ts dùng một persistent context với ba tab nghiệp vụ. server/instagram.ts chỉ nhận diện giao diện hiển thị. MutationObserver đánh dấu thay đổi danh sách khi xác định được vùng quan sát. Agent gộp sự kiện 180 ms, mỗi giây chỉ kiểm tra các nguồn có thay đổi và đối chiếu lại cả ba nguồn mỗi 24 giây. Dừng khi cần xác minh. server/actions.ts xác thực trước, sau và ngay khi thao tác. Lệnh có thời hạn 25 giây được kiểm tra giữa các bước. Không nhả hàng đợi khi Playwright chưa kết thúc.
- server/reminders.ts xét điều kiện mỗi 15 giây bằng quy tắc domain. Giờ nghiệp vụ Việt Nam UTC+07. TTS chạy trên Chrome UI, hàng đợi tối đa 8 mục, bỏ mục quá 45 giây. Khi đóng giao diện, backend vẫn lưu nhắc việc nhưng không đọc giọng.
- server/main.ts khóa instance bằng named pipe Windows. Chỉ sau khi listen thành công mới mở Agent. scripts/launcher.mjs kiểm tra phản hồi health và thông tin phiên trên máy, không gọi lệnh hệ điều hành từ nội dung khách hàng.

## Nhánh Chrome Windows

`scripts/launcher.mjs` thiết lập FLOWER_NATIVE khi khởi động backend. Trong chế độ native, `NativeChromePanel` gửi hình học và tín hiệu ẩn qua /native. `server/native.ts` khởi tạo helper qua pipe riêng. `scripts/native/Dock.cs` quản lý cửa sổ độc lập, không đổi parent. Xem [trình tự, bằng chứng và phục hồi](NATIVE_CHROME_INTEGRATION.md).

`/native/tab` xác minh nguồn và bản nháp trước khi chuyển tab. `/native/open` xác minh phiên bản, dùng hàng đợi SQLite và kiểm tra lại DOM trước khi nhấp. Chỉ xác nhận sau khi quan sát đích. Không gửi tin từ endpoint này. Lệnh cũ /command bị chặn ở chế độ native. Snapshot của Agent chỉ gồm danh sách, lựa chọn và metadata, không chuyển lịch sử chat. Frontend tiếp tục sử dụng luồng sự kiện SSE và cùng store.

## Quyết định khác bản bàn giao

Thay đường dẫn mặc định bằng cấu hình local. Không dùng SheetOrderService theo chỉ số dòng trong production vì không đủ điều kiện kiểm tra phiên bản. Các phương thức đọc/ghi theo range của interface cũ bị chặn trong client production. Dùng formattedValue trong GridData thay vì một lệnh values.get riêng để lấy cùng lúc công thức, validation và kiểu số. Không dự phòng bằng dropdown giả. Không tạo CSDL đơn hoặc khách. Không dùng Google Drive API, quyền truy cập toàn Drive, Google OAuth người dùng hay API Instagram.
