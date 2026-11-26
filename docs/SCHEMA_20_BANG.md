<!-- File sinh tự động từ docs/SPEC_LUAN_VAN.md mục 3.1.3 bằng scripts/extract-schema.mjs — không sửa tay. -->

# Mô hình dữ liệu vật lý — 20 bảng

Mô hình dữ liệu mức vật lý mô tả chi tiết 20 bảng được cài đặt trên hệ
quản trị cơ sở dữ liệu MySQL thông qua Prisma ORM. Trong các bảng dưới
đây, cột K đánh dấu khóa chính, U đánh dấu giá trị không trùng, M đánh
dấu thuộc tính bắt buộc và F đánh dấu khóa ngoại. Kiểu ENUM liệt kê các
giá trị hợp lệ của thuộc tính trạng thái hoặc phân loại; kiểu JSON lưu
dữ liệu có cấu trúc không cần truy vấn riêng. Số tiền được lưu bằng kiểu
DECIMAL(15,0) theo đơn vị đồng vì tiền Việt Nam không có phần lẻ. Hình
ảnh được lưu thành tệp trên máy chủ, cơ sở dữ liệu chỉ lưu đường dẫn đến
tệp.

## TAIKHOAN

Mô tả: Bảng TAIKHOAN lưu tài khoản đăng nhập của Chủ trọ và Khách thuê.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maTaiKhoan | INT | x | x | x |  | Mã tài khoản, tự tăng |
| soDienThoai | VARCHAR(15) |  | x | x |  | Số điện thoại đăng nhập, không trùng giữa các tài khoản |
| matKhau | VARCHAR(255) |  |  | x |  | Mật khẩu đã băm, không lưu dạng gốc |
| hoTen | VARCHAR(100) |  |  | x |  | Họ tên người dùng |
| laChuTro | BOOLEAN |  |  | x |  | Tài khoản có vai trò Chủ trọ; vai trò Khách thuê được xác định khi tài khoản là thành viên của hợp đồng |
| daXacMinhSoDienThoai | BOOLEAN |  |  | x |  | Số điện thoại đã được xác minh bằng mã OTP hay chưa |
| maThietBiNhanThongBao | VARCHAR(255) |  |  |  |  | Mã thiết bị để gửi thông báo đẩy; rỗng nếu chưa cấp quyền |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

## NHATRO

Mô tả: Bảng NHATRO lưu thông tin nhà trọ của Chủ trọ, gồm thiết lập lập phiếu báo phí và tài khoản ngân hàng nhận tiền riêng của từng nhà trọ.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maNhaTro | INT | x | x | x |  | Mã nhà trọ, tự tăng |
| maTaiKhoan | INT |  |  | x | x | Tài khoản Chủ trọ sở hữu nhà trọ |
| tenNhaTro | VARCHAR(100) |  |  | x |  | Tên nhà trọ |
| diaChi | VARCHAR(255) |  |  | x |  | Địa chỉ nhà trọ |
| ngayLapPhieu | TINYINT |  |  | x |  | Ngày trong tháng dự kiến lập phiếu báo phí, từ 1 đến 28 |
| soNgayHanThanhToan | INT |  |  | x |  | Số ngày cho phép thanh toán tính từ ngày phát hành phiếu |
| maNganHang | VARCHAR(20) |  |  |  |  | Mã ngân hàng nhận tiền theo chuẩn VietQR; rỗng nếu chưa thiết lập |
| soTaiKhoan | VARCHAR(30) |  |  |  |  | Số tài khoản nhận tiền |
| tenChuTaiKhoan | VARCHAR(100) |  |  |  |  | Tên chủ tài khoản nhận tiền |
| khoaXacThucWebhook | VARCHAR(255) |  |  |  |  | Khóa kiểm tra thông báo biến động số dư; rỗng nếu chưa kết nối |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

## PHONG

