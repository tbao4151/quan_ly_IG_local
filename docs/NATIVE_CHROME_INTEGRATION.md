# Ghép Chrome thật trên Windows

Nhánh `feature/native-chrome-integration` xuất phát từ `feature/backend-integration` tại `2b6dbf4`. Dùng Windows 11, Chrome stable, Windows PowerShell và Node theo README. Không cài extension, dịch vụ nền hoặc trình duyệt thay thế.

## Vận hành

1. Chạy `run.bat`. Cửa sổ Flower CRM mở theo cấu hình Chrome của máy. Agent giữ hồ sơ Instagram riêng và mở ba tab trong cùng một context.
2. Mở Hộp thư. Vùng giữa dành cho nội dung web của Chrome Agent. Thanh công cụ và thanh tab nằm ngoài vùng cắt. Dòng trạng thái phía dưới cho phép mở riêng và ghép lại. Chọn Chính, Chung hoặc Chờ để chuyển sang tab đã xác minh. Tất cả chỉ lọc danh sách. Bấm một khách có thể làm Instagram ghi nhận đã xem.
3. Nhập, gửi, đính kèm, cuộn lịch sử và dùng menu trực tiếp trên Instagram. CRM không cung cấp ô soạn thay thế. Kiểm tra lại người nhận trong Chrome trước khi gửi. Nếu chọn dòng thất bại, kiểm tra trạng thái thật trước khi thao tác tiếp. Không tự thử lại.
4. CRM đọc theo từng đợt khi khởi động. Tối đa 8 bước trên danh sách không có focus. Có thể cuộn thêm **danh sách trong Instagram**. Dòng “Đã lưu” là bản xem trước ngoài DOM, có thể đã cũ. Khi Instagram thay phần tử không có ID hãy chọn lại dòng vừa tải hoặc thao tác trực tiếp trên web. Instagram có thể tháo các dòng cũ khỏi DOM. Di chuột trên tên từng nguồn ở CRM để xem số dòng có tâm nằm trong vùng nhìn, số dòng đã đọc trong DOM và số khóa từng quan sát (tối đa 2.000 mỗi nguồn). Một dòng được dựng lại có thể sinh khóa mới. Các số này không phải tổng khách hoặc tổng lịch sử.
5. Khi có đúng một đơn đang xử lý có cọc, kiểm tra lại đơn trong hộp thoại xác nhận. CRM đọc lại Sheets, đối chiếu mã và phiên bản, rồi xác minh lại đúng hội thoại đang mở. Người dùng thực hiện chuyển Chung trong menu gốc. Chỉ coi là đã chuyển sau khi kiểm tra nguồn đích. Chỉ lưu liên kết thủ công khi xác minh được mã thread thật trên URL, tiêu đề và dòng. Khi đang xác minh, không thao tác theo khách cũ.
6. Chờ thao tác hoàn tất rồi chạy `run.bat --stop`. Lệnh này tháo ghép, đóng context Agent và dừng backend. Không dừng tiến trình Chrome cá nhân.

## Kết quả chọn kiến trúc

Chạy `node scripts/native/probe.mjs` trên Windows để thử với HTML cục bộ và hai hồ sơ dùng một lần dưới `.tmp`. Chương trình không kết nối tới Instagram. Cần giữ màn hình khả dụng trong khi kiểm thử. Dữ liệu thử nằm ngoài Git.

| Cách thử | Quan sát | Quyết định |
| --- | --- | --- |
| A. SetParent liên tiến trình | Tạo được cửa sổ con ở DPI 120. Khi gọi đưa Guest lên trước, cửa sổ có focus ở cấp Windows vẫn là host. Cửa sổ con đi theo vòng đời cha. Microsoft nêu rủi ro thay đổi DPI khi ghép tiến trình khác chế độ nhận biết DPI. | Giới hạn ở bản thử, không đổi parent hay style của Agent thật. |
| B. Ghép hai cửa sổ độc lập | Hit-test đúng Chrome, phím và cuộn hoạt động trên HTML. Có thể khôi phục vị trí. Cần kiểm tra thứ tự hiển thị và kích thước tối thiểu của Chrome. | Chọn cho nhánh thử nghiệm. Cả hai cửa sổ vẫn có HWND và có thể có mục taskbar riêng. |
| C. Desktop host | Không cần thiết sau phép thử B. | Chưa xây dựng. |

Tham khảo [SetParent của Microsoft](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setparent), [SetWindowPos](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setwindowpos) và [SetWinEventHook](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setwineventhook).

## Luồng điều khiển

