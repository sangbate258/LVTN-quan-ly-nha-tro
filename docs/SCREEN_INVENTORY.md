## Bảng danh sách màn hình (Screen Inventory)

### Nhóm A: Khởi động, Xác thực & Tài khoản chung

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-01 | Màn hình khởi động (Splash) | Trang độc lập | Kiểm tra phiên đăng nhập và làm mới mã truy cập tự động trước khi vào ứng dụng. | Tất cả (Chưa/Đã đăng nhập) | Mở ứng dụng |
| SCR-02 | Màn hình chào | Trang độc lập | Giới thiệu nhanh ứng dụng với một nút "Bắt đầu" dẫn sang màn Đăng nhập (SCR-03), không lặp nút Đăng ký và không có bước chọn vai trò (quyết định chủ dự án 08/12/2026). | Chưa đăng nhập | Từ SCR-01 (hết phiên) hoặc sau khi Đăng xuất (SCR-07) |
| SCR-03 | Đăng nhập | Trang độc lập | Xác thực tài khoản bằng số điện thoại và mật khẩu; hệ thống tự mở giao diện phù hợp (một vai trò thì vào thẳng, hai vai trò thì vào vai trò dùng gần nhất trên thiết bị, mặc định Chủ trọ). | Chưa đăng nhập | Từ nút "Bắt đầu" tại SCR-02 |
| SCR-04 | Đăng ký / Bổ sung vai trò Chủ trọ | Trang độc lập | Đăng ký tài khoản Chủ trọ mới hoặc bổ sung vai trò Chủ trọ cho tài khoản Khách thuê hiện có. | Chưa đăng nhập / Khách thuê | Nút "Đăng ký tài khoản Chủ trọ" tại SCR-03 |
| SCR-05 | Xác minh SMS OTP | Trang độc lập | Nhập và kiểm tra mã OTP qua SMS để xác minh số điện thoại hoặc khôi phục mật khẩu. | Tất cả (trong luồng xác thực) | Từ SCR-03 (SĐT chưa xác minh), SCR-04 (đăng ký) hoặc SCR-06 (quên mật khẩu) |
| SCR-06 | Quên mật khẩu & Đặt lại mật khẩu | Trang độc lập | Nhập số điện thoại đăng nhập và thiết lập mật khẩu mới sau khi xác minh OTP. | Chưa đăng nhập | Liên kết "Quên mật khẩu" tại SCR-03 |
| SCR-07 | Mục "Tôi" (Hồ sơ & Cài đặt) | Trang độc lập | Hiển thị họ tên và số điện thoại (nút bút chì để sửa họ tên qua SCR-08), mục Đổi mật khẩu, mục "Xóa tài khoản" / "Xóa vai trò & dữ liệu Chủ trọ" (chỉ hiện ở giao diện Chủ trọ), các mục quản trị nhà trọ (Chủ trọ) hoặc thông tin thuê (Khách thuê) theo từng nhóm, nút "Chuyển sang giao diện …" (khi có cả hai vai trò) và Đăng xuất ở cuối. | Chủ trọ, Khách thuê | Tab "Tôi" trên Bottom Bar |
| SCR-08 | Sửa họ tên | Popup | Sửa họ tên người dùng; số điện thoại định danh không sửa được. (Thay cho màn "Thông tin tài khoản" riêng, quyết định chủ dự án 29/11/2026.) | Chủ trọ, Khách thuê | Nút bút chì cạnh họ tên tại SCR-07 |
| SCR-09 | Đổi mật khẩu | Trang độc lập | Thay đổi mật khẩu tài khoản bằng mật khẩu hiện tại và mật khẩu mới. | Chủ trọ, Khách thuê | Mục "Đổi mật khẩu" tại SCR-07 |
| SCR-10 | Xác thực mật khẩu hiện tại (Re-Auth) | Popup | Xác thực lại mật khẩu trước khi thao tác thông tin nhạy cảm (tài khoản ngân hàng, kết nối/ngắt kết nối biến động số dư, xóa tài khoản / xóa vai trò Chủ trọ). | Chủ trọ | Trước khi mở/lưu SCR-15, kết nối/ngắt kết nối tại SCR-16 hoặc xóa tài khoản / vai trò Chủ trọ tại SCR-07 |