Mô tả: Bảng PHONG lưu thông tin và trạng thái của từng phòng trong nhà trọ.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maPhong | INT | x | x | x |  | Mã phòng, tự tăng |
| maNhaTro | INT |  |  | x | x | Nhà trọ chứa phòng |
| tenPhong | VARCHAR(50) |  |  | x |  | Tên hoặc số phòng |
| khuDay | VARCHAR(50) |  |  |  |  | Khu hoặc dãy chứa phòng, dùng để sắp xếp và tra cứu |
| dienTich | DECIMAL(6,2) |  |  |  |  | Diện tích phòng, đơn vị m² |
| soNguoiToiDa | INT |  |  | x |  | Số người ở tối đa |
| giaThueNiemYet | DECIMAL(15,0) |  |  | x |  | Giá thuê tháng niêm yết, đơn vị đồng |
| trangThai | ENUM('TRONG', 'DA_GIU_CHO', 'DANG_THUE', 'TAM_NGUNG') |  |  | x |  | Trạng thái: Trống, Đã giữ chỗ, Đang thuê hoặc Tạm ngừng |
| ghiChu | VARCHAR(255) |  |  |  |  | Ghi chú, ví dụ thông tin người giữ chỗ |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

Ràng buộc bổ sung: Duy nhất theo cặp (maNhaTro, tenPhong).

## DICHVU

Mô tả: Bảng DICHVU lưu điện, nước và các dịch vụ khác do Chủ trọ khai báo riêng cho từng nhà trọ, kèm cách tính và đơn giá hiện hành.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maDichVu | INT | x | x | x |  | Mã dịch vụ, tự tăng |
| maNhaTro | INT |  |  | x | x | Nhà trọ khai báo dịch vụ |
| tenDichVu | VARCHAR(100) |  |  | x |  | Tên dịch vụ |
| loaiDichVu | ENUM('DIEN', 'NUOC', 'KHAC') |  |  | x |  | Loại: Điện, Nước hoặc Khác |
| cachTinh | ENUM('THEO_CHI_SO', 'THEO_SO_SUAT', 'CO_DINH_THANG') |  |  | x |  | Cách tính: theo chỉ số công tơ, theo số suất hoặc cố định mỗi tháng |
| donViTinh | VARCHAR(30) |  |  | x |  | Đơn vị tính, ví dụ kWh, m³, người, xe |
| donGia | DECIMAL(15,0) |  |  | x |  | Đơn giá hiện hành, đơn vị đồng |
| trangThai | ENUM('DANG_DUNG', 'NGUNG') |  |  | x |  | Đang dùng hoặc Ngừng; dịch vụ đã từng dùng không bị xóa mà chuyển sang Ngừng |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

Ràng buộc bổ sung: Duy nhất theo cặp (maNhaTro, tenDichVu).

## HOPDONG

Mô tả: Bảng HOPDONG lưu hợp đồng thuê phòng, gồm thời hạn, giá thuê, tiền cọc, điều khoản khác và thông tin bàn giao khi nhận và trả phòng.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maHopDong | INT | x | x | x |  | Mã hợp đồng, tự tăng |
| maPhong | INT |  |  | x | x | Phòng được thuê |
| ngayBatDau | DATE |  |  | x |  | Ngày bắt đầu thuê |
| ngayKetThuc | DATE |  |  | x |  | Ngày kết thúc theo hợp đồng |
| giaThue | DECIMAL(15,0) |  |  | x |  | Giá thuê tháng đã thỏa thuận, đơn vị đồng |
| tienCoc | DECIMAL(15,0) |  |  | x |  | Tiền cọc bảo đảm, đơn vị đồng |
| ngayNhanCoc | DATE |  |  |  |  | Ngày Chủ trọ nhận tiền cọc |
| congNoDauKy | DECIMAL(15,0) |  |  | x |  | Công nợ còn lại trước khi dùng ứng dụng; mặc định 0 |
| dieuKhoanKhac | TEXT |  |  |  |  | Các điều khoản khác của hợp đồng |
| ngayBanGiaoNhan | DATE |  |  |  |  | Ngày bàn giao khi nhận phòng |
| ghiChuBanGiaoNhan | TEXT |  |  |  |  | Hiện trạng, tài sản và chìa khóa khi nhận phòng |
| ngayChamDut | DATE |  |  |  |  | Ngày chấm dứt hợp đồng, cũng là ngày thanh lý; Khách thuê đề nghị, Chủ trọ xác nhận hoặc sửa thành ngày hai bên thỏa thuận. Chỉ lập được phiếu thanh lý khi ngày này là ngày hiện tại hoặc đã qua |
| ngayBanGiaoTra | DATE |  |  |  |  | Ngày bàn giao khi trả phòng, ghi khi lập phiếu thanh lý |
| ghiChuBanGiaoTra | TEXT |  |  |  |  | Hiện trạng và hư hỏng khi trả phòng, ghi khi lập phiếu thanh lý |
| trangThai | ENUM('DANG_HIEU_LUC', 'DA_THANH_LY') |  |  | x |  | Trạng thái: Đang hiệu lực hoặc Đã thanh lý |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

