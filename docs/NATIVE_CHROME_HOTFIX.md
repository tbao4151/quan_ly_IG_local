# Kiểm thử hotfix Native Chrome trên Windows

## Kiểm tra lại khi đổi nguồn hai chiều

Giữ nguyên các tệp docking và clipping. Trong cả năm lượt trên 300 giây, 31/31 mẫu mỗi lượt có cùng vùng nội dung 1030 × 907 ở 125%. UI Automation xác nhận đúng thẻ trong document có tọa độ nằm trong vùng hiển thị. Các tài liệu nền có thể có tọa độ âm. Chrome và Playwright có thể báo document.hidden bằng false ở nhiều tab, vì vậy Agent cần theo dõi cả target được kích hoạt.

Đã kiểm tra lại Note, dropdown tình trạng có bốn lựa chọn rồi đóng bằng Escape, menu ngữ cảnh có 12 mục, 40 lần di chuyển và resize, ẩn khi quá nhỏ rồi maximize. Picker emoji và sticker trên Instagram có các điều khiển nằm trong viewport. Hộp thoại chọn tệp thuộc tiến trình con Chrome Agent, đã hủy. Không chọn tệp hay nội dung gửi. Bộ thử scripts/native/probe.mjs chạy trên hồ sơ biệt lập, kiểm tra clipping, text selection, sự kiện copy/paste có ngăn ghi clipboard, scroll, tệp giả, minimize và restore. Chưa kiểm tra bộ gõ IME thật, DPI khác hay đổi màn hình. Trên 9ea4033, minimize CRM ẩn Agent, chạy lại run.bat khôi phục cùng HWND ở trạng thái maximize. Có lần --check báo hai dòng vì một cửa sổ phụ 174 × 32 không có renderer. Cửa sổ Agent chính có viewport 1030 × 907 tại (500,82), trùng khớp vùng clipping (9,178) tính từ (491,−96). Không có số đếm lời gọi Win32 mới và không có video trước docking trong đợt này.

Ngày 02/01/2027, nhánh `feature/native-chrome-integration`, mốc `2fb7ab4`. Checkpoint cục bộ `checkpoint/hotfix-native-2fb7ab4`. Các ảnh riêng ở `%LOCALAPPDATA%\FlowerCRM\diagnostics` trên máy thử. Không đưa ảnh và log gốc lên Git.

## Nguyên nhân và thay đổi

1. **Vùng xám và toast** (`da301dc`). Hit-test đã đúng nhưng DWM còn vẽ nền #f3f3f3 và bóng khung ngoài region. Tắt thử backdrop trên đúng HWND Agent loại được vùng xám. Giới hạn vẽ khung của riêng Agent khi ghép và khôi phục khi tách. Làm tròn vào trong theo từng mép CSS nhân DPR. Sonner dùng phần còn trống bên cạnh vì z-index HTML không thể vượt HWND khác.
2. **Xác minh** (`e89323b`). Từ 142 đến 4.830 ms sau mở, URL Direct, nguồn, tài khoản, dòng chọn và tab đều hợp lệ nhưng bộ đọc tiêu đề trả rỗng. Instagram có biến thể `main a[role=link][href] h2[dir=auto] span[title]`. Bộ đọc cũ chỉ xét header hoặc button. Bổ sung liên kết hồ sơ cùng origin, loại danh sách và nội dung tin. Phân biệt page đang hiển thị với focus tài liệu và foreground Windows. Kiểm tra thread, lựa chọn và tiêu đề, từ chối bằng chứng mơ hồ, kiểm tra lại có giới hạn khi DOM chậm. Đổi route làm mất hiệu lực lựa chọn cũ. Tách lỗi mở hội thoại khỏi cảnh báo gửi tin của CommandQueue.
3. **Đơn hàng**. Panel nhận trạng thái chưa xác minh từ inbox. Không tìm thấy lỗi riêng trong OrderInfoPanel, Orders Store hoặc pipeline Sheets. Giữ highlight theo ý định mới nhất, chỉ cấp view đơn khi ID đã xác minh khớp và hết trạng thái chờ hoặc lỗi. Sau lỗi mở, đọc lại `/inbox` một lần để khôi phục hội thoại thực tế, không click lại. Loại phản hồi cũ, không cảnh báo cho yêu cầu đã bị thay thế. Dùng lại Orders Store, giữ quy tắc cột H và liên kết thủ công theo thread. Không thêm truy vấn Sheets khi đổi khách.

