# Lộ Trình Test 1 Đường Thẳng — Bao Phủ 100% Toàn Bộ Kịch Bản Nhánh Rẽ (`A1` → `M4`)

> **Điểm sướng nhất của file này:**
> - Toàn bộ kịch bản nhánh rẽ (đầy đủ **64 mã từ `A1` đến `M4`** trên 13 module) đã được sắp xếp thành **1 đường thẳng duy nhất gồm 31 bước nối tiếp nhau theo đúng trình tự màn hình trên app**.
> - Bạn **chỉ cần chạy lệnh nạp dữ liệu mẫu ĐÚNG 1 LẦN ở đầu**, đi từ Bước 1 tới Bước 31 là xong sạch — **KHÔNG cần xóa / nạp lại giữa chừng**, vì mọi bước phá/xóa dữ liệu (thanh lý, xóa dịch vụ, xóa phòng, xóa nhà, xóa tài khoản) đều đã được đẩy xuống cuối cùng và không đụng chạm nhau!
> - Mật khẩu chung mọi tài khoản QA: **`123123123`**.

---

## Bước 0 — Chuẩn bị (Chỉ làm 1 lần duy nhất)
1. Đảm bảo Docker MySQL, Backend (`localhost:3000`) và Frontend (điện thoại Expo Go + trình duyệt Web) đều đang chạy.
2. Mở Terminal tại `E:\quan-ly-nha-tro` chạy đúng 1 lệnh:
   ```powershell
   npm run qa --workspace backend -- seed --fresh --yes
   ```
3. Mở sẵn 2 máy (hoặc 1 điện thoại + 1 cửa sổ trình duyệt ẩn danh):
   - **Điện thoại:** thao tác vai **Chủ trọ** (và tài khoản mới).
   - **Trình duyệt Web:** thao tác vai **Khách thuê**.

---

## CHẶNG 1 — Đăng ký, OTP, Hồ sơ, Ngân hàng, Webhook & Xóa tài khoản mới (`A1, A3, A4, A5, A6, A7, B2`)

*(Làm trọn vòng trên 1 tài khoản thử mới `0988000010` để test sạch mọi nhánh đăng ký/OTP/chưa có nhà trọ trước khi vào dữ liệu QA chính.)*

### Bước 1 — Đăng ký trùng SĐT (`A1`)
- Vào màn **Đăng ký tài khoản Chủ trọ**, nhập SĐT **`0988000001`** (đã tồn tại) → bấm đăng ký.
- **Đạt khi:** Báo lỗi SĐT đã là Chủ trọ và nhắc chuyển sang Đăng nhập.

### Bước 2 — Đăng ký đúng + đủ 4 ngoại lệ OTP (`A3`)
- Vẫn ở màn Đăng ký, đổi sang SĐT mới **`0988000010`**, Tên `Chủ Trọ Mới`, MK `123123123` → gửi OTP.
- Thử lần lượt ngay trên màn OTP:
  1. Bấm **Gửi lại mã** ngay khi chưa hết 60 giây → **Đạt khi:** báo gửi quá nhanh.
  2. Nhập sai mã OTP **5–6 lần** liên tiếp → **Đạt khi:** chỉ báo mã OTP chưa đúng, **không bị khóa hay vô hiệu mã** (vẫn được nhập thử lại thoải mái trong thời hạn 5 phút).
  3. Chạy lệnh làm hết hạn mã hiện tại trên Terminal:
     ```powershell
     npm run qa --workspace backend -- expire-otp 0988000010
     ```
     rồi nhập lại mã vừa nhận → **Đạt khi:** báo **mã OTP đã hết hạn** (vẫn giữ ở màn OTP, không văng ra ngoài).
  4. Đợi đủ 60 giây bấm **Gửi lại mã**, xem mã 6 số mới ở `[DEV SMS]` trên Terminal backend và nhập đúng → **Đạt khi:** vào app thành công.

### Bước 3 — Luồng "Chưa có nhà trọ" (`B2` nhánh Để sau)
- App gợi ý tạo nhà trọ đầu tiên → bấm **Để sau**.
- Lướt nhanh qua các mục **Thống kê**, **Sự cố**, **Tôi → Thu chi**, **Chuông thông báo → Đã gửi**.
- **Đạt khi:** Tất cả đều hiện trạng thái trống lịch sự kèm nút **Tạo nhà trọ** đồng bộ.

### Bước 4 — Ngân hàng & 3 nhánh Webhook (`A6`)
- Vào **Tôi → Kết nối biến động số dư** trước khi cài ngân hàng → **Đạt khi:** app nhắc phải thiết lập Tài khoản nhận tiền trước.
- Vào **Tôi → Tài khoản nhận tiền** (nhập MK `123123123`), chọn 1 ngân hàng (thử gõ `mb` thấy `MBBank` lên đầu), nhập STK, nhập tên có dấu thấy tự bỏ dấu + viết hoa → đối chiếu → Lưu.
- Vào **Tôi → Kết nối biến động số dư** → tạo kết nối (ghi nhớ **URL Webhook** — thường là `/api/webhooks/bank/10` — và **API Key cũ**) → bấm **Tạo lại khóa** → dùng mẫu PowerShell cuối file (thay đúng URL `/api/webhooks/bank/10` của tài khoản này) bắn thử webhook bằng khóa cũ (**đạt khi trả `401`**) → bấm **Ngắt kết nối** → bắn thử bằng khóa mới (**đạt khi trả `401`**).