### Nhóm B: Quản lý Nhà trọ, Ngân hàng & Dịch vụ (Chủ trọ)

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-11 | Trang chủ Chủ trọ | Trang độc lập | Hiển thị tổng quan vận hành nhà trọ đang làm việc, các mục chờ duyệt từ khách thuê (chỉ số điện nước & yêu cầu thành viên), việc cần xử lý và lối tắt nghiệp vụ. | Chủ trọ | Tab "Trang chủ" trên Bottom Bar |
| SCR-12 | Bộ chọn nhà trọ đang làm việc | Drawer trượt ngang | Chuyển đổi nhanh nhà trọ đang làm việc để lọc dữ liệu toàn ứng dụng. | Chủ trọ | Thanh chọn nhà trọ trên Topbar |
| SCR-13 | Danh sách Nhà trọ của tôi | Trang độc lập | Xem danh sách các nhà trọ thuộc quyền quản lý và truy cập cấu hình từng nhà trọ. | Chủ trọ | Mục "Nhà trọ của tôi" tại SCR-07 hoặc nút quản lý tại SCR-12 |
| SCR-14 | Thêm / Cập nhật / Xóa Nhà trọ | Trang độc lập | Khai báo mới (kèm khối nhập tuần tự tùy chọn tạo nhanh Dãy -> Tầng -> Phòng, Diện tích và Giá thuê; sau khi tạo mới tự chuyển thẳng sang SCR-18 chế độ Thiết lập dịch vụ cơ bản, hoặc bấm "Để sau" nếu tạo nhà trọ đầu tiên sau đăng ký) hoặc sửa tên, địa chỉ, Ngày lập phiếu thanh toán (1–28), Hạn thanh toán (đề xuất mặc định 5 ngày); cho phép xóa nhà trọ khi không còn phòng đang thuê hoặc giữ chỗ. | Chủ trọ | Nút "Thêm nhà trọ"/chọn nhà trọ tại SCR-13, hoặc bắt buộc sau SCR-05 khi chưa có nhà trọ |
| SCR-15 | Thiết lập tài khoản ngân hàng nhận tiền | Trang độc lập | Khai báo ngân hàng, số tài khoản, tên chủ tài khoản nhận VietQR, dùng chung cho mọi nhà trọ của Chủ trọ, và đối chiếu trước khi lưu. | Chủ trọ | Mục "Tài khoản nhận tiền" tại SCR-07 (qua SCR-10) |
| SCR-16 | Kết nối thông báo biến động số dư | Trang độc lập | Tạo và hiển thị địa chỉ tiếp nhận (Webhook), khóa xác thực riêng của Chủ trọ (áp dụng cho mọi nhà trọ), kích hoạt hoặc ngắt kết nối; cần thiết lập tài khoản nhận tiền trước. | Chủ trọ | Mục "Kết nối thông báo biến động số dư" tại SCR-07 (qua SCR-10) |
| SCR-17 | Danh sách Dịch vụ & Đơn giá | Trang độc lập | Xem danh mục điện, nước, dịch vụ khác của nhà trọ kèm cách tính, đơn giá hiện hành và phạm vi phòng đang áp dụng (chỉ gồm nút Sửa và Xóa). | Chủ trọ | Mục "Dịch vụ" tại SCR-07 hoặc lối tắt trên SCR-11 |
| SCR-18 | Khai báo Dịch vụ mới / Thiết lập dịch vụ cơ bản | Trang độc lập | Thêm mới khoản điện, nước hoặc dịch vụ khác với phương pháp tính (công tơ, số suất, cố định tháng) và đơn giá; hỗ trợ chế độ `onboarding=1` ngay sau SCR-14 kèm nút "Để sau" về Trang chủ. | Chủ trọ | Nút "Thêm dịch vụ" tại SCR-17 hoặc tự động chuyển sau khi tạo nhà trọ ở SCR-14 |
| SCR-19 | Sửa & Quản lý Dịch vụ | Popup | Sửa trực tiếp tên, phương pháp tính, đơn vị tính, đơn giá hiện hành và tích chọn/bỏ chọn hàng loạt phòng đang thuê áp dụng. | Chủ trọ | Nút sửa / chọn dịch vụ tại SCR-17 |