## THANHVIENHOPDONG

Mô tả: Bảng THANHVIENHOPDONG lưu những người ở theo hợp đồng, trong đó có đúng một người đứng tên.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maThanhVien | INT | x | x | x |  | Mã thành viên, tự tăng |
| maHopDong | INT |  |  | x | x | Hợp đồng của thành viên |
| maTaiKhoan | INT |  |  |  | x | Tài khoản của thành viên; rỗng nếu thành viên không có số điện thoại |
| hoTen | VARCHAR(100) |  |  | x |  | Họ tên thành viên |
| ngaySinh | DATE |  |  |  |  | Ngày sinh |
| soGiayTo | VARCHAR(20) |  |  |  |  | Số căn cước công dân hoặc hộ chiếu |
| queQuan | VARCHAR(255) |  |  |  |  | Quê quán |
| laNguoiDungTen | BOOLEAN |  |  | x |  | Người đại diện chịu trách nhiệm theo hợp đồng |
| ngayRoi | DATE |  |  |  |  | Ngày thành viên rời hợp đồng; rỗng nếu thành viên còn ở |

Ràng buộc bổ sung: Mỗi hợp đồng có đúng một thành viên có laNguoiDungTen bằng true; ràng buộc được kiểm tra khi lưu hợp đồng.

## DICHVUHOPDONG

Mô tả: Bảng DICHVUHOPDONG lưu các dịch vụ áp dụng cho từng hợp đồng cùng số suất tính phí.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maHopDong | INT | x |  | x | x | Hợp đồng áp dụng dịch vụ |
| maDichVu | INT | x |  | x | x | Dịch vụ được áp dụng |
| soSuat | INT |  |  | x |  | Số người hoặc số lượng tính phí với dịch vụ tính theo số suất; mặc định 1 |

## CHISODIENNUOC

Mô tả: Bảng CHISODIENNUOC lưu các lần ghi chỉ số điện và nước của từng phòng.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maChiSo | INT | x | x | x |  | Mã lần ghi chỉ số, tự tăng |
| maPhong | INT |  |  | x | x | Phòng được ghi chỉ số |
| loaiGhiNhan | ENUM('DINH_KY', 'BAN_DAU', 'TRA_PHONG') |  |  | x |  | Lần ghi: chốt định kỳ cuối mỗi tháng, ban đầu khi lập hợp đồng hoặc khi trả phòng (lập phiếu thanh lý) |
| kyThang | CHAR(7) |  |  |  |  | Kỳ của lần ghi định kỳ, dạng YYYY-MM: chỉ số đọc vào cuối tháng này, dùng tính điện nước của tháng này trên phiếu kỳ kế tiếp; rỗng với lần ghi ban đầu hoặc khi trả phòng |
| ngayGhi | DATE |  |  | x |  | Ngày ghi chỉ số |
| chiSoDien | INT |  |  |  |  | Chỉ số công tơ điện; rỗng nếu điện không tính theo công tơ |
| chiSoNuoc | INT |  |  |  |  | Chỉ số công tơ nước; rỗng nếu nước không tính theo công tơ |
| hinhAnhDien | VARCHAR(255) |  |  |  |  | Đường dẫn ảnh công tơ điện |
| hinhAnhNuoc | VARCHAR(255) |  |  |  |  | Đường dẫn ảnh công tơ nước |
| trangThai | ENUM('NHAP', 'DA_CHOT') |  |  | x |  | Nháp hoặc Đã chốt; chỉ chỉ số đã chốt được dùng để lập phiếu |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |

Ràng buộc bổ sung: Duy nhất theo cặp (maPhong, kyThang) khi kyThang có giá trị, để mỗi phòng chỉ có một lần ghi định kỳ cho mỗi kỳ.

## PHIEUBAOPHI

Mô tả: Bảng PHIEUBAOPHI lưu phiếu báo phí hằng tháng và phiếu thanh lý của hợp đồng.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maPhieu | INT | x | x | x |  | Mã phiếu, tự tăng |
| maHopDong | INT |  |  | x | x | Hợp đồng của phiếu |
| loaiPhieu | ENUM('DINH_KY', 'THANH_LY') |  |  | x |  | Loại: Định kỳ hằng tháng hoặc Thanh lý |
| kyThang | CHAR(7) |  |  | x |  | Kỳ tính phí, dạng YYYY-MM: tháng của tiền phòng và dịch vụ thu trước, điện nước theo công tơ là của tháng liền trước; với phiếu thanh lý là tháng chứa ngày chấm dứt |
| ngayPhatHanh | DATE |  |  |  |  | Ngày phát hành; rỗng khi phiếu còn nháp |
| hanThanhToan | DATE |  |  |  |  | Hạn thanh toán, xác định một lần khi phát hành |
| trangThai | ENUM('NHAP', 'DA_PHAT_HANH', 'DA_CHUYEN_THANH_LY') |  |  | x |  | Nháp, Đã phát hành hoặc Đã chuyển vào thanh lý |
| ghiChu | VARCHAR(255) |  |  |  |  | Ghi chú |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

Ràng buộc bổ sung: Duy nhất theo bộ ba (maHopDong, loaiPhieu, kyThang), để mỗi hợp đồng chỉ có một phiếu mỗi loại cho mỗi kỳ.

## CHITIETPHIEU

Mô tả: Bảng CHITIETPHIEU lưu từng dòng tiền cấu thành phiếu báo phí.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maChiTiet | INT | x | x | x |  | Mã dòng chi tiết, tự tăng |
| maPhieu | INT |  |  | x | x | Phiếu chứa dòng chi tiết |
| maDichVu | INT |  |  |  | x | Dịch vụ của dòng; rỗng với dòng không phải dịch vụ |
| maSuCo | INT |  | x |  | x | Sự cố phát sinh chi phí; rỗng nếu dòng không gắn sự cố |
| loaiKhoan | ENUM('TIEN_PHONG', 'DICH_VU', 'SU_CO', 'CONG_NO_DAU_KY', 'CONG_NO_CU', 'KHAU_TRU_COC', 'DIEU_CHINH') |  |  | x |  | Tiền phòng, dịch vụ, chi phí sự cố, công nợ đầu kỳ, công nợ các kỳ trước, khấu trừ tiền cọc hoặc điều chỉnh |
| noiDung | VARCHAR(255) |  |  | x |  | Diễn giải dòng, ví dụ chỉ số cũ và chỉ số mới |
| soLuong | DECIMAL(10,2) |  |  | x |  | Số lượng tính tiền |
| donGia | DECIMAL(15,0) |  |  | x |  | Đơn giá tại thời điểm lập phiếu, đơn vị đồng |
| soTien | DECIMAL(15,0) |  |  | x |  | Số tiền của dòng; âm với dòng khấu trừ tiền cọc hoặc điều chỉnh giảm |
| lyDoDieuChinh | VARCHAR(255) |  |  |  |  | Lý do khi Chủ trọ thay đổi số tiền mặc định của dòng |

Ràng buộc bổ sung: maSuCo không trùng khi có giá trị, để mỗi sự cố chỉ được tính vào tối đa một dòng phiếu. Phiếu thanh lý có đúng một dòng loaiKhoan là KHAU_TRU_COC; số tiền của dòng này bằng âm tiền cọc đang giữ và không được sửa. Dòng loaiKhoan là DIEU_CHINH (gồm khấu trừ hư hỏng, giữ lại một phần tiền cọc, hoàn tiền cho những ngày không ở) phải có lyDoDieuChinh.