## Đo điều hướng thật

Giao diện production chạy trong Chrome headless riêng để đo sự kiện. Chặn yêu cầu đặt cửa sổ từ trang đo để giữ nguyên desktop. Dùng backend đang chạy, Agent Chrome có giao diện đã đăng nhập và Sheets thật. Chỉ chọn dòng đã đọc với preview cuối từ shop. Các số là từng lượt quan sát, không phải phân vị. Mốc UI từ click, mốc backend từ lúc nhận yêu cầu, không cộng hai thang thời gian.

| Mốc (ms) | Trước sửa | Sau sửa, chọn một dòng | Chọn nhanh A → B → C |
|---|---:|---:|---:|
| UI highlight | 24 | 9 | 9 |
| Backend click DOM | chưa đo | 51 | 76 |
| Backend thấy URL thread | chưa đo | 70 | 93 |
| Backend đọc được header | thiếu | 297 | 333 |
| Backend xác minh | thất bại | 297 | 334 |
| UI hiển thị đúng đơn | không hiện | 323 | 373 |
| Kết quả HTTP | 502 sau 4.392 ms | 200 | 200 sau 376 ms |

Phần chờ dài nhất sau click DOM là lúc Instagram dựng tiêu đề. URL đúng chưa đủ để hiển thị đơn. Trong lượt nhanh, yêu cầu đầu bị thay thế trước click, yêu cầu giữa không vào hàng đợi, C khớp tên đơn và không có toast lỗi. Hướng ngược lại, chọn trực tiếp một dòng khác bằng Windows UI Automation trong Instagram thật, CRM xác nhận qua snapshot trong tối đa 338 ms, gồm cả thời gian quan sát. Dòng này không có đơn khớp.

### Log chẩn đoán

Ví dụ `native_navigation` trong `%LOCALAPPDATA%\FlowerCRM\logs\service.log`, các mã nhận diện đã được thay bằng nhãn. Thời gian tích lũy theo ms. `expectedThread` trống khi dòng ban đầu không cung cấp ID. Vẫn cần xác minh bằng route, dòng DOM, header, account, page và nguồn. `focused` là focus tài liệu. Foreground Windows được đo riêng tại helper.

```json
{"source":"primary","sequence":3,"requested":"row-C","page":1,"windowId":1,"activePage":1,"expectedThread":null,"thread":"thread-C","selectedRow":"row-C","rowEvidence":"aria","header":"match","focused":true,"visible":true,"result":"verified","ms":{"queue":2,"drafts":12,"page":22,"click":76,"route":93,"header":333,"verified":334,"total":334}}
```

Lỗi có mã riêng cho đổi page, nguồn, timeout, sai thread, thiếu hoặc sai header và thiếu bằng chứng lựa chọn. ID dòng và thread dùng mã băm có salt theo phiên backend. Không log tên, URL, tin nhắn hay thông tin đăng nhập.

## Desktop Windows và độ ổn định

