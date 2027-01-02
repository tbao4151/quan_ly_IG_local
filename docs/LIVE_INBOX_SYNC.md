# Danh sách Instagram trực tiếp

## Chẩn đoán trên Windows

Tại b7ddc2d, khi mở lại Agent riêng, Primary có 9 dòng DOM và 17 dòng ngoài DOM. Instagram đặt một dòng ghim 11w đầu tiên rồi đến 1m, 37m chưa đọc, 2h, 2h. UI Automation thấy CRM bắt đầu bằng 21h và các dòng 1d. Cả 26 dòng có abbr nhưng không có time[datetime]. InboxIndex xóa rồi thêm các phần tử mới vào cuối Map. Sắp xếp ổn định theo chuỗi thời gian trống ở InboxScreen giữ nguyên thứ tự sai này. Dữ liệu mới đã có trong snapshot.

## Luồng xử lý

1. Chrome Agent chỉ đọc web hiển thị của từng nguồn, xác minh shop, tab, trạng thái tải và selector. Không mở thread khi đồng bộ. MutationObserver theo dõi danh sách, gồm cả thuộc tính thời gian, vị trí, ảnh và trạng thái. Theo dõi thay thế navigation root khi SPA dựng lại cây. Không dùng bộ hẹn giờ debounce của Chrome nền. Backend gộp yêu cầu sau 70 ms và có quét dự phòng sau 24 nhịp một giây khi có thể đọc.
2. Sắp theo vị trí dọc trong danh sách, giữ thứ tự DOM khi bằng nhau. Dữ liệu ghim do Instagram sắp. Giữ nguyên nhãn tương đối khi thiếu giờ tuyệt đối, không suy ra timestamp từ lúc ghi cache. Chỉ lấy số chưa đọc nếu có nhãn đếm rõ ràng. Không tải lại URL ảnh riêng của Instagram.
3. Index theo tài khoản ưu tiên ID thread. Nút ảo không có href dùng khóa riêng của dòng DOM, tín hiệu gộp bản xem trước không cấp quyền thao tác. Mỗi nguồn có các dòng đang quan sát trước, bản lưu ngoài DOM ở cuối. Tab Tất cả ghép các nguồn rồi tách riêng phần cache vì Instagram không cung cấp thứ tự chung. Bộ lọc ưu tiên và tìm kiếm giữ thứ tự tương đối.
4. Agent phát SSE hiện có, frontend đọc /inbox. Mỗi snapshot có epoch của backend và revision tăng dần. Loại phản hồi cũ kể cả khi không đổi lựa chọn. Tách phiên bản lựa chọn khỏi phiên bản dữ liệu. Zustand cập nhật danh sách, không dựng lại Chrome hay tự chọn khách đầu. Tắt scroll anchoring riêng ở danh sách CRM để đổi vị trí dòng không cuộn về đầu.
5. Kiểm thử trong e2e/live-sync.spec.ts thay đổi thứ tự A B C D, preview, unread, timestamp và vị trí CSS trong khi B đang mở có bản nháp. Đo từ lúc cập nhật DOM đến lúc trang CRM có preview và unread mới. Kiểm tra ba nguồn, thay thế root, khách trùng tên và đổi tên.

## Đồng bộ thủ công

Nút Đồng bộ Instagram gọi `POST /inbox/sync` với body rỗng. Tác vụ chờ đợt đọc trước, đọc lại cả ba trang và xác minh từng nguồn. Không đổi tab, quét cuộn hay mở khách. Hàng đợi không nhận tác vụ đồng bộ chồng lấn. UI báo giờ đồng bộ thành công gần nhất của đủ ba nguồn, số nguồn kết nối, tên nguồn lỗi và giữ dòng cũ khi lỗi. Xem [cache](CACHE_MANAGEMENT.md).

## Khi hai tab Chrome cùng hiển thị một nguồn

Nếu đổi thẻ trực tiếp trong trang Instagram, tab chuyên trách Chính có thể đang hiển thị Chung hoặc ngược lại. Agent báo IG_FOLDER_MISMATCH, giữ phần đã lưu và không cấp nhãn trực tiếp cho dữ liệu sai nguồn. Khi người dùng bấm thẻ Chính hoặc Chung tại CRM, kiểm tra tài khoản và bản nháp trên cả ba trang trước khi chọn lại đúng thẻ danh sách có nhãn duy nhất. Đợi dữ liệu thay đổi, xác minh lại trang và nguồn trước khi chấp nhận. Không click dòng khách, không chuyển khách giữa hộp thư, không tự đổi thẻ trong lúc đồng bộ. Nếu đang có bản nháp, giữ nguyên và báo người dùng.

## Phạm vi

Tab nền có thể bị Chrome giới hạn. Thời gian nhận tin trước khi web Instagram cập nhật DOM nằm ngoài phép đo. Dòng bị tháo khỏi DOM phải được tải lại mới có bằng chứng mới. Trong khi mất kết nối, chỉ xem dữ liệu cũ. Không có cam kết thời gian thực cho lịch sử ngoài DOM.