### Bước 5 — Hồ sơ & Đổi mật khẩu (`A5`)
- Vào **Tôi → Hồ sơ**: thấy SĐT không cho sửa; bấm bút chì đổi họ tên thành `Chủ Trọ Mới 2` → Lưu (**đạt khi đổi ngay**).
- Vào **Đổi mật khẩu**: thử nhập sai mật khẩu hiện tại (**đạt khi báo lỗi**), sau đó nhập đúng `123123123` đổi sang `123123124` → Lưu thành công.

### Bước 6 — SĐT chưa đăng ký, Sai mật khẩu nhiều lần & Quên mật khẩu (`A4`)
- Đăng xuất `0988000010`.
- Ở màn Đăng nhập thử nhập SĐT chưa đăng ký **`0988999999`** → **Đạt khi:** báo rõ `"Số điện thoại này chưa được đăng ký tài khoản."`
- Nhập lại `0988000010` với mật khẩu sai **6–7 lần liên tiếp** → **Đạt khi:** chỉ báo sai mật khẩu, **KHÔNG bị khóa 15 phút**.
- Bấm **Quên mật khẩu**, nhập `0988000010`, nhập OTP từ `[DEV SMS]` đặt lại về `123123123` → đăng nhập lại bằng `123123123` thành công.

### Bước 7 — Xóa hẳn tài khoản thuần Chủ trọ (`A7` nhánh 3)
- Đang ở `0988000010` (không có phòng đang thuê/giữ chỗ) → vào **Tôi → Xóa tài khoản** → xác thực MK `123123123` → xác nhận xóa.
- **Đạt khi:** Xóa hẳn tài khoản, tự đẩy về màn chào `SCR-02`; đăng nhập lại `0988000010` báo `"Số điện thoại này chưa được đăng ký tài khoản."`.

---

## CHẶNG 2 — Nhà trọ, Phòng & Dịch vụ (`B1, B2, B3, C1..C6, D1..D3`)

*(Từ đây đăng nhập tài khoản **Chủ trọ QA: `0988000001` / `123123123`** trên điện thoại.)*

### Bước 8 — Đa nhà trọ, Trùng tên nhà & Đổi hạn thanh toán (`B1, B2, B3`)
1. Trên Topbar bấm đổi qua lại **`Khu Trọ QA Chính`** ↔ **`Khu Trọ Phụ QA`** (`B1`) → **Đạt khi:** phòng, dịch vụ, thu phí, sự cố đổi sạch theo từng nhà không lóe dữ liệu cũ.
2. Vào **Quản lý & thêm nhà trọ** thử tạo nhà trọ trùng tên `Khu Trọ QA Chính` (`B2`) → **Đạt khi:** báo lỗi trùng tên.
3. Vào sửa `Khu Trọ QA Chính` đổi `Số ngày hạn thanh toán` từ `5` sang `7` (`B3`) → vào `Thu phí → Phiếu phí` kiểm tra phiếu cũ của `P102` vẫn giữ nguyên hạn cũ không bị đổi theo *(xong chỉnh lại `5` nếu muốn)*.

### Bước 9 — Danh sách phòng, Tìm kiếm, Trạng thái, Thêm & Đổi tên dãy (`C1, C2, C3, C4, C5`)
Mở **Danh sách phòng** của `Khu Trọ QA Chính`:
1. **`C2`:** Gõ ô tìm kiếm không dấu `binh` → ra đúng `P102` (`Nguyễn Thị Bình`); xóa tìm kiếm thấy nhóm `Tầng trệt` luôn xếp trên `Tầng 1`, thử bấm thu gọn/mở rộng tầng.
2. **`C4`:** Mở phòng trống **`P109`** → bấm **Giữ chỗ** (nhập ghi chú) → bấm **Sửa ghi chú giữ chỗ** → bấm **Bỏ giữ chỗ** về Trống → chuyển **Tạm ngừng** (thấy ẩn/chặn nút Lập hợp đồng) → mở lại về **Trống**.
3. **`C5`:** Mở **`P101`** (đang thuê) → **Sửa phòng** đổi giá niêm yết thành `2.500 đ` → vào chi tiết hợp đồng `P101` kiểm tra giá thuê hợp đồng vẫn là `2.000 đ`.
4. **`C1`:** Bấm **+ Thêm phòng** → chọn `Dãy A → Tầng 1` thấy app tự gợi ý tên phòng kế tiếp & tự điền diện tích/giá → chuyển sang **Tạo hàng loạt** ở `+ Dãy mới` tên `Dãy T`, tiền tố `T`, số lượng `3` (có thể thử bấm **`+ Thêm tầng nữa`** để xem đánh số phòng tăng liên tục qua các tầng) → tạo ra `T01, T02, T03`. *(Thử tạo trùng `T01` hoặc trùng tên dãy chuẩn hóa hoa/thường thấy chặn rollback cả lô).*
5. **`C3`:** Lọc vào `Dãy T`, bấm **Đổi tên / quản lý "Dãy T"** → đổi tên dãy thành `Khu Test` và đổi tiền tố thành `K` → thấy xem trước `K01, K02, K03` → Lưu. *(Nếu vừa tạo thêm tầng phụ trống, có thể thử đổi tên hoặc xóa riêng tầng trống đó ngay trong cùng hộp thoại.)*