### Nhóm C: Quản lý Phòng, Hợp đồng & Thành viên (Chủ trọ)

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-20 | Danh sách Phòng theo trạng thái | Trang độc lập | Tra cứu, tìm kiếm không dấu theo tên phòng hoặc tên thành viên đang ở, lọc phòng tuần tự theo trạng thái, dãy rồi tầng của nhà trọ đang làm việc, hiển thị người đứng tên & số người đang ở trên thẻ phòng đang thuê, gom nhóm theo dãy/tầng (thu gọn/mở rộng), đổi tên hoặc xóa dãy & tầng (kèm đổi tiền tố tên phòng hàng loạt) qua popup, chọn nhiều để xóa hàng loạt phòng Trống/Tạm ngừng và mở màn "Điều chỉnh giá" hàng loạt (`/phong/dieu-chinh-gia`). | Chủ trọ | 4 ô "Tình trạng phòng" hoặc nút "Xem tất cả" trên SCR-11, hoặc mục "Danh sách phòng" tại SCR-07 |
| SCR-21 | Thêm phòng (Đơn lẻ / Hàng loạt) | Trang độc lập | Chọn tuần tự dãy và tầng theo hàng ngang (có "+ Dãy mới" chống trùng, "+ Tầng mới" và "+ Thêm tầng nữa" đánh số liên tục nhiều tầng), tự điền thông minh tên phòng/diện tích/số người/giá thuê kèm chip chọn nhanh, tạo một phòng hoặc nhiều phòng đánh số tự động liên tiếp trên cùng biểu mẫu. | Chủ trọ | Nút "Thêm phòng" tại SCR-20 hoặc lối tắt trên SCR-11 |
| SCR-22 | Chi tiết Phòng | Trang độc lập | Xem chi tiết phòng theo 3 tab (`Tổng quan` gồm thông tin phòng, giữ chỗ/hợp đồng và gọi nhanh người đứng tên; `Hóa đơn & Chỉ số` gồm danh sách phiếu báo phí và lịch sử chỉ số điện/nước; `Sự cố & Lịch sử` gồm sự cố của phòng và các hợp đồng đã thanh lý) và đổi trạng thái phòng (giữ chỗ, tạm ngừng, mở lại, lập hợp đồng). | Chủ trọ | Chọn một phòng tại SCR-20 |
| SCR-23 | Chỉnh sửa thông tin Phòng | Trang độc lập | Cập nhật tên phòng, khu/dãy, diện tích, số người ở tối đa, giá thuê niêm yết và ghi chú. | Chủ trọ | Nút "Chỉnh sửa" tại SCR-22 |
| SCR-24 | Đánh dấu giữ chỗ phòng | Popup | Nhập ghi chú thông tin khách hẹn thuê và chuyển phòng Trống sang Đã giữ chỗ. | Chủ trọ | Nút "Đánh dấu giữ chỗ" tại SCR-22 |
| SCR-25 | Lập hợp đồng mới | Trang độc lập | Ghi nhận hợp đồng thuê (kể cả khách đã ở trước khi dùng ứng dụng; ngày bắt đầu không sau ngày hiện tại; hỗ trợ chọn có thời hạn hoặc `"Không thời hạn"`; công nợ tồn nhập sau bằng dòng điều chỉnh trên phiếu đầu tiên), tiền cọc, dịch vụ, chỉ số ban đầu, thành viên, người đứng tên và ảnh chứng từ. | Chủ trọ | Nút "Lập hợp đồng" tại SCR-22 (phòng Trống/Đã giữ chỗ) |
| SCR-26 | Kết quả tạo & liên kết tài khoản Khách thuê | Popup | Hiển thị thông tin đăng nhập (mật khẩu ban đầu của tài khoản mới hoặc trạng thái liên kết tài khoản sẵn có) kèm nút chia sẻ cho khách. | Chủ trọ | Tự động mở sau khi lưu SCR-25 hoặc thêm thành viên có SĐT tại SCR-28 |
| SCR-27 | Chi tiết Hợp đồng (Chủ trọ) | Trang độc lập | Xem đầy đủ hồ sơ hợp đồng, danh sách thành viên (kể cả đã rời) kèm gọi nhanh 1 chạm, duyệt hoặc từ chối yêu cầu thêm/sửa thành viên từ khách thuê (hỗ trợ xác nhận khi vượt số người tối đa và mở SCR-26 nếu tạo/liên kết tài khoản), lịch sử chỉ số công tơ của hợp đồng, dịch vụ áp dụng, tiền cọc, ảnh chứng từ, bàn giao và truy cập gia hạn/trả phòng/thanh lý. | Chủ trọ | Chọn hợp đồng tại SCR-22, SCR-11 hoặc từ thông báo hợp đồng (SCR-50) |
| SCR-28 | Gia hạn & Điều chỉnh Hợp đồng | Trang độc lập | Cập nhật ngày kết thúc (hoặc chuyển sang `"Không thời hạn"`), giá thuê, dịch vụ/số suất, điều khoản, thêm/bớt thành viên, đổi người đứng tên, ảnh chứng từ và ghi nhật ký kèm lý do bắt buộc. | Chủ trọ | Nút "Cập nhật hợp đồng" tại SCR-27 |
| SCR-29 | Biên bản bàn giao nhận phòng | Trang độc lập | Ghi nhận hoặc chỉnh sửa ghi chú hiện trạng, tài sản, chìa khóa và hình ảnh khi nhận phòng (không bắt buộc). | Chủ trọ | Nút "Ghi nhận/Sửa bàn giao nhận phòng" tại SCR-27 |