- `run.bat` sử dụng lại backend. Profile cá nhân và Agent riêng, phiên Instagram còn hoạt động, command line của Agent không có `--no-sandbox`. Cả Primary, General và Requests connected. Lần đọc cuối có 26/6/0 dòng gồm 17 dòng cache. Đây là số quan sát, không phải tổng số hội thoại.
- Ảnh toàn desktop CRM ở foreground `hotfix-before.png`, `hotfix-after.png` và `hotfix-toast.png`. Màn hình 1920 × 1080, 120 DPI. Khi đo idle, client Agent (500, −96, 1029, 1084), renderer (500, 82, 1030, 907), region tương đối (9, 178, 1030, 907), theo x, y, rộng, cao. Khung vật lý lớn hơn phần hiển thị. Hit-test trong vùng vào Agent, ngoài bốn cạnh vào CRM. Tiêu đề, Priority Bar, danh sách và panel lộ đầy đủ. Sau sync, toast nằm ở x = 1552, bên phải mép 1530.
- Resize, 40 bước di chuyển, maximize, minimize và Alt+Tab ra rồi quay về đều đưa Agent về đúng trạng thái. Agent ẩn khi quá hẹp, khi sang Đơn hàng, Cài đặt, Thông báo hoặc ứng dụng khác, hiện lại khi quay về Hộp thư.
- Hai lượt 67,02 và 67,11 giây, tổng 844 mẫu cùng focus CRM và cùng client, renderer, region. Bộ đếm tạm ở helper trong khoảng 65 giây đầu ghi 37 gói, 1 SetWindowPos, 2 SetWindowRgn và 2 lần ghi DWM khi ghép. Khoảng 65 giây idle tiếp theo có 36 gói giống nhau, 244 lần kiểm tra và 0 lần gọi ghi ở cả ba nhóm. CPU quy theo một lõi trong lượt hai là 0,070% helper, 0,885% backend và 17,137% nhóm tiến trình Agent.
- ResizeObserver và MutationObserver gộp qua requestAnimationFrame, so chữ ký layout. Heartbeat 1.800 ms duy trì tín hiệu sống. Helper vẫn kiểm tra định kỳ, so bounds, z-order và region trước khi ghi. Không đổi vòng lặp sau khi đo. Thanh tự động hóa Chrome vẫn ở ngoài vùng cắt. Chưa xác định nguồn nhấp nháy trước khi ghép.
- Một lượt khởi động thử gián đoạn xuất hiện popup Restore của Agent khiến helper từ chối ghép do hai HWND. Đóng popup phụ của Agent và ghép lại thành công. Không nới kiểm tra duy nhất HWND.

## Sheets và hồi quy

- Nút đồng bộ trên desktop thật hiện thông báo thành công trong khoảng 1.156 ms. Lượt đo bổ sung HTTP 200, 1.274 ms, 128 đơn, panel vẫn có chi tiết, màn hình Đơn hàng hiển thị 2/2 đơn hôm nay. Không ghi Sheets.
- E2E localhost riêng kiểm tra thay dữ liệu cột H và mô tả, cập nhật phân loại, Priority Bar, panel, bảo toàn bản nháp, thông báo đúng nguyên nhân và số lần đọc Sheets. Kiểm tra toast với panel mở và thu gọn.
- Windows đạt `npm run typecheck`, `npm run lint`, `npm run test` (77), `npm run build`, `npm run test:e2e` (9, 31,1 giây) và `npm audit` (0). Dùng Chrome với `PW_CHANNEL=chrome`.
- Chưa nghiệm thu modal Note hoặc dropdown thật trên hội thoại kiểm tra, mọi tỷ lệ DPI, từng khách được báo lỗi, thay đổi giá trị Sheets thật và các thao tác ghi. Không gửi tin, chuyển hộp thư, mở dòng chưa đọc hay thay đổi đơn. Không suy rộng kết quả fixture sang các hạng mục này.

## Tệp thay đổi kể từ baseline

- Cửa sổ và toast — `scripts/native/Dock.cs`, `scripts/native/Windows.cs`, `src/features/inbox/NativeChromePanel.tsx`, `src/styles/globals.css`.
- Xác minh và log — `server/agent.ts`, `server/instagram.ts`, `server/navigation.ts`, `server/navigationTrace.ts`, `server/application.ts`, `server/main.ts`, `server/storage.ts`.
- Trạng thái và đơn — `src/app/workspace.ts`, `src/features/inbox/InboxScreen.tsx`, `src/services/live.ts`, `src/stores/inboxStore.ts`.
- Kiểm thử — `server/core.test.ts`, `server/instagram.test.ts`, `server/navigation.test.ts`, `e2e/native-inbox.spec.ts`.
- Tài liệu — `docs/IMPLEMENTATION_PROGRESS.md`, `docs/NATIVE_CHROME_HOTFIX.md`.