### Bước 10 — Điều chỉnh giá thuê hàng loạt (`C6`)
- Ở Danh sách phòng bấm **Điều chỉnh giá**: chọn chế độ **Tăng/giảm** (`+500 đ`), tích chọn `P101` và `P108`, bật **Áp dụng cho hợp đồng đang thuê** (nhập `Lý do điều chỉnh *`, màn hình tự mở phần tiêu đề/nội dung thông báo) → Lưu. *(Nếu tắt **Áp dụng cho hợp đồng đang thuê** thì chỉ đổi giá niêm yết của phòng và không gửi thông báo cho khách).*
- **Đạt khi:** `P101` tăng giá hợp đồng + ghi Nhật ký thay đổi + **tự động gửi thông báo cho khách thuê**; `P108` (đã thanh lý) không bị lỗi. *(Nếu muốn giữ giá `2.000 đ` cho dễ nhẩm, bấm lại chọn **Đặt giá mới** `2.000 đ` cho `P101`).*

### Bước 11 — Ràng buộc Dịch vụ, Nước theo suất & Sửa dịch vụ (`D1, D2, D3`)
1. **`D1`:** Vào **Tôi → Quản lý dịch vụ** (`Khu Trọ QA Chính`), thấy mỗi thẻ dịch vụ chỉ có 2 nút **`Sửa`** và **`Xóa`** (không còn nút Tạm ngừng/Dùng lại); bấm **Thêm dịch vụ** thấy tab Điện & Nước khóa tạo trùng, chỉ cho thêm Dịch vụ khác.
2. **`D3`:** Thử thêm dịch vụ khác tên `"rác , WIFI"` (đạt khi bị chặn trùng từ khóa chuẩn hóa với `Wifi + Rác`). Sau đó chạm sửa `Wifi + Rác` → thử đổi nhẹ tên hoặc đơn giá (khi đổi đơn giá/cách tính sẽ bắt buộc nhập **Lý do**) hoặc tích chọn phòng trong danh sách phòng đang thuê → Lưu (**đạt khi:** cập nhật xong có ghi Nhật ký thay đổi trên hợp đồng bị tác động).
3. **`D2`:** Đổi Topbar sang **`Khu Trọ Phụ QA`**, mở phòng trống **`B102`** → bấm **Lập hợp đồng** thử thêm `2` thành viên → thấy `Tiền nước theo người` tự nhảy thành `2` suất; thử gõ tay lại thành `1` thấy hiện cảnh báo vàng nhẹ *(bấm Hủy, chưa cần lưu hợp đồng này)*.

---

## CHẶNG 3 — Hợp đồng các nhánh đặc biệt, Quyền riêng tư & Wave 4 (`E1..E6, G1, M3, M4`)

*(Đổi Topbar lại về **`Khu Trọ QA Chính`**.)*

### Bước 12 — Lập 3 hợp đồng nhánh đặc biệt & Giới hạn upload ảnh (`E1, E2, E3, G1, M4, C4`)
1. **Trên `P106` (đang Giữ chỗ) — Test `E1, E2, C4`:**
   - Bấm **Lập hợp đồng**, thử bấm chip **`Không thời hạn`** ở ô Ngày kết thúc (hoặc chọn `+12 tháng`), thêm **3 thành viên** (vượt `soNguoiToiDa = 2`): thành viên 1 là **`0988000002`** (SĐT đã tồn tại), thành viên 2 & 3 để trống SĐT (có thể đặt trùng họ tên để kiểm tra app cho phép bạn cùng phòng trùng tên nhưng vẫn chặn nếu trùng SĐT/CCCD).
   - Bấm Lưu → **Đạt khi:** hiện hộp thoại cảnh báo vượt số người tối đa → bấm tiếp tục lưu thành công; `P106` tự xóa ghi chú giữ chỗ; `0988000002` giữ nguyên mật khẩu `123123123` và giờ đang thuê **2 phòng** (`B101` + `P106`).
2. **Trên `P109` (Trống) — Test `E3` (Khách ở sẵn trước khi dùng app):**
   - Lập hợp đồng hôm nay nhưng chọn `Ngày bắt đầu` = **ngày `01` tháng trước**, khách mới `0988000011`, giá `2.000 đ`, nhập chỉ số ban đầu kỳ trước → Lưu.
   - **Đạt khi:** Lịch tự động (Cron) bỏ qua tháng nhập liệu không tự tạo phiếu cho `P109`; nhưng khi Chủ trọ chủ động vào `Thu phí → Chỉ số` kỳ tháng trước để chốt số rồi sang `Thu phí → Phiếu phí` bấm trực tiếp thẻ `P109 (Chưa lập)` tháng hiện tại thì vẫn lập được phiếu thủ công bình thường (chỉ chặn lập ngược tháng trước nữa).
3. **Trên `K01` (Trống) — Test `G1` (Tiền phòng kỳ lẻ) & `M4` (Upload ảnh):**
   - Lập hợp đồng chọn `Ngày bắt đầu` = **ngày `16` tháng hiện tại**, giá `5.000 đ`, khách `0988000012`.
   - Thử tải ảnh sai định dạng/quá nặng (nếu thử trên Web) hoặc chọn tối đa 5 ảnh công tơ (`M4`) → Lưu.
   - Vào `Phiếu phí` tháng hiện tại lập nháp cho `K01` → **Đạt khi:** tiền phòng tự chia theo số ngày ở thực tế làm tròn đến `1.000 đ` (vd. tháng 31 ngày từ ngày 16 đến 31 là 16 ngày → `round(16 × 5.000 / 31 / 1.000) × 1.000 = 3.000 đ`), còn dịch vụ cố định vẫn thu đủ tháng.