### Nhóm D: Chỉ số, Phiếu báo phí, Thanh toán & Công nợ (Chủ trọ)

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-30 | Trung tâm Thu phí | Trang độc lập | Màn hình chứa 4 tab con nghiệp vụ tài chính hằng kỳ (Chỉ số, Phiếu báo phí, Công nợ, Đối soát). | Chủ trọ | Tab "Thu phí" trên Bottom Bar |
| SCR-31 | Quản lý Chỉ số điện nước theo kỳ | Tab con | Xem danh sách phòng cần ghi chỉ số theo kỳ tháng, phân biệt trạng thái đã chốt, chờ duyệt (khách gửi) và bị từ chối/chưa chốt; mở màn "Chốt hàng loạt" (`/thu-phi/chi-so/hang-loat`) nhập nhiều phòng cùng lúc (hỗ trợ duyệt nhanh bản ghi khách gửi) có xem trước sản lượng tiêu thụ. | Chủ trọ | Tab con "Chỉ số" trong SCR-30 hoặc lối tắt trên SCR-11 |
| SCR-32 | Ghi nhận / Chốt / Duyệt / Sửa Chỉ số điện nước | Trang độc lập | Xem chỉ số cũ, kiểm tra/chỉnh số và duyệt chốt chỉ số khách gửi (hoặc từ chối kèm lý do), nhập chỉ số mới, đính kèm ảnh công tơ để chốt hoặc sửa chỉ số khi phiếu chưa phát hành (hỗ trợ cả chế độ chốt hàng loạt tại `/thu-phi/chi-so/hang-loat`). | Chủ trọ | Chọn phòng/kỳ hoặc nút "Chốt hàng loạt" tại SCR-31 |
| SCR-33 | Danh sách Phiếu báo phí (Chủ trọ) | Tab con | Hiển thị và lọc trực tiếp cả phòng `Chưa lập`, `Nháp`, `Đã phát hành`, `Thiếu chỉ số` và `Thanh lý` ngay trên cùng màn hình (chạm thẻ `Chưa lập` để lập nháp trực tiếp, bỏ popup phụ); đếm huy hiệu `Phiếu phí (N)` theo kỳ tháng đang chọn (`Nháp + Chưa lập`), kèm banner nhắc các kỳ quá khứ còn sót (`kyTruocConSot`) để nhảy nhanh về xử lý; hỗ trợ `"Lập nháp tất cả"`, `"Phát hành nhanh"` và lối tắt nhảy về kỳ chốt chỉ số `M-1`. | Chủ trọ | Tab con "Phiếu phí" trong SCR-30 |
| SCR-34 | Chi tiết & Kiểm tra Phiếu báo phí (Chủ trọ) | Trang độc lập | Kiểm tra các dòng phí, lối tắt nhảy chốt chỉ số kỳ `M-1` cho phiếu nháp thiếu chỉ số, miễn/điều chỉnh dịch vụ hoặc bấm nhanh `"Phạt mất cọc"` trên thanh lý nháp, phát hành phiếu, chỉnh sửa phiếu đã phát hành (nếu đủ điều kiện), thu tiền mặt, xem/chia sẻ mã VietQR (`SCR-56`) và chia sẻ bảng kê phiếu. | Chủ trọ | Chọn phiếu tại SCR-33, SCR-38 hoặc từ SCR-50 |
| SCR-35 | Điều chỉnh dòng phí / Chỉnh sửa phiếu đã phát hành | Popup | Sửa số tiền dòng phí (lý do tùy chọn trên phiếu nháp, bắt buộc trên phiếu đã phát hành), thêm dòng điều chỉnh tăng/giảm kèm chip gợi ý nhanh (gồm `"Phạt mất cọc"` trên phiếu thanh lý) hoặc sửa trực tiếp phiếu đã phát hành chưa có thanh toán. | Chủ trọ | Nút "Điều chỉnh" / "Phạt mất cọc" / "Chỉnh sửa" tại SCR-34 |
| SCR-36 | Ghi nhận thanh toán tiền mặt | Popup | Nhập số tiền mặt thực nhận, tên người trả và ghi chú để ghi nhận thanh toán đã xác nhận. | Chủ trọ | Nút "Thu tiền mặt" tại SCR-34 |
| SCR-37 | Xác nhận / Từ chối Báo chuyển khoản | Popup | Xem ảnh chứng từ khách gửi, đối chiếu và xác nhận đã nhận tiền hoặc từ chối kèm lý do. | Chủ trọ | Chọn mục chờ duyệt tại SCR-40, SCR-34 hoặc từ SCR-50 |
| SCR-38 | Theo dõi Công nợ | Tab con | Tổng hợp phiếu đã phát hành chưa thanh toán đủ theo phòng, đánh dấu quá hạn và gửi nhắc thanh toán đơn lẻ hoặc `"Nhắc tất cả"` hàng loạt. | Chủ trọ | Tab con "Công nợ" trong SCR-30 hoặc lối tắt trên SCR-11 |
| SCR-39 | Lịch sử thanh toán của phiếu | Popup | Xem chi tiết các lần thanh toán (tiền mặt, chuyển khoản, trạng thái chờ xác nhận/đã xác nhận/từ chối, phần dư cần hoàn cho khách) của một phiếu. | Chủ trọ, Khách thuê | Nút "Lịch sử thanh toán" tại SCR-34, SCR-38 hoặc SCR-55 |
| SCR-40 | Đối soát thanh toán & Giao dịch ngân hàng | Tab con | Quản lý danh sách báo chuyển khoản chờ xác nhận, giao dịch Webhook cần đối chiếu và tra cứu giao dịch đã khớp/không ghi nhận. | Chủ trọ | Tab con "Đối soát" trong SCR-30 hoặc từ SCR-11/SCR-50 |
| SCR-41 | Đối chiếu thủ công Giao dịch không khớp | Popup | Xem nguyên nhân không tự khớp của giao dịch ngân hàng, gán vào phiếu để xác nhận hoặc đánh dấu Không ghi nhận kèm lý do. | Chủ trọ | Chọn giao dịch cần đối chiếu tại SCR-40 |