## THANHTOAN

Mô tả: Bảng THANHTOAN lưu các lần thanh toán của phiếu báo phí bằng chuyển khoản VietQR hoặc tiền mặt.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maThanhToan | INT | x | x | x |  | Mã thanh toán, tự tăng |
| maPhieu | INT |  |  | x | x | Phiếu được thanh toán |
| hinhThuc | ENUM('CHUYEN_KHOAN', 'TIEN_MAT') |  |  | x |  | Hình thức: Chuyển khoản hoặc Tiền mặt |
| soTien | DECIMAL(15,0) |  |  | x |  | Số tiền thanh toán, đơn vị đồng |
| maThamChieu | VARCHAR(20) |  | x |  |  | Mã tham chiếu trong nội dung chuyển khoản; rỗng với tiền mặt |
| trangThai | ENUM('CHO_THANH_TOAN', 'CHO_XAC_NHAN', 'DA_XAC_NHAN', 'TU_CHOI', 'HET_HAN') |  |  | x |  | Chờ thanh toán, Chờ xác nhận, Đã xác nhận, Từ chối hoặc Hết hạn |
| thoiDiemTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| thoiDiemHetHan | DATETIME |  |  |  |  | Thời điểm hết hạn mã VietQR, 15 phút sau khi tạo |
| hinhAnhChungTu | VARCHAR(255) |  |  |  |  | Đường dẫn ảnh chứng từ khi Khách thuê báo đã chuyển |
| tenNguoiTra | VARCHAR(100) |  |  |  |  | Tên người trả tiền mặt |
| lyDoTuChoi | VARCHAR(255) |  |  |  |  | Lý do Chủ trọ từ chối báo chuyển khoản |
| thoiDiemXacNhan | DATETIME |  |  |  |  | Thời điểm thanh toán được xác nhận |
| ghiChu | VARCHAR(255) |  |  |  |  | Ghi chú |

## GIAODICHNGANHANG

Mô tả: Bảng GIAODICHNGANHANG lưu giao dịch tiền vào do dịch vụ thông báo biến động số dư gửi về và kết quả đối chiếu.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maGiaoDich | INT | x | x | x |  | Mã giao dịch, tự tăng |
| maNhaTro | INT |  |  | x | x | Nhà trọ sở hữu tài khoản nhận tiền |
| maThanhToan | INT |  | x |  | x | Thanh toán được khớp; rỗng khi chưa khớp |
| maGiaoDichNganHang | VARCHAR(50) |  | x | x |  | Mã giao dịch do dịch vụ cung cấp, dùng để bỏ qua thông báo lặp |
| soTien | DECIMAL(15,0) |  |  | x |  | Số tiền nhận được, đơn vị đồng |
| thoiDiemGiaoDich | DATETIME |  |  | x |  | Thời điểm ngân hàng ghi nhận giao dịch |
| noiDungChuyenKhoan | VARCHAR(255) |  |  | x |  | Nội dung chuyển khoản |
| trangThaiDoiChieu | ENUM('DA_KHOP', 'CAN_DOI_CHIEU', 'KHONG_GHI_NHAN') |  |  | x |  | Đã khớp; Cần đối chiếu (có mã tham chiếu nhưng không tự khớp được); Không ghi nhận (không chứa mã tham chiếu của ứng dụng, hoặc Chủ trọ xác định không phải tiền thuê) |
| lyDo | VARCHAR(255) |  |  |  |  | Nguyên nhân chưa khớp hoặc lý do không ghi nhận |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |

Ràng buộc bổ sung: maThanhToan không trùng khi có giá trị, để mỗi giao dịch khớp với tối đa một thanh toán và ngược lại.

## SUCO