### Bước 13 — Sửa hợp đồng & Bàn giao nhận phòng (`E4, E5`)
- Mở hợp đồng **`P101`**: bấm **Sửa hợp đồng** (gia hạn thêm 1 tháng, nhập `Lý do cập nhật *`) → mở **Lịch sử thay đổi** thấy ghi vết (`E4`).
- Mở **Bàn giao nhận phòng** của `P101`: thêm ảnh, chạm ảnh xem toàn màn hình (`SCR-63`), thử xóa 1 ảnh (`E5`).
- Mở hợp đồng cũ đã thanh lý của **`P108`**: thấy nút sửa bàn giao & sửa hợp đồng đều bị khóa (`E5`).

### Bước 14 — Góc nhìn Khách thuê: Ẩn PII, Wave 4 thành viên, Mất quyền & Đa hợp đồng (`E2, E4, E6, M2, M3`)
*(Thao tác trên trình duyệt Web)*
1. **Đăng nhập `0988000005` (`Lê Hoàng Cường` — `P103`) — Test `E4, E6`:**
   - Mở **Hợp đồng `P103`**: thấy tên `Phạm Bạn Cùng Phòng` nhưng **không lộ CCCD / ngày sinh / quê quán** (`E4`).
   - Bấm **Gửi yêu cầu sửa** cho `Phạm Bạn Cùng Phòng` (chỉ đổi tên, để trống ô khác) → gửi → bấm **Hủy yêu cầu** (**đạt khi hủy được**). Gửi lại yêu cầu sửa đó 1 lần nữa → **[Chủ trọ]** duyệt và kiểm tra các trường cũ (`CCCD`, `ngày sinh`, `quê quán`) vẫn được bảo toàn (`E6`).
   - Thử gửi yêu cầu **Thêm thành viên** có SĐT mới `0988000088` → **[Chủ trọ]** thử **Từ chối** (bắt buộc nhập lý do) → Khách gửi lại → **[Chủ trọ]** bấm **Duyệt** (hiện cảnh báo vượt số người nếu `>= 3`, duyệt xong hiện popup mật khẩu ban đầu `123456`).
   - *(Lưu ý: CHƯA duyệt yêu cầu thành viên của `P105` — giữ nguyên để test tự dọn khi thanh lý ở Bước 24!)*
2. **Đăng nhập `0988000006` (`Vũ Đã Rời Phòng` — rời `P103`) — Test `E4, M3`:**
   - Mở tab **Thông báo**, chạm vào thông báo `"Cập nhật hợp đồng phòng P103"` → **Đạt khi:** mở popup báo mất quyền truy cập (`SCR-51`), không vào được hợp đồng/phiếu mới của `P103`.
   - Gõ trực tiếp trên thanh địa chỉ trình duyệt `http://localhost:8081/phong/999999` và `http://localhost:8081/khong-ton-tai` → **Đạt khi:** hiện màn không khả dụng / 404 gọn gàng, không sập trang (`M3`).
3. **Đăng nhập `0988000002` (vai Khách thuê — đang thuê `B101` & `P106`) — Test `E2, M2`:**
   - Trên **Trang chủ Khách thuê**, thấy nút chuyển đổi giữa 2 hợp đồng (`B101` ở `Khu Trọ Phụ QA` ↔ `P106` ở `Khu Trọ QA Chính`), Topbar tự đổi tên nhà trọ khớp theo hợp đồng đang chọn (`E2`).
   - Chuyển vai trò sang Chủ trọ ở tab **Tôi**, kiểm tra hộp thư 2 vai trò tách biệt (`M2`).

---

## CHẶNG 4 — Cron Tự Động, Chỉ Số Điện Nước & Phiếu Báo Phí (`E7, G7, F1..F5, G2..G6`)

*(Quay lại máy Chủ trọ `0988000001`, chọn `Khu Trọ QA Chính`.)*

### Bước 15 — Chạy Cron hằng ngày & Chống gửi trùng (`E7, G7`)
- Mở Terminal chạy:
  ```powershell
  npm run qa --workspace backend -- cron today
  ```
  *(Nếu hôm nay là ngày `29–31`, chạy thêm `npm run qa --workspace backend -- cron YYYY-MM-28` để kích hoạt lập 4 phiếu nháp & nhắc quá hạn hợp đồng.)*
- Mở **Chuông thông báo** trên máy Chủ trọ → **Đạt khi** thấy đủ 4 thông báo mới: `Đã lập 4 phiếu báo phí nháp`, `P103 sắp hết hạn 30 ngày`, `P104 đã quá hạn`, `P105 đến ngày trả phòng`.
- Chạy lại `npm run qa --workspace backend -- cron today` lần 2 → **Đạt khi:** không sinh thêm thông báo hay phiếu trùng nào.
- Bấm trực tiếp vào thông báo `Đã lập 4 phiếu báo phí nháp` → **Đạt khi:** mở thẳng tab **Thu phí → Phiếu phí**.