- Launcher vừa mở vừa đánh dấu cửa sổ App Mode. Backend chế độ ghép khởi động `scripts/native/dock.ps1` cùng Agent. Helper đợi nhận diện được cả hai cửa sổ. Script kiểm tra tiến trình cha, đường dẫn Chrome và cờ khởi động, từ chối nếu tìm thấy nhiều cửa sổ phù hợp. `Windows.cs` và `Dock.cs` được biên dịch trong tiến trình PowerShell cục bộ.
- `NativeChromePanel` đo bằng ResizeObserver và devicePixelRatio. Tọa độ tính từ cạnh trái và đáy vùng client của App Mode để không dự đoán chiều cao thanh tiêu đề. Helper dùng DPI theo màn hình, theo dõi foreground và thay đổi vị trí bằng thông báo ngoài tiến trình. Bộ kiểm tra dự phòng 300 ms, heartbeat 1,8 giây. Không chỉnh cửa sổ khi không cần. Không dùng always-on-top, chụp màn hình hay hook bàn phím.
- [SetWindowRgn](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setwindowrgn) giới hạn vùng cửa sổ theo kích thước thực của Chrome_RenderWidgetHostHWND. Không sửa CSS Instagram. Nếu không tìm được viewport thì ẩn và cho phép mở riêng. Khi rời Direct hoặc cần xác minh, Agent trả lại giao diện trình duyệt đầy đủ.
- Fastify xác thực phiên, Origin, Host và schema. `/native` chỉ nhận hình học giới hạn, ẩn hoặc tháo ghép. `/native/tab` chỉ nhận một trong ba nguồn. `/native/open` nhận khóa yêu cầu và dấu vết phiên bản. Không nhận script, selector, URL, HWND hoặc PID từ frontend.
- Agent đối chiếu tài khoản, nguồn và phần tử đang tồn tại, so khớp thông tin xem trước. Kiểm tra lại ngay lúc nhấp. Nếu tên trùng, dòng đổi, có bản nháp hoặc thiếu dấu hiệu nhận diện thì yêu cầu thao tác trực tiếp. Không suy đoán ID từ tên. Đồng bộ ngược chỉ khi xác định được hội thoại từ URL, tiêu đề và dòng liên quan. Không có bằng chứng thì bỏ chọn.
- Sau khi tải trang, khôi phục tín hiệu focus của Chrome bằng cách tắt mô phỏng focus mặc định của Playwright. Theo dõi nguồn được kích hoạt để loại chọn nhầm từ tab nền. Trong lượt bấm nhanh, chỉ yêu cầu cuối đang chờ được vào hàng đợi thực thi. Một lượt nhấp đã xảy ra vẫn có thể đánh dấu đã xem trên Instagram.
- Bộ nhớ tạm giữ tối đa 500 dòng trong 24 giờ. Với ID số, lưu tên, nguồn, trạng thái chưa đọc, thời gian và vị trí cuộn trong SQLite cục bộ. Không lưu nội dung preview trong cache SQLite. Các nút không có ID chỉ được giữ trong RAM. Tên và dấu hiệu ảnh chỉ dùng để gộp bản xem trước. Khi cả hai thay đổi, có thể còn bản cũ. Không sử dụng khóa tạm để ghi liên kết.
- Chỉ quét nguồn bị thay đổi sau khi gộp sự kiện. Kiểm tra lại toàn bộ ba nguồn mỗi 24 giây. Bản native không gửi lịch sử chat qua snapshot. Không lấy tin từ API Instagram. Chuỗi hiển thị tiền lấy từ M, P, Q và R của từng dòng Sheets.

## Khôi phục

- Khi panel hẹp, tăng chiều rộng cửa sổ hoặc thu gọn panel đơn. Ở DPI 125%, yêu cầu 560 px đã bị Chrome nới thành 643 px. Helper ẩn Agent khi không đủ chỗ. Nếu cần, chọn mở riêng hoặc chạy `run.bat --stop` rồi `run.bat --separate`. Để ghép lại, dừng và chạy `run.bat` bình thường.
- Đóng CRM riêng sẽ giải phóng cửa sổ Agent và vẫn để backend hoạt động. Khi Agent bị đóng, dùng Kết nối lại. Khi bị yêu cầu xác minh, tự hoàn thành trong Chrome trước khi kết nối lại. Kiểm tra bản nháp trước khi đóng hoặc tải lại.
- Nếu mất kết nối helper, kiểm tra `run.bat --check`, cửa sổ thuộc đúng tài khoản Windows và quyền chạy script cục bộ. Không bỏ sandbox hoặc sửa chính sách hệ thống. Nếu helper bị buộc dừng trong lúc đang ẩn Chrome, khởi động lại bằng chế độ riêng sau khi kiểm tra không có thao tác đang chạy.
- Quay lại bản đã lưu bằng cách dừng ứng dụng, kiểm tra `git status` sạch rồi chạy `git switch feature/backend-integration` và `run.bat`. Không reset, không xóa SQLite hay hồ sơ. Nếu chỉ muốn dùng cửa sổ riêng, không cần đổi nhánh.

## Kiểm thử và giới hạn

Chạy `run.bat --check` để kiểm tra helper, tham số Chrome và đối chiếu vùng cắt với viewport. Khi ẩn hoặc tách riêng, clipMatchesViewport có thể là False. Chạy `node scripts/native/probe.mjs` để kiểm tra riêng hai kiểu ghép trên HTML cục bộ. Không chạy SetParent trên cửa sổ Agent thật.

Ở phiên bản trước khi cắt, Windows 11 tại 125% cho vùng ghép 1.030 × 937 px. Đã kiểm tra hit-test, đổi màn hình CRM, thu nhỏ, khôi phục, thay đổi kích thước, chạy lại và tháo ghép. Trong 40 lần di chuyển, tọa độ Agent thay đổi đúng 78 px ngang và 39 px dọc. Một lượt E2E localhost đo 126 ms để mở dòng và 849 ms để đồng bộ preview. Xem [số đo chi tiết](PERFORMANCE_REPORT.md) và [nghiệm thu](TEST_REPORT.md).

Không có bằng chứng mở khách thật, gửi tệp, thao tác menu hay xác nhận chuyển nguồn thật. Giao diện Instagram có thể thay đổi theo tài khoản, ngôn ngữ và chiều rộng. Kết nối nguồn không chứng minh khả năng xác minh mọi hội thoại. Chưa nghiệm thu bộ gõ UniKey hoặc EVKey, kéo thả ngoài Chrome, hộp thoại hệ điều hành, sleep/resume vật lý, Alt+Tab thủ công, nhiều màn hình hoặc DPI 100% và 150%. Dữ liệu chỉ được quan sát khi Instagram cung cấp đủ thông tin. Nếu DOM không cho biết thời điểm xem, không tạo mốc nhắc suy đoán.
