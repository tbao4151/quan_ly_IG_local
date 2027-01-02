# Danh sách Instagram trực tiếp

## Chẩn đoán trên Windows

Tại b7ddc2d, khi mở lại Agent riêng, Primary có 9 dòng DOM và 17 dòng ngoài DOM. Instagram đặt một dòng ghim 11w đầu tiên rồi đến 1m, 37m chưa đọc, 2h, 2h. UI Automation thấy CRM bắt đầu bằng 21h và các dòng 1d. Cả 26 dòng có abbr nhưng không có time[datetime]. InboxIndex xóa rồi thêm các phần tử mới vào cuối Map. Sắp xếp ổn định theo chuỗi thời gian trống ở InboxScreen giữ nguyên thứ tự sai này. Dữ liệu mới đã có trong snapshot.

## Luồng xử lý

1. Chrome Agent chỉ đọc web hiển thị của từng nguồn, xác minh shop, tab, trạng thái tải và selector. Không mở thread khi đồng bộ. MutationObserver theo dõi danh sách, gồm cả thuộc tính thời gian, vị trí, ảnh và trạng thái. Theo dõi thay thế navigation root khi SPA dựng lại cây. Không dùng bộ hẹn giờ debounce của Chrome nền. Backend gộp yêu cầu sau 70 ms và có quét dự phòng sau 24 nhịp một giây khi có thể đọc.
2. Sắp theo vị trí dọc trong danh sách, giữ thứ tự DOM khi bằng nhau. Dữ liệu ghim do Instagram sắp. Giữ nguyên nhãn tương đối khi thiếu giờ tuyệt đối, không suy ra timestamp từ lúc ghi cache. Chỉ lấy số chưa đọc nếu có nhãn đếm rõ ràng. Không tải lại URL ảnh riêng của Instagram.
3. Index theo tài khoản ưu tiên ID thread. Nút ảo không có href dùng khóa riêng của dòng DOM, tín hiệu gộp bản xem trước không cấp quyền thao tác. Mỗi nguồn có các dòng đang quan sát trước, bản lưu ngoài DOM ở cuối. Ở Tất cả, nếu mọi dòng đang quan sát có thời gian tuyệt đối, so sánh thời gian của ba dòng đứng đầu, lấy dòng mới nhất rồi lặp lại. Giữ thứ tự ghim trong từng nguồn. Khi thiếu thời gian, ghép ổn định Chính, Chung, Chờ. Luôn đặt cache sau tất cả các dòng trực tiếp. Bộ lọc ưu tiên và tìm kiếm giữ thứ tự tương đối.
4. Agent phát SSE hiện có, frontend đọc /inbox. Mỗi snapshot có epoch của backend và revision tăng dần. Loại phản hồi cũ kể cả khi không đổi lựa chọn. Tách phiên bản lựa chọn khỏi phiên bản dữ liệu. Zustand cập nhật danh sách, không dựng lại Chrome hay tự chọn khách đầu. Tắt scroll anchoring riêng ở danh sách CRM để đổi vị trí dòng không cuộn về đầu.
5. Kiểm thử trong e2e/live-sync.spec.ts thay đổi thứ tự A B C D, preview, unread, timestamp và vị trí CSS trong khi B đang mở có bản nháp. Đo từ lúc cập nhật DOM đến lúc trang CRM có preview và unread mới. Kiểm tra ba nguồn, thay thế root, khách trùng tên và đổi tên.

## Đồng bộ thủ công

Nút Đồng bộ Instagram gọi `POST /inbox/sync` với body rỗng. Tác vụ chờ đợt đọc trước, đọc lại cả ba trang và xác minh từng nguồn. Không thay đổi trang đang hiển thị, quét cuộn hay mở khách. Nếu phát hiện trùng nguồn, áp dụng quy tắc phục hồi trang nền bên dưới. Hàng đợi không nhận tác vụ đồng bộ chồng lấn. UI báo giờ đồng bộ thành công gần nhất của đủ ba nguồn, số nguồn kết nối, tên nguồn lỗi và giữ dòng cũ khi lỗi. Xem [cache](CACHE_MANAGEMENT.md).