### Bước 16 — Toàn bộ nhánh Chỉ số điện nước (`F1, F2, F3, F4, M4`)
1. **Biên nhỏ hơn / lớn hơn kỳ sau (`F1`):** Vào `Thu phí → Chỉ số`, bấm `‹ Trước` lùi 2 tháng (`M-2`) mở **`P104`** (đang là `310 / 32`, kỳ `M-1` là `320 / 34`) → thử nhập `325` (`> 320`) bị chặn `CHI_SO_LON_HON_KY_SAU`; thử nhập `290` (`< 300`) bị chặn `CHI_SO_NHO_HON_KY_TRUOC`.
2. **Sửa chỉ số trước vs sau phát hành phiếu (`F2`):** Lùi `M-1` mở **`P101`** (phiếu tháng `M` mới ở dạng Nháp) → sửa điện từ `150` thành `152` (ô lý do là tùy chọn, không bắt buộc nhập và không bắn thông báo làm phiền khách) → mở phiếu Nháp tháng `M` của `P101` thấy tiền điện tự cập nhật lại (`1.200 đ`) & có vết trong Nhật ký thay đổi. Lùi tiếp `M-2` của `P101` thấy khóa cứng `"Đã dùng để phát hành phiếu báo phí"`.
3. **Wave 4: Cô lập Chờ duyệt, Từ chối & Gửi lại (`F3, F4, M4`):** Quay về tháng hiện tại `M` → bấm **Chốt hàng loạt** (`F4`) thấy **`P105`** (đang `Chờ duyệt`) được tách riêng khỏi danh sách kèm banner nhắc duyệt; thử nhập sai số `< kỳ trước` cho 1 phòng thấy chặn, nhập đúng cho `P101` (`160 / 22`) thấy hiện `+delta` trực tiếp rồi Lưu.
   - Quay lại danh sách `Chỉ số` tháng `M`: chạm **`P105`** bấm **Từ chối** kèm lý do.
   - Trên Web (Khách `0988000008` — `P105`): thấy lý do từ chối, mở hộp thoại gửi lại chỉ số (`409 / 43` + ảnh, thử bấm phóng to ảnh trong modal `M4`) → Gửi. *(Giữ `P105` đang `Chờ duyệt` này để test tự dọn ở Bước 24!)*
   - Trên Web (Khách `0988000003` — `P101` hoặc `0988000007` — `P104`): gửi chỉ số tháng `M` → **[Chủ trọ]** mở ra sửa nhẹ 1 số rồi bấm **Duyệt & chốt** (`F3`).

### Bước 17 — Toàn bộ nhánh Phiếu báo phí (`G2, G3, G4, G5, G6`)
Vào `Thu phí → Phiếu phí` (Tháng hiện tại `M`):
1. **Thiếu chỉ số chặn phát hành → nút nhảy chốt xong tự tính lại (`G2`):** Mở **`P103`** (`Nháp thiếu chỉ số`), thấy nút Phát hành bị khóa và có sẵn nút **`Chốt chỉ số cho phiếu này (Tháng ...)`** → bấm nút đó nhảy thẳng về đúng kỳ `M-1` của `P103` → chốt `160 / 17` → quay lại thấy phiếu nháp `P103` tự tính đủ tiền điện/nước.
2. **Sửa phiếu Nháp (`G3`):** Mở phiếu Nháp **`P104`** → **Điều chỉnh**: sửa `Wifi + Rác` về `0 đ` (không bắt buộc gõ lý do trên bản nháp), thêm dòng cộng `+1.000 đ` và dòng trừ `-500 đ` (kèm lý do cho dòng điều chỉnh mới) → Lưu.
3. **Xóa phiếu Nháp → `DA_BO` → Cron bỏ qua → Khôi phục tay (`G4`):** Bấm **Xóa phiếu nháp** trên `P103` → chạy `npm run qa --workspace backend -- cron today` (**đạt khi không tự tạo lại `P103`**) → thấy `P103` quay lại mục **`Chưa lập`** trên màn `Phiếu phí` → bấm trực tiếp thẻ `P103` để khôi phục thành công.
4. **Phát hành nhanh hàng loạt (`G5`):** Lúc này `P101`, `P103`, `P104` đã đủ chỉ số, còn `P105` vẫn thiếu chỉ số `M-1` → bấm **Phát hành nhanh** → **Đạt khi:** các phiếu đủ chỉ số phát hành thành công, `P105` bị bỏ qua và báo rõ lý do.
5. **Xem VietQR Chủ trọ & Sửa phiếu đã phát hành trước / sau thanh toán (`G6`):** Mở phiếu `P101` vừa phát hành (chưa trả đồng nào) → bấm thử **`Xem / Chia sẻ mã VietQR`** ngay trên máy Chủ trọ thấy lên ảnh QR điền sẵn số tiền + mã `PBP...` → quay lại bấm **Điều chỉnh** (nhập lý do bắt buộc) → lưu thành công, hiện dấu **Đã điều chỉnh**, giữ nguyên mã `PBP...`, xem được Nhật ký thay đổi ở cả Chủ trọ lẫn Khách `0988000003`. Sau đó bấm **Thu tiền mặt `1.000 đ`** trên `P101` → **Đạt khi:** nút Điều chỉnh bị khóa vĩnh viễn!

---

## CHẶNG 5 — Thanh Toán, Công Nợ, 6 Nhánh Webhook SePay & 3 Hướng Đối Chiếu (`H1..H5`)

### Bước 18 — Báo chuyển khoản, Tiền mặt vượt mức & Nhắc nợ (`H1, H2, H3`)
1. **Báo chuyển khoản từ chối → báo lại → xác nhận (`H1`):** Trên Web (Khách `0988000007` — `P104`) bấm **Báo đã chuyển khoản** `1.000 đ` → **[Chủ trọ]** vào `Thu phí → Đối soát` bấm **Từ chối** (bắt buộc lý do) → Khách gửi lại `1.000 đ` → Chủ bấm **Xác nhận** (không có ô sửa số tiền) → nợ giảm đúng `1.000 đ`.
2. **Chặn thu tiền mặt vượt mức (`H2`):** Trên phiếu `P104`, thử bấm **Thu tiền mặt** nhập số lớn hơn `Còn thiếu` → **Đạt khi:** báo lỗi chặn.
3. **Công nợ quá hạn & Nhắc nợ (`H3`):** Vào `Thu phí → Công nợ` thấy `P102` gắn nhãn đỏ **Quá hạn** → bấm **Nhắc nợ** (nút chuyển `Đã gửi lời nhắc`, không bấm đúp được) → thử bấm **Nhắc tất cả**.

