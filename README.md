# Trang lấy thông tin xuất hóa đơn

Khách quét mã QR, gõ mã số thuế, bấm kính lúp là tên và địa chỉ tự hiện ra. Khách điền thêm email và số bill rồi bấm Done. Thông tin về thẳng mail của quán, số bill nằm ngay ở tiêu đề.

- `index.html`: trang khách mở. Dòng `MAY_CHU` ở đầu phần mã là link gửi mail; để trống là bản xem thử.
- `bill-mau.webp`: ảnh bill mẫu nằm trên ô Số bill, khoanh sẵn chỗ có số. Đổi mẫu bill thì thay ảnh này.
- `may-chu/Ma.gs`: phần gửi mail, chạy trong tài khoản Google của quán.
- `cong-cu/kt.cjs`: bộ thử, chạy `node cong-cu/kt.cjs`.

## Cài phần gửi mail

1. Mở https://script.google.com/create bằng Gmail muốn nhận thông tin, xóa hết chữ có sẵn, dán toàn bộ `may-chu/Ma.gs` vào rồi lưu.
2. Chọn hàm `guiThu` ở thanh trên, bấm **Chạy**. Google hỏi quyền thì chọn tài khoản, bấm **Nâng cao**, **Đi tới … (không an toàn)**, **Cho phép**. Google báo vậy vì đây là mã riêng của quán, chưa qua họ xét. Có mail "Chạy thử" là được.
3. Bấm **Triển khai**, **Tùy chọn triển khai mới**, biểu tượng bánh răng, **Ứng dụng web**. Chọn **Thực thi với tư cách: Tôi** và **Người có quyền truy cập: Bất kỳ ai** (không chọn "Bất kỳ ai có Tài khoản Google"). Bấm **Triển khai**.
4. Chép link kết thúc bằng `/exec`, dán vào `MAY_CHU` trong `index.html`.

Sửa `Ma.gs` về sau thì vào **Triển khai**, **Quản lý các tùy chọn triển khai**, bấm bút chì, chọn **Phiên bản mới**, rồi **Triển khai**. Link giữ nguyên nên mã QR đã in vẫn dùng được.

## Gắn đúng đơn

- Mã QR dán cố định: khách tự gõ số bill, không có số thì không gửi được.
- Số bill có dạng `HDxxxxxx-xxxx`: HD, sáu số ngày tháng năm, gạch, bốn số thứ tự. Khách gõ thiếu HD, thiếu gạch hay chữ thường thì trang tự sửa. Số không đúng dạng thì trang nhắc xem lại một lần, khách bấm Done lần nữa vẫn gửi được. Quán đổi cách đánh số thì sửa hàm `xetBill` trong `index.html`.
- Link thêm `?bill=HDxxxxxx-xxxx` (số thật của bill đó) thì ô số bill điền sẵn. Phần mềm bán hàng in được mã QR theo từng bill thì dùng cách này, khách khỏi gõ.

## Nguồn tra mã số thuế

Trang hỏi VietQR trước, lỗi hoặc chậm thì hỏi esgoo.net, cuối cùng nhờ `Ma.gs`. Địa chỉ từ các nguồn này đôi khi còn theo phường cũ, khách sửa được ngay trên trang.

VietQR ngừng tra mã số thuế từ 01/03/2027 và chuyển sang Xinvoice. Khi đó đăng ký khóa ở xinvoice.vn rồi điền vào `XINVOICE` trong `Ma.gs`. Phần Xinvoice viết theo tài liệu, chưa thử với khóa thật.

Gmail thường gửi được 100 mail mỗi ngày bằng cách này.