### Nhóm E: Trả phòng & Thanh lý Hợp đồng (Chủ trọ)

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-42 | Ghi nhận / Xác nhận ngày chấm dứt hợp đồng | Popup | Xác nhận/sửa ngày chấm dứt từ yêu cầu của Khách thuê, Chủ trọ tự nhập ngày chấm dứt, hoặc "Hủy báo trả" (chỉ khi chưa có phiếu thanh lý). | Chủ trọ | Nút "Trả phòng / Xác nhận ngày chấm dứt" tại SCR-27 hoặc từ SCR-50 |
| SCR-43 | Bàn giao trả phòng & Lập phiếu thanh lý | Trang độc lập | Đối chiếu bàn giao nhận, nhập bàn giao trả + ảnh + chỉ số cuối, kiểm tra/bổ sung khấu trừ (có lý do) trên phiếu thanh lý nháp và phát hành để kết thúc hợp đồng. | Chủ trọ | Nút "Lập phiếu thanh lý" tại SCR-27 (khi đến hoặc qua ngày chấm dứt) |

### Nhóm F: Sự cố, Thu chi, Thống kê & Thông báo

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-44 | Danh sách Sự cố (Chủ trọ) | Trang độc lập | Theo dõi và lọc các yêu cầu sự cố theo trạng thái (Mới, Đang xử lý, Hoàn tất, Đã hủy). | Chủ trọ | Tab "Sự cố" trên Bottom Bar |
| SCR-45 | Tạo yêu cầu Sự cố | Trang độc lập | Gửi yêu cầu sự cố mới kèm phòng (khi cần chọn), mô tả và hình ảnh đính kèm. | Chủ trọ, Khách thuê | Nút "Tạo yêu cầu" tại SCR-44, SCR-58 hoặc lối tắt SCR-53 |
| SCR-46 | Chi tiết & Xử lý Sự cố (Chủ trọ) | Trang độc lập | Tiếp nhận sự cố, cập nhật nguyên nhân, kết quả xử lý, chi phí, bên chịu chi phí và hoàn tất sự cố; hủy yêu cầu do chính Chủ trọ tạo khi còn trạng thái Mới. | Chủ trọ | Chọn sự cố tại SCR-44 hoặc từ SCR-50 |
| SCR-47 | Thống kê tài chính & vận hành | Trang độc lập | Xem tổng quan (bộ lọc kỳ nhanh Tháng/Quý/Năm/Tất cả/Tùy chọn, thực thu/tổng chi/chênh lệch, biểu đồ Xu hướng 6 tháng, Cơ cấu nguồn thu, công nợ, tiền cọc đang giữ, tình trạng phòng bấm chuyển thẳng danh sách liên quan) và tab Dòng tiền hợp nhất gom theo ngày cho một hoặc tất cả nhà trọ. | Chủ trọ | Tab "Thống kê" trên Bottom Bar Chủ trọ |
| SCR-48 | Danh sách Khoản thu chi khác | Trang độc lập | Tra cứu danh sách các khoản thu, chi ngoài phiếu báo phí theo bộ lọc kỳ nhanh, lọc loại Thu/Chi, tìm kiếm không dấu và gom nhóm theo ngày kèm tổng hợp tự động. | Chủ trọ | Mục "Thu chi" tại SCR-07, SCR-11 hoặc SCR-47 |
| SCR-49 | Thêm khoản Thu / Chi khác | Popup | Ghi nhận khoản thu hoặc chi phát sinh ngoài phiếu báo phí (kèm chip gợi ý nhanh nội dung thường dùng khi tạo mới, số tiền, ngày phát sinh, ghi chú). | Chủ trọ | Nút "Thêm khoản" tại SCR-48 |
| SCR-50 | Danh sách Thông báo | Trang độc lập | Hiển thị lịch sử thông báo của tài khoản (mới nhất trước, dấu chưa đọc) và nút tạo thông báo chung (nếu là Chủ trọ). | Chủ trọ, Khách thuê | Biểu tượng chuông Topbar (Chủ trọ) hoặc Tab "Thông báo" Bottom Bar (Khách thuê) |
| SCR-51 | Chi tiết Thông báo | Popup | Hiển thị nội dung thông báo chung hoặc thông báo mà tài khoản không còn quyền mở đối tượng liên quan. | Chủ trọ, Khách thuê | Chạm vào thông báo không điều hướng trực tiếp tại SCR-50 |
| SCR-52 | Tạo Thông báo chung | Trang độc lập | Soạn tiêu đề, nội dung và chọn người nhận (toàn bộ khách đang thuê hoặc theo phòng) thuộc nhà trọ đang làm việc. | Chủ trọ | Nút "Tạo thông báo" tại SCR-50 hoặc SCR-07 |

