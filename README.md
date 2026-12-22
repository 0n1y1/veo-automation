# Veo Automation

Quản lý hàng đợi tạo video và hình ảnh trên Google Flow, nhập prompt từ bảng tính và theo dõi tệp tải về trong bảng điều khiển bên của Chrome.

**Phiên bản** [`v2.4.2`](https://github.com/coolnguyen/veo-automation/tree/v2.4.2) · [Manifest V3](manifest.json)

## Cài vào Chrome

1. Chọn **Code → Download ZIP** trên GitHub rồi giải nén. Nếu đã clone repo, dùng luôn thư mục vừa clone.
2. Mở `chrome://extensions`, bật **Chế độ dành cho nhà phát triển** (*Developer mode*).
3. Nhấn **Tải tiện ích đã giải nén** (*Load unpacked*) và chọn thư mục gốc chứa [`manifest.json`](manifest.json) cùng README này.

## Chạy thử một tác vụ

1. Mở dự án Google Flow bằng tài khoản bạn muốn dùng. Sau khi cài, tải lại trang và nhấn biểu tượng tiện ích để mở bảng bên.
2. Chọn tạo ảnh hoặc video, nhập một prompt ngắn rồi kiểm tra mô hình, số kết quả và thư mục lưu.
3. Thêm tác vụ vào **Hàng đợi**. Xem lại các thiết lập trước khi chạy vì tác vụ có thể sử dụng hạn mức của tài khoản Flow.
4. Kiểm tra đầu ra đầu tiên trước khi nhập hàng loạt từ `.xlsx` hoặc `.csv`. Bật **Tự động tải về máy** nếu cần lưu tệp sau khi tạo.

Tiện ích điều khiển giao diện Flow, nên thao tác có thể thay đổi khi trang cập nhật. Khả năng tạo ảnh và video phụ thuộc vào dịch vụ và quyền của tài khoản.

## Quyền truy cập

[Manifest](manifest.json) khai báo quyền trên `flow.google.com` và `labs.google`, gồm quyền chạy script, dùng trình gỡ lỗi (`debugger`) và quản lý tải xuống. Nên thử trên một hồ sơ Chrome riêng. Giữ bảng prompt, ảnh đầu vào và thư mục kết quả ngoài repo.

## Cấu trúc bản đóng gói

- [`src/sidepanel/index.html`](src/sidepanel/index.html) nạp [giao diện bảng bên](assets/sidepanel.js).
- [`assets/engine.js`](assets/engine.js) định nghĩa các chế độ tạo ảnh và video.
- [`assets/content.js`](assets/content.js) tương tác với trang Flow.
- [`service-worker-loader.js`](service-worker-loader.js) nạp [tác vụ nền](assets/background.js).

Repo lưu bản đã đóng gói để nạp trực tiếp. Gói này không kèm quy trình build lại từ mã nguồn gốc.