### Bước 19 — 6 nhánh Webhook SePay & 3 hướng Đối chiếu (`H2, H4, H5`)
*(Chạy bằng PowerShell với `maTaiKhoan = 1` và key `qa_webhook_secret_key_01` — dùng mẫu ở cuối tài liệu này)*:
1. Gửi sai API Key → **`401`**.
2. Gửi `transferType = "out"` và gửi nội dung `"Tien an trua"` (không chứa `PBP...`) → **`ignored: true`**, không lưu DB.
3. Gửi mã không hợp lệ `"Chuyen khoan PBP999999"` (`id = "QA_BAD_PBP"`) → lưu **`KHONG_GHI_NHAN`** (trên `Đối soát` xuất hiện chip `Không ghi nhận`).
4. Gửi số tiền **vượt số còn thiếu** vào mã `PBP...` của phiếu tháng `M` phòng `P101` (xem mã trên chi tiết phiếu vừa phát hành ở Bước 17, thường là `PBP000010`, với `id = "QA_OVERPAY"`) → phiếu `P101` hiện **`Dư – cần hoàn`**, rồi gửi lại y nguyên `id = "QA_OVERPAY"` lần 2 → **`duplicate: true`** (`H2, H4`).
5. Trên Web (Khách `0988000002` — `B101`), tạo 1 báo chuyển khoản `3.000 đ` (`PBP000009`), sau đó bắn Webhook `3.000 đ` nội dung `PBP000009` (`id = "QA_MATCH_PENDING"`) → tự khớp báo CK chờ duyệt thành `DA_XAC_NHAN` + `DA_KHOP` (`H4`).
6. Bắn thêm 2 giao dịch `CAN_DOI_CHIEU` (vd. gửi `2.000 đ` vào `PBP000007` của `P102` với `id = "QA_REC_2"` và `"QA_REC_3"`) để tổng có 3 giao dịch ở tab `Cần đối chiếu` → trên màn **Thu phí → Đối soát** xử lý đủ **3 hướng (`H5`)**:
   - Giao dịch 1 (`QA_SEED_RECONCILE_01`): chọn **Khớp với khoản chuyển khoản đã xác nhận thủ công** của `P102` (nợ không đổi, không TB trùng).
   - Giao dịch 2 (`QA_REC_2`): chọn **Gắn vào một phiếu đang nợ** (vd. `P104`) → giảm nợ ngay.
   - Giao dịch 3 (`QA_REC_3`): chọn **Không ghi nhận** kèm lý do bắt buộc.

---

## CHẶNG 6 — Sự Cố, Thu Chi, Thống Kê & Thông Báo (`J1..J4, K1..K2, L1..L3, M1..M2`)

### Bước 20 — 4 nhánh Sự cố (`J1, J2, J3, J4`)
1. **`J1`:** Chủ trọ tạo sự cố cho phòng trống **`K02`** → bấm Hoàn tất thấy **chỉ cho chọn Chủ trọ chịu chi phí**.
2. **`J2`:** Tạo thêm 1 sự cố mới cho `P101` → bấm **Hoàn tất** thẳng từ `Mới` không qua `Đang xử lý` → hiện hộp thoại xác nhận.
3. **`J3, J4`:** Trên Web (Khách `0988000003` — `P101`) tạo 1 sự cố mới → kiểm tra máy Chủ trọ không có nút Hủy → máy Khách bấm **Hủy** thành công. Khách gửi tiếp 1 sự cố nữa → Chủ bấm **Tiếp nhận** (`Đang xử lý`) → kiểm tra máy Khách mất nút Hủy và không có nút phản hồi/xác nhận.

### Bước 21 — Thu chi khác & Thống kê 6 tháng / Dòng tiền (`K1, K2, L1, L2, L3`)
1. **`K1, K2`:** Vào **Tôi → Thu chi**: bấm thêm khoản chi (dùng chip gợi ý nhanh), sửa tiền, xóa 1 khoản; đổi kỳ `Tháng / Quý / Năm / Tất cả`, gõ tìm không dấu `may bom`.
2. **`L1, L2, L3`:** Vào tab **Thống kê**:
   - Chuyển qua lại `Tất cả nhà trọ` / `Khu Trọ QA Chính` / `Khu Trọ Phụ QA` (`L1`).
   - Đổi kỳ `Tháng / Quý / Năm` thấy `Tổng thu / Tổng chi / Chênh lệch` đổi theo kỳ, còn `Công nợ / Tiền cọc đang giữ / Tình trạng phòng` giữ nguyên (`L1`).
   - Xem **Xu hướng 6 tháng**, **Cơ cấu nguồn thu** (bỏ phần trả dư `P101`), bấm thử ô KPI nhảy sang Công nợ/Phòng (`L2`).
   - Mở tab con **Dòng tiền**: thấy đủ 4 nguồn (`THANH_TOAN`, `THANH_LY_COC` của `P108`, `THU_CHI_KHAC`, `SU_CO` Chủ chịu), chạm từng dòng mở đúng chứng từ gốc (`L3`).

### Bước 22 — Thông báo chung & Đọc tất cả (`M1, M2`)
- Trên máy Chủ trọ bấm **Chuông → Gửi thông báo chung**: chọn gửi **riêng `P101`** → kiểm tra chỉ `0988000003` nhận được, và tab **Đã gửi** hiện số người đã đọc (`M1`).
- Trên máy Khách (hoặc Chủ) đang có thông báo chưa đọc, lọc vào `Chưa đọc` rồi bấm **Đọc tất cả** → xác nhận danh sách chuyển mượt sang `Tất cả`, thông báo vẫn còn đó (hết in đậm, nhãn `Đã đọc`, số chưa đọc về `0`) (`M2`).