### Nhóm G: Không gian dành riêng cho Khách thuê

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-53 | Trang chủ Khách thuê | Trang độc lập | Tóm tắt phòng đang thuê, thông tin liên hệ & nút gọi nhanh Chủ trọ, phiếu báo phí mới nhất, số còn thiếu và lối tắt thanh toán/báo sự cố/gửi chỉ số điện nước/hợp đồng (kèm bộ chọn hợp đồng khi có nhiều hợp đồng và đồng bộ tên nhà trọ trên Topbar). | Khách thuê | Tab "Trang chủ" trên Bottom Bar Khách thuê |
| SCR-54 | Danh sách Phiếu báo phí (Khách thuê) | Trang độc lập | Xem danh sách phiếu báo phí định kỳ, phiếu thanh lý, công nợ và trạng thái thanh toán của hợp đồng. | Khách thuê | Tab "Phiếu phí" trên Bottom Bar Khách thuê |
| SCR-55 | Chi tiết Phiếu báo phí / Thanh lý (Khách thuê) | Trang độc lập | Xem chi tiết khoản phí, chỉ số & ảnh công tơ, hạn thanh toán, dấu "Đã điều chỉnh", số phải trả/đã trả/còn thiếu và bắt đầu thanh toán. | Khách thuê | Chọn phiếu tại SCR-53, SCR-54 hoặc từ SCR-50 |
| SCR-56 | Thanh toán VietQR | Trang độc lập | Hiển thị mã VietQR điền sẵn tài khoản nhận, số còn thiếu hiện tại và mã tham chiếu cố định của phiếu kèm nút Lưu ảnh QR / Chia sẻ mã QR (Chủ trọ xem/gửi cho khách; Khách thuê có thêm nút báo `"Tôi đã chuyển khoản"`). Mã không hết hạn, không được lưu, xem mã không làm giảm công nợ. | Chủ trọ, Khách thuê | Nút "Xem / Chia sẻ mã VietQR" tại SCR-34 hoặc "Thanh toán" tại SCR-55 / SCR-53 |
| SCR-57 | Báo đã chuyển khoản | Popup | Nhập số tiền đã chuyển và đính kèm hình ảnh chứng từ, gửi báo "Tôi đã chuyển" để Chủ trọ xác nhận. | Khách thuê | Nút "Tôi đã chuyển" tại SCR-56 hoặc SCR-55 |
| SCR-58 | Danh sách Sự cố (Khách thuê) | Trang độc lập | Theo dõi danh sách và trạng thái các sự cố thuộc phòng đang thuê. | Khách thuê | Tab "Sự cố" trên Bottom Bar Khách thuê |
| SCR-59 | Chi tiết Sự cố (Khách thuê) | Trang độc lập | Xem nguyên nhân, kết quả xử lý, chi phí/bên chịu; hủy yêu cầu khi còn trạng thái Mới. Không xác nhận hay phản hồi trên ứng dụng. | Khách thuê | Chọn sự cố tại SCR-58 hoặc từ SCR-50 |
| SCR-60 | Thông tin Phòng, Hợp đồng & Bàn giao (Khách thuê) | Trang độc lập | Tra cứu hợp đồng (đang hiệu lực và đã thanh lý, kể cả hợp đồng không thời hạn), liên hệ/gọi nhanh Chủ trọ, danh sách thành viên (ẩn thông tin nhạy cảm người khác), tự gửi chỉ số điện nước kèm ảnh chờ duyệt, gửi hoặc hủy yêu cầu thêm/sửa thành viên chờ duyệt, dịch vụ, tiền cọc, biên bản bàn giao, lịch sử chỉ số công tơ (kèm trạng thái duyệt, ẩn chỉ số `TRA_PHONG` của thanh lý nháp) và báo trả / tự hủy yêu cầu trả phòng trước khi Chủ trọ xác nhận ngày chấm dứt (chỉ dành cho người đứng tên hợp đồng). | Khách thuê | Mục "Hợp đồng & Phòng" tại SCR-07 hoặc thẻ/lối tắt tại SCR-53 |
| SCR-61 | Gửi yêu cầu trả phòng | Popup | Nhập ngày dự kiến trả phòng ($\ge$ ngày hiện tại) và gửi yêu cầu cho Chủ trọ (chỉ người đứng tên hợp đồng). | Khách thuê (Người đứng tên) | Nút "Báo trả phòng" tại SCR-60 |