Mô tả: Bảng SUCO lưu yêu cầu sự cố, kết quả xử lý, chi phí và bên chịu chi phí.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maSuCo | INT | x | x | x |  | Mã sự cố, tự tăng |
| maPhong | INT |  |  | x | x | Phòng xảy ra sự cố |
| maTaiKhoan | INT |  |  | x | x | Người báo sự cố, là Khách thuê hoặc Chủ trọ |
| moTa | TEXT |  |  | x |  | Mô tả sự cố |
| trangThai | ENUM('MOI', 'DANG_XU_LY', 'CHO_KHACH_XAC_NHAN', 'HOAN_TAT') |  |  | x |  | Mới, Đang xử lý, Chờ khách xác nhận hoặc Hoàn tất |
| nguyenNhan | TEXT |  |  |  |  | Nguyên nhân do Chủ trọ cập nhật |
| ketQua | TEXT |  |  |  |  | Kết quả xử lý |
| chiPhi | DECIMAL(15,0) |  |  |  |  | Chi phí sửa chữa, đơn vị đồng; rỗng nếu không phát sinh |
| benChiuChiPhi | ENUM('CHU_TRO', 'KHACH_THUE') |  |  |  |  | Bên chịu chi phí: Chủ trọ hoặc Khách thuê |
| phanHoi | TEXT |  |  |  |  | Phản hồi gần nhất của Khách thuê |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |
| ngayCapNhat | DATETIME |  |  | x |  | Thời điểm cập nhật gần nhất |

Ràng buộc bổ sung: Khi benChiuChiPhi là KHACH_THUE, ngày tạo sự cố phải nằm trong thời gian hợp đồng của phòng và hợp đồng đó chưa thanh lý; điều kiện được kiểm tra khi lưu. Chủ trọ chỉ được chuyển sự cố từ trạng thái CHO_KHACH_XAC_NHAN sang HOAN_TAT khi Khách thuê đã xác nhận, hoặc khi đã quá 7 ngày kể từ ngayCapNhat mà Khách thuê chưa phản hồi.

## KHOANTHUCHI

Mô tả: Bảng KHOANTHUCHI lưu các khoản thu, chi khác của nhà trọ do Chủ trọ tự ghi nhận.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maKhoanThuChi | INT | x | x | x |  | Mã khoản thu chi, tự tăng |
| maNhaTro | INT |  |  | x | x | Nhà trọ ghi nhận khoản thu chi |
| loai | ENUM('THU', 'CHI') |  |  | x |  | Loại: Thu hoặc Chi |
| noiDung | VARCHAR(255) |  |  | x |  | Nội dung khoản thu chi |
| soTien | DECIMAL(15,0) |  |  | x |  | Số tiền, đơn vị đồng |
| ngayPhatSinh | DATE |  |  | x |  | Ngày phát sinh |
| ghiChu | VARCHAR(255) |  |  |  |  | Ghi chú |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |

## THONGBAO

Mô tả: Bảng THONGBAO lưu nội dung thông báo của nhà trọ, gồm thông báo chung và thông báo do hệ thống tự gửi.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maThongBao | INT | x | x | x |  | Mã thông báo, tự tăng |
| maNhaTro | INT |  |  | x | x | Nhà trọ gửi thông báo |
| loaiThongBao | ENUM('CHUNG', 'PHIEU_BAO_PHI', 'THANH_TOAN', 'SU_CO', 'HOP_DONG', 'NHAC_NO') |  |  | x |  | Loại: Chung, Phiếu báo phí, Thanh toán, Sự cố, Hợp đồng hoặc Nhắc nợ |
| tieuDe | VARCHAR(150) |  |  | x |  | Tiêu đề thông báo |
| noiDung | TEXT |  |  | x |  | Nội dung thông báo |
| maDoiTuong | INT |  |  |  |  | Mã phiếu, sự cố hoặc hợp đồng liên quan theo loại thông báo; rỗng với thông báo chung |
| thoiDiemGui | DATETIME |  |  | x |  | Thời điểm gửi |

## THONGBAONGUOINHAN

