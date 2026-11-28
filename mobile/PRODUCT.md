# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users
- **Chủ trọ**: cá nhân tự quản lý một hoặc nhiều nhà trọ quy mô nhỏ, không có nhân viên. Dùng điện thoại để cập nhật phòng, hợp đồng, chỉ số điện nước, phiếu báo phí, thu tiền và xử lý sự cố, thường giữa lúc làm việc khác hoặc đang đi kiểm tra phòng.
- **Khách thuê**: người thuê phòng có số điện thoại và tài khoản. Xem phiếu báo phí còn thiếu, thanh toán bằng mã VietQR, gửi sự cố, đọc thông báo và xem thông tin hợp đồng.
- Một tài khoản có thể vừa là Chủ trọ vừa là Khách thuê và đổi giao diện bằng nút "Chuyển vai trò" ở mục "Tôi". Người cư trú không có số điện thoại không đăng nhập.

## Product Purpose
Số hóa việc quản lý nhà trọ quy mô nhỏ thay cho sổ tay, bảng tính và tin nhắn: phòng, hợp đồng, chỉ số điện nước, tính phí và phiếu báo phí, thanh toán và công nợ, sự cố, trả phòng và thanh lý, thu chi và thống kê, thông báo. Thành công là Chủ trọ biết rõ ai còn nợ bao nhiêu và Khách thuê biết phải trả gì, trả như thế nào. Đây là luận văn tốt nghiệp (Đại học Công nghệ Sài Gòn), nguồn sự thật là `docs/SPEC_LUAN_VAN.md`.

## Positioning
Ứng dụng không giữ tiền: Khách thuê chuyển khoản trực tiếp vào tài khoản của Chủ trọ qua mã VietQR có mã tham chiếu cố định theo từng phiếu, và hệ thống đối chiếu giao dịch (tự động khi Chủ trọ kết nối dịch vụ thông báo biến động số dư, thủ công khi chưa kết nối). Không ví điện tử, không trung gian thanh toán.

## Operating Context
- Làm việc trên điện thoại, một tay, ngắt quãng. Số tiền phải đọc nhanh, phân biệt rõ số phải trả, số đã trả và số còn thiếu.
- Tiền Việt Nam đồng, không có phần lẻ; ngày giờ theo múi giờ Việt Nam.
- Ảnh công tơ, chứng từ chuyển khoản, ảnh hợp đồng và ảnh sự cố được chụp hoặc chọn từ thư viện ngay trong ứng dụng.
- Trạng thái phòng, phiếu và giao dịch thể hiện bằng nhãn chữ, không chỉ bằng màu.

## Capabilities and Constraints
- Giao diện hoàn toàn bằng tiếng Việt có dấu.
- Hai bottom bar riêng cho Chủ trọ và Khách thuê; Chủ trọ có từ hai nhà trọ trở lên có ô chọn nhà trọ đang làm việc.
- Danh sách màn hình nằm ở `docs/SCREEN_INVENTORY.md` (SCR-01 đến SCR-65). Mỗi màn hình phục vụ một nhiệm vụ chính.
- Công nghệ: Expo + React Native + Expo Router (xem `mobile/AGENTS.md`); một thiết kế dùng chung cho Android và iOS, vẫn tôn trọng thói quen điều hướng của từng hệ điều hành.
- Ngoài phạm vi: nhân viên, quảng cáo hay tìm phòng, đặt phòng trực tuyến, ký điện tử, hóa đơn điện tử, ví điện tử, phạt chậm trả tự động (xem mục 1.3.2 của đặc tả).

## Brand Commitments
Chưa có tên thương hiệu, logo hay bộ nhận diện nào được chốt. Chủ dự án không có yêu cầu thẩm mỹ riêng và sẽ duyệt kết quả khi thấy ổn; mọi lựa chọn hình ảnh là quyết định mở, quyết ở bước thiết kế.

## Evidence on Hand
Chưa có khách hàng thật, lời chứng thực, số liệu sử dụng hay ảnh thật. Mọi dữ liệu hiển thị khi thiết kế (tên người, số tiền, địa chỉ) là dữ liệu mẫu và phải được ghi rõ là dữ liệu thử; không bịa lời chứng thực hoặc con số thống kê.

## Product Principles
1. Tiền rõ ràng trước hết: mọi màn hình có số tiền đều cho thấy phải trả, đã trả, còn thiếu.
2. Một màn hình, một nhiệm vụ chính; thao tác thường dùng đạt được bằng vài chạm.
3. Không giả vờ làm thay ngân hàng: ứng dụng chỉ hiển thị mã VietQR và ghi nhận khi được xác nhận.
4. Không bao giờ để người dùng đoán trạng thái: nhãn chữ rõ ràng, thông báo lỗi tiếng Việt nói thẳng cách khắc phục.
5. Hiển thị chỉ đúng dữ liệu người dùng có quyền xem.

## Accessibility & Inclusion
Người dùng gồm chủ trọ và khách thuê mọi lứa tuổi, nhiều người không rành công nghệ: chữ đủ lớn, vùng chạm lớn, độ tương phản tốt, không dùng màu làm tín hiệu duy nhất.