### Nhóm H: Màn hình tiện ích & Hệ thống bắt buộc

| Mã màn hình | Tên màn hình | Loại hiển thị | Mục đích chính | Vai trò được truy cập | Điểm truy cập |
| --- | --- | --- | --- | --- | --- |
| SCR-62 | Nhật ký thay đổi (Audit Log) | Popup | Hiển thị lịch sử chỉnh sửa (người thực hiện, thời điểm, giá trị trước/sau, lý do) của phiếu báo phí đã điều chỉnh, hợp đồng hoặc chỉ số. | Chủ trọ, Khách thuê (chỉ lịch sử phiếu) | Nút xem lịch sử tại SCR-34, SCR-55 (phiếu Đã điều chỉnh), SCR-27, SCR-32 |
| SCR-63 | Xem ảnh toàn màn hình | Popup | Phóng to và duyệt các hình ảnh chứng từ hợp đồng, bàn giao, công tơ điện nước, sự cố và biên lai chuyển khoản. | Chủ trọ, Khách thuê | Chạm vào bất kỳ ảnh đính kèm nào trên các màn hình chi tiết |
| SCR-64 | Lỗi phân quyền / Không khả dụng | Nhúng nội tuyến / Fallback (`+not-found`) | Thông báo khi người dùng mở liên kết cũ đến dữ liệu đã bị hủy hoặc không còn quyền truy cập (`AccessUnavailableView` / `+not-found`) mà không làm gián đoạn ứng dụng. | Chủ trọ, Khách thuê | Mở deep-link từ thông báo hoặc truy cập dữ liệu trái quyền |
| SCR-65 | Cảnh báo quyền thiết bị & Lỗi kết nối | Popup | Thông báo mất kết nối mạng kèm nút thử lại hoặc nhắc cấp quyền Máy ảnh/Thư viện ảnh khi đính kèm ảnh. | Tất cả | Tự động kích hoạt khi lỗi mạng hoặc từ chối quyền thiết bị |