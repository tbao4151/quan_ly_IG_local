# Cấp quyền Google Sheets trên Windows

Ứng dụng dùng tài khoản dịch vụ riêng cho shop. Chỉ chia sẻ đúng một bảng tính với tài khoản này. Phạm vi OAuth spreadsheets cho phép thao tác trên các bảng được chia sẻ. Chính backend áp dụng giới hạn cột B và D. Không cấp Drive toàn bộ, quyền quản trị dự án hoặc ủy quyền toàn miền.

1. Chủ tài khoản chọn dự án Google Cloud được phép sử dụng, bật [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com). CRM không tự tạo hay chỉnh dự án.
2. Trong [Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts), tạo hoặc chọn tài khoản riêng, bỏ qua cấp vai trò IAM cho dự án. Tại Keys chọn Add key, Create new key, JSON nếu chính sách cho phép. Bảo quản file ngoài repo, ngoài thư mục đồng bộ. Không gửi file hoặc nội dung khóa qua chat.
3. Trên Google Sheets chọn Chia sẻ với địa chỉ email tài khoản dịch vụ. Chọn Người xem để kiểm tra đọc. Dùng bản sao chỉ có dữ liệu giả và cấp Người chỉnh sửa khi cần kiểm thử ghi. Chỉ cấp quyền ghi trên bản thật khi thật sự sử dụng. Kiểm tra vùng bảo vệ, chia sẻ bằng liên kết và quyền triển khai Apps Script hiện hữu.
4. Tại thư mục dự án chạy PowerShell bằng tài khoản Windows sử dụng CRM.

```powershell
.\scripts\import-google.ps1 -Path "$HOME\Downloads\ten-file-da-tai.json"
.\run.bat --stop
.\run.bat
```

Script nhập khóa lưu bản được Windows DPAPI bảo vệ tại %LOCALAPPDATA%\FlowerCRM\config\google.dpapi. File JSON tải về vẫn tồn tại. Chủ tài khoản cần xử lý bản gốc theo quy định bảo quản khóa. Không tắt chính sách bảo mật Windows hoặc Google để vận hành.

5. Trong Cài đặt nhập URL https của Google Sheets, tên tab chính xác, URL Web App dạng https://script.google.com/macros/s/DEPLOYMENT_ID/exec rồi lưu. Chọn Kiểm tra kết nối và Đồng bộ. Trên máy bàn giao, URL cũ và tab T12_26 chỉ khởi tạo lần đầu từ config\initial.json. Bản clone mới không có những URL này. Khi đổi tháng, xác nhận tab tồn tại, sửa tên, kiểm tra, lưu và kiểm tra ngày trên màn hình Đơn hàng. Không tự chuyển tháng.
6. Kiểm tra dòng tiêu đề 2, mã F duy nhất, checkbox chuẩn B, dropdown danh sách trực tiếp D, ngày nhận J, giờ K, cọc Q và giá trị hiển thị R. Xem [mapping](DATA_MAPPING.md). Khi dropdown dùng vùng tham chiếu, mục sửa D sẽ khóa. Tránh chỉnh sửa đồng thời trên Sheets, nhất là chèn hoặc sắp xếp dòng.

Để thu hồi, dừng CRM, bỏ chia sẻ bảng với tài khoản dịch vụ và vô hiệu hoặc xóa khóa tương ứng trong Google Cloud. Không có refresh token OAuth người dùng. Khi thay khóa, nhập khóa mới qua script và khởi động lại. Việc cấp lại khóa không thay đổi dữ liệu đơn.

Tham khảo [xác thực tài khoản dịch vụ](https://developers.google.com/identity/protocols/oauth2/service-account), [đọc GridData](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/get), [ghi giá trị ô](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/update).