## Khi hai tab Chrome cùng hiển thị một nguồn

Trước đây page được gắn cố định với nguồn lúc khởi động. Bấm General ngay trên trang Primary đổi DOM nhưng callback vẫn báo Primary. CRM đổi bộ lọc trước khi xác minh, lệnh tiếp theo có thể bị từ chối vì lệnh trước còn chạy.

- CRM gửi một mã client và số thứ tự tăng chung cho chọn nguồn và mở khách. Agent xếp tuần tự và kiểm tra lại ý định trước thao tác Chrome và trước khi chấp nhận kết quả. Chỉ đổi bộ lọc sau khi đọc đúng tài khoản, nguồn, danh sách và visibility của trang đích. Bấm Tất cả chỉ đổi chế độ lọc ở CRM.
- Khi thay đổi trên trang thật, đọc lại DOM sau khi ổn định. Nếu trang hiển thị đang trùng nguồn với trang nền trong cùng cửa sổ, đổi ánh xạ hai page. Mọi callback tìm lại nguồn theo page tại thời điểm xử lý. Chặn ghi sai nguồn vào index. Chỉ phục hồi danh sách nền dư thừa khi an toàn, tối đa một lần mỗi đợt sai lệch. Requests có đường dẫn riêng nên có thể phải điều hướng trang nền. Không reload trang đang dùng. Nếu có hội thoại mở trên trang nền, kiểm tra lại đúng URL thread, không có nội dung soạn dở, menu, hộp thoại hoặc thao tác mới ngay trước khi đổi danh sách. Bản nháp hoặc thông tin mơ hồ sẽ chặn phục hồi. Khi đổi danh sách mà thread đang mở không còn dòng tương ứng, chờ xác minh trước khi hiển thị thông tin đơn.
- Chọn nguồn từ SSE chỉ cập nhật store, không gọi lại lệnh Chrome. Giữ nguyên chế độ Tất cả. Nếu hai trang vẫn sai nguồn, kiểm tra bản nháp, hoàn tất thao tác đang dở rồi chọn lại thẻ CRM. Không tự thử lại hành động nghiệp vụ.
- Snapshot nội bộ có verifiedFolder, visibleInstagramPage, sourcePageIdentity với số page, windowId, bí danh băm của target và thời điểm kiểm tra từng trang. Đây là lần quan sát gần nhất. listChanges và listApplied đo từ đợt DOM đến lúc áp dụng thay đổi ở Agent. Phiên bản build được ghi tại /snapshot và thuộc tính data-build của html, hậu tố dirty chỉ bản dựng khi mã đang thay đổi.

### Kiểm tra trạng thái hiển thị

Chrome chạy qua Playwright có thể trả document.hidden bằng false trên cả ba trang. Không suy ra trang đang được người dùng xem từ cờ này hoặc từ thứ tự quét. Dùng tín hiệu kích hoạt từ tương tác thật, page đã đưa lên trước, trạng thái DOM và ánh xạ theo target. Snapshot tách documentVisible với visible. Khi chưa đủ bằng chứng lúc khởi động có thể chưa có verifiedFolder. Một lần quét nền không được phép thay nguồn đang xem. Đối chiếu UI Automation trong cửa sổ docked khi nghiệm thu.

Khi renderer bị crash, Agent đánh dấu mất nguồn. Chỉ Kết nối lại mới cho phép thay trang danh sách đã crash trong context của Agent nếu đã quan sát không có bản nháp. Không áp dụng cho URL thread, Chrome cá nhân hoặc cửa sổ chưa xác minh. Khi mất cả context, loại mọi ánh xạ và xác minh mới trước khi dùng lại. Cột rowIssues chỉ đếm dạng cấu trúc không nhận diện được, không chứa chuỗi nội dung DOM.

## Phạm vi

Tab nền có thể bị Chrome giới hạn. Thời gian nhận tin trước khi web Instagram cập nhật DOM nằm ngoài phép đo. Dòng bị tháo khỏi DOM phải được tải lại mới có bằng chứng mới. Trong khi mất kết nối, chỉ xem dữ liệu cũ. Không có cam kết thời gian thực cho lịch sử ngoài DOM.