Mô tả: Bảng THONGBAONGUOINHAN lưu người nhận của từng thông báo và trạng thái đã đọc.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maThongBao | INT | x |  | x | x | Thông báo được gửi |
| maTaiKhoan | INT | x |  | x | x | Tài khoản nhận thông báo |
| daDoc | BOOLEAN |  |  | x |  | Đã đọc hay chưa |
| thoiDiemDoc | DATETIME |  |  |  |  | Thời điểm đọc |

## HINHANHHOPDONG

Mô tả: Bảng HINHANHHOPDONG lưu ảnh chứng từ hợp đồng đã ký và ảnh bàn giao khi nhận, trả phòng.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maHinhAnh | INT | x | x | x |  | Mã hình ảnh, tự tăng |
| maHopDong | INT |  |  | x | x | Hợp đồng của hình ảnh |
| loaiHinhAnh | ENUM('CHUNG_TU', 'BAN_GIAO_NHAN', 'BAN_GIAO_TRA') |  |  | x |  | Loại: Chứng từ hợp đồng, Bàn giao khi nhận phòng hoặc Bàn giao khi trả phòng |
| duongDan | VARCHAR(255) |  |  | x |  | Đường dẫn tệp ảnh trên máy chủ |

## HINHANHSUCO

Mô tả: Bảng HINHANHSUCO lưu ảnh đính kèm yêu cầu sự cố.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maHinhAnh | INT | x | x | x |  | Mã hình ảnh, tự tăng |
| maSuCo | INT |  |  | x | x | Sự cố của hình ảnh |
| duongDan | VARCHAR(255) |  |  | x |  | Đường dẫn tệp ảnh trên máy chủ |

## MAOTP

Mô tả: Bảng MAOTP lưu mã OTP đã gửi để đăng ký, xác minh số điện thoại và khôi phục mật khẩu; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maOTP | INT | x | x | x |  | Mã bản ghi OTP, tự tăng |
| soDienThoai | VARCHAR(15) |  |  | x |  | Số điện thoại nhận mã |
| maBam | VARCHAR(255) |  |  | x |  | Mã OTP đã băm, không lưu dạng gốc |
| mucDich | ENUM('DANG_KY', 'XAC_MINH', 'QUEN_MAT_KHAU') |  |  | x |  | Mục đích: Đăng ký, Xác minh số điện thoại ở lần đăng nhập đầu hoặc Quên mật khẩu |
| thoiDiemHetHan | DATETIME |  |  | x |  | Thời điểm mã hết hạn |
| soLanNhapSai | INT |  |  | x |  | Số lần nhập sai; quá giới hạn thì mã bị vô hiệu |
| daSuDung | BOOLEAN |  |  | x |  | Mã đã được dùng hay chưa |
| ngayTao | DATETIME |  |  | x |  | Thời điểm tạo bản ghi |

## NHATKYTHAYDOI

Mô tả: Bảng NHATKYTHAYDOI lưu vết các lần sửa chỉ số đã chốt, đơn giá dịch vụ, phiếu báo phí đã phát hành và hợp đồng; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.

| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |
| --- | --- | --- | --- | --- | --- | --- |
| maNhatKy | INT | x | x | x |  | Mã bản ghi nhật ký, tự tăng |
| maTaiKhoan | INT |  |  | x | x | Tài khoản thực hiện thay đổi |
| loaiDoiTuong | ENUM('CHI_SO', 'DICH_VU', 'PHIEU_BAO_PHI', 'HOP_DONG') |  |  | x |  | Đối tượng bị sửa: Chỉ số điện nước, Dịch vụ, Phiếu báo phí hoặc Hợp đồng |
| maDoiTuong | INT |  |  | x |  | Mã của đối tượng bị sửa; tùy loại mà là mã chỉ số, dịch vụ, phiếu hoặc hợp đồng |
| duLieuTruoc | JSON |  |  | x |  | Giá trị trước khi sửa, lưu dạng JSON |
| duLieuSau | JSON |  |  | x |  | Giá trị sau khi sửa, lưu dạng JSON |
| lyDo | VARCHAR(255) |  |  |  |  | Lý do sửa; rỗng nếu không bắt buộc |
| ngayTao | DATETIME |  |  | x |  | Thời điểm sửa |
