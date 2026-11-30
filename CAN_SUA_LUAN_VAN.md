# Những chỗ cần sửa lại trong luận văn (LVTN.docx)

App đã làm khác với bản nghiệp vụ trong luận văn ở các mục dưới đây, theo quyết định của chủ dự án. Sửa xong trong file Word thì đánh dấu `[x]`. Khi gửi bản docx mới, AI sẽ chuyển lại thành `docs/SPEC_LUAN_VAN.md`.

**Quy tắc cho AI:** mỗi khi app làm khác đặc tả theo quyết định của chủ dự án, thêm một dòng vào đây (ngày, mục luận văn, nội dung cũ → nội dung mới).

| Xong | Ngày | Mục trong luận văn | Nội dung hiện tại trong luận văn | Cần sửa thành |
| --- | --- | --- | --- | --- |
| [ ] | 29/11/2026 | 2.3.1.5 Quy trình đổi mật khẩu (và use case, sơ đồ tuần tự/hoạt động tương ứng ở 3.2) | Người dùng vào mục "Tôi", chọn "Thông tin tài khoản" rồi chọn "Đổi mật khẩu". | Người dùng vào mục "Tôi" và chọn "Đổi mật khẩu" (không qua màn "Thông tin tài khoản"). |
| [ ] | 29/11/2026 | 2.3.1.6 Quy trình cập nhật thông tin tài khoản (và use case, sơ đồ tương ứng ở 3.2) | Người dùng vào mục "Tôi", chọn "Thông tin tài khoản"; hệ thống hiển thị họ tên và số điện thoại; người dùng sửa họ tên và chọn "Lưu". | Mục "Tôi" hiển thị sẵn họ tên và số điện thoại. Người dùng bấm biểu tượng bút chì cạnh họ tên, sửa họ tên và chọn "Lưu". Không còn màn "Thông tin tài khoản" riêng. |
| [ ] | 29/11/2026 | 3.3 Hệ thống màn hình (Hình "Giao diện mục Tôi") | Mục "Tôi" có dòng vai trò hiện tại và nút "Thông tin tài khoản". | Mục "Tôi" có ô họ tên + số điện thoại kèm nút bút chì, danh sách mục (Đổi mật khẩu, các mục quản lý), nút "Chuyển sang giao diện …" khi có hai vai trò, "Đăng xuất" ở cuối. Cập nhật lại ảnh chụp màn hình. |
| [ ] | 29/11/2026 | 2.3.1.5 Quy trình đổi mật khẩu | Nếu hợp lệ, hệ thống cập nhật mật khẩu mới và hiển thị thông báo đổi mật khẩu thành công. | ... hiển thị thông báo đổi mật khẩu thành công rồi tự chuyển người dùng về Trang chủ. |
| [ ] | 29/11/2026 | 2.3.1.15 Quy trình lập hợp đồng và 2.3.1.30 gia hạn, điều chỉnh hợp đồng (kèm ràng buộc bảng DICHVUHOPDONG ở 3.1.3 nếu muốn) | Chủ trọ chọn các dịch vụ áp dụng cho hợp đồng, không giới hạn số dịch vụ nước. | Thêm: mỗi hợp đồng chỉ được chọn tối đa một dịch vụ nước (theo chỉ số, theo số suất hoặc cố định); hệ thống báo lỗi nếu chọn hai dịch vụ nước. |
| [ ] | 29/11/2026 | 2.3.1.8 Quy trình kết nối dịch vụ thông báo biến động số dư | Hệ thống tạo và hiển thị thông tin kết nối; Chủ trọ khai báo tại dịch vụ ngoài rồi chọn "Hoàn tất", hệ thống mới lưu cấu hình kết nối. | Hệ thống lưu cấu hình ngay khi tạo khóa; nút "Hoàn tất" chỉ đóng màn hình sau khi Chủ trọ đã sao chép thông tin. |
| [ ] | 29/11/2026 | 2.3.1.9 Quy trình thêm và cập nhật nhà trọ (và 3.2.1.2, SCR-14) | Chỉ hỗ trợ thêm mới và cập nhật nhà trọ, không có chức năng xóa nhà trọ. | Bổ sung xóa nhà trọ kèm hộp thoại cảnh báo, chỉ cho phép xóa khi nhà trọ hoàn toàn trống (chưa có bất kỳ phòng, dịch vụ, khoản thu chi hay thông báo nào). |
| [ ] | 30/11/2026 | 2.3.1.23 Quy trình báo chuyển khoản và xác nhận thủ công (và 4.1.7 TC 2) | Nếu số tiền thực nhận khác số tiền khách báo, Chủ trọ nhập lại số tiền thực nhận trước khi xác nhận. | Chủ trọ không được sửa số tiền khách đã báo; chỉ xác nhận đúng số tiền khách báo hoặc từ chối kèm lý do để khách báo lại cho minh bạch. |