---

## CHẶNG 7 — Thanh Lý Đủ 5 Kịch Bản (`I1..I5, F5`)

### Bước 23 — Báo trả 2 chiều (chỉ Người đứng tên) & Chặn trước ngày chấm dứt (`I1`)
- Trên Web (Khách **`0988000007`** — người đứng tên `P104`): bấm **Báo trả phòng** → bấm **Hủy yêu cầu trả phòng** thành công. *(Có thể đăng nhập nhanh thành viên ở ghép `0988000088` vừa duyệt ở Bước 14 cho `P103` để kiểm tra tài khoản không đứng tên bị ẩn nút tự báo/hủy trả phòng và bị backend chặn `403`.)*
- Khách báo trả lại → **[Chủ trọ]** xác nhận ngày chấm dứt = **ngày mai** → Khách cố hủy bị chặn; Chủ cố bấm **Lập phiếu thanh lý** bị chặn `CHUA_DEN_NGAY_CHAM_DUT` → Chủ bấm **Đổi ngày chấm dứt** thành **hôm nay** thành công.

### Bước 24 — Xóa nháp thanh lý, Ẩn chỉ số trả phòng nháp & Tự dọn Wave 4 (`I4, F5`)
- Mở hợp đồng **`P105`** (đang có `ngayChamDut = hôm nay`, còn 1 yêu cầu thành viên `Chờ duyệt` và 1 chỉ số `Chờ duyệt`):
  1. Bấm **Lập phiếu thanh lý** tạo nháp (để nguyên nháp, kiểm tra máy Khách `0988000008` chưa thấy dòng chỉ số `Trả phòng` — `F5`).
  2. Bấm **Xóa phiếu thanh lý nháp** → **Đạt khi:** xóa sạch nháp/chỉ số trả phòng/bàn giao trả nhưng **vẫn giữ `ngayChamDut`**.
  3. Lập lại phiếu thanh lý & bấm **Phát hành** → **Đạt khi:** phòng `P105` về Trống, yêu cầu thành viên chờ duyệt tự bị từ chối (`"Hợp đồng đã thanh lý"`), chỉ số chưa duyệt tự bị dọn sạch!

### Bước 25 — Thanh lý thu thêm (`tongTien > 0`) & Chặn khi còn báo CK chờ duyệt (`I2`)
- Trên Web (Khách `0988000004` — `P102`): tạo 1 **Báo chuyển khoản** chờ duyệt trên phiếu nợ cũ của `P102`.
- **[Chủ trọ]** xác nhận `ngayChamDut = hôm nay` trên `P102`, lập nháp thanh lý: thấy tự gộp `CONG_NO_CU`, `SU_CO` (`1.000 đ` gãy chốt cửa sổ), `KHAU_TRU_COC = -1.000 đ` (khóa sửa).
- Bấm **Phát hành** → **Đạt khi:** bị chặn vì còn báo chuyển khoản chờ duyệt → qua `Đối soát` từ chối báo CK đó → quay lại Phát hành thành công → phiếu cũ chuyển `DA_CHUYEN_THANH_LY`, phiếu thanh lý mở được VietQR thu phần khách đóng thêm!

### Bước 26 — Thanh lý hòa `0 đ` (hoặc Phạt mất cọc) & Hoàn vượt tiền cọc (`I3`)
1. Trên **`P104`** (đã có `ngayChamDut = hôm nay` từ Bước 23): lập nháp thanh lý (có thể bấm thử nút **`Phạt mất cọc`** thấy tự điền sẵn dòng `+2.000 đ` kèm lý do, hoặc chỉnh dòng điều chỉnh sao cho tổng **`= 0 đ`**) → Phát hành → **Đạt khi:** nếu tổng `= 0 đ` thì hiện `"Quyết toán: 0 đ (Bù trừ cọc)"`, tất toán ngay và khóa sửa.
2. Trên **`P101`**: xác nhận `ngayChamDut = hôm nay`, lập nháp thanh lý, thêm dòng trừ sao cho tổng **`< -2.000 đ`** (hoàn vượt cọc) → Phát hành → mở **Thống kê** thấy `Tiền cọc đã dùng` ghi nhận đúng số âm.

### Bước 27 — Thanh lý xong lập hợp đồng mới ngay trong ngày & Tách lịch sử (`I5, F5`)
- Ngay trên **`P105`** (vừa thanh lý hôm nay ở Bước 24): bấm **Lập hợp đồng** mới ngay hôm nay với chỉ số đầu bằng chỉ số trả phòng vừa chốt → mở `Phòng P105 → tab Hóa đơn & Chỉ số` thấy lịch sử tách riêng 2 hợp đồng rõ ràng, không âm sản lượng.

---

## CHẶNG 8 — Các Bước Dọn / Xóa Cuối Cùng (`D4, C7, A2, B4, A7`)

### Bước 28 — Xóa dịch vụ đang dùng (`D4`)
- Vào **Tôi → Quản lý dịch vụ** (`Khu Trọ QA Chính`) → bấm **Xóa** `Wifi + Rác` (hoặc `Gửi xe máy`) → hộp thoại liệt kê các phòng đang thuê áp dụng → xác nhận xóa.
- **Đạt khi:** Gỡ khỏi hợp đồng đang thuê (ghi Nhật ký thay đổi), nhưng mở lại hóa đơn cũ của `P101` / `P102` vẫn giữ nguyên tên dịch vụ và số tiền lịch sử!

### Bước 29 — Xóa phòng đơn lẻ & Chọn xóa hàng loạt (`C7`)
- Vào **Danh sách phòng** (`Khu Trọ QA Chính`):
  - Thử xóa phòng đang thuê (`P103`) → bị chặn.
  - Bấm **Chọn xóa** (hoặc nhấn giữ) xóa hàng loạt `K02`, `K03`, `P107` (Tạm ngừng) và **`P108`** (Trống nhưng từng có hợp đồng thanh lý) → **Đạt khi:** hiện cảnh báo mất dữ liệu lịch sử & doanh thu cũ của `P108`, xác nhận xóa thành công.

### Bước 30 — Nâng cấp Khách thuê thành tài khoản 2 vai trò (`A2`)
- Đăng xuất `0988000001`.
- Ở màn **Đăng ký Chủ trọ** nhập SĐT Khách thuê **`0988000003`** → app nhận diện là tài khoản Khách thuê đang có sẵn → nhập MK `123123123` → nâng cấp thành công không cần OTP → vào tab **Tôi** thấy nút **Chuyển sang giao diện Khách thuê / Chủ trọ**; đăng xuất đăng nhập lại tự mở đúng vai trò gần nhất.

### Bước 31 — Chặn xóa vs Cho phép xóa Nhà trọ & Xóa vai trò Chủ trọ (`B4, A7`)
1. Đăng nhập **`0988000001`** (còn phòng đang thuê): thử **Xóa nhà trọ `Khu Trọ QA Chính`** (`B4` nhánh chặn) và **Xóa tài khoản** (`A7` nhánh 1) → cả hai đều bị chặn `409`.
2. Đăng nhập **`0988000005`** (thuần Khách thuê): vào tab **Tôi** thấy **ẩn hoàn toàn nút Xóa tài khoản** (`A7` nhánh 4).
3. Đăng nhập **`0988000002`** (tài khoản **2 vai trò**, chủ `Nhà trọ Xóa Thử` chỉ có 1 phòng trống `X01`, đang thuê `B101` và `P106`):
   - Vào **Quản lý nhà trọ** bấm **Xóa `Nhà trọ Xóa Thử`** (`B4` nhánh cho phép) → xóa sạch thành công.
   - Tiếp theo vào **Tôi → Xóa vai trò Chủ trọ** (`A7` nhánh 2) → xác thực `123123123` → **Đạt khi:** giữ nguyên tài khoản và tự chuyển thẳng sang giao diện **Khách thuê** (vẫn xem bình thường các phòng đang thuê `B101`, `P106`!).

---

## Phụ lục: Mẫu lệnh PowerShell bắn Webhook SePay (cho Bước 4 & Bước 19)

```powershell
$headers = @{
  "Authorization" = "Apikey qa_webhook_secret_key_01"
  "Content-Type"  = "application/json"
}

$body = @{
  id              = "QA_TEST_001"
  transferType    = "in"
  transferAmount  = 3000
  content         = "KHACH CHUYEN TIEN PBP000009"
  transactionDate = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri "http://127.0.0.1:3000/api/webhooks/bank/1" `
  -Headers $headers -Body $body
```

---

## Bảng đối chiếu kiểm đủ 100% mã kịch bản (`64/64` mã `A1` → `M4`)

- **Nhóm A (`tai-khoan`):** `A1` (B1) · `A2` (B30) · `A3` (B2) · `A4` (B6) · `A5` (B5) · `A6` (B4) · `A7` (B7, B31)
- **Nhóm B (`nha-tro`):** `B1` (B8) · `B2` (B3, B8) · `B3` (B8) · `B4` (B31)
- **Nhóm C (`phong`):** `C1` (B9) · `C2` (B9) · `C3` (B9) · `C4` (B9, B12) · `C5` (B9) · `C6` (B10) · `C7` (B29)
- **Nhóm D (`dich-vu`):** `D1` (B11) · `D2` (B11) · `D3` (B11) · `D4` (B28)
- **Nhóm E (`hop-dong`):** `E1` (B12) · `E2` (B12, B14) · `E3` (B12) · `E4` (B13, B14) · `E5` (B13) · `E6` (B14) · `E7` (B15)
- **Nhóm F (`chi-so`):** `F1` (B16) · `F2` (B16) · `F3` (B16) · `F4` (B16) · `F5` (B24, B27)
- **Nhóm G (`phieu-bao-phi`):** `G1` (B12) · `G2` (B17) · `G3` (B17) · `G4` (B17) · `G5` (B17) · `G6` (B17) · `G7` (B15)
- **Nhóm H (`thanh-toan/webhook`):** `H1` (B18) · `H2` (B18, B19) · `H3` (B18) · `H4` (B19) · `H5` (B19)
- **Nhóm I (`thanh-ly`):** `I1` (B23) · `I2` (B25) · `I3` (B26) · `I4` (B24) · `I5` (B27)
- **Nhóm J (`su-co`):** `J1` (B20) · `J2` (B20) · `J3` (B20) · `J4` (B20)
- **Nhóm K (`thu-chi`):** `K1` (B21) · `K2` (B21)
- **Nhóm L (`thong-ke`):** `L1` (B21) · `L2` (B21) · `L3` (B21)
- **Nhóm M (`thong-bao/hệ thống`):** `M1` (B22) · `M2` (B14, B22) · `M3` (B14) · `M4` (B12, B16)
