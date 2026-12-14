# Cẩm Nang Demo & Bản Đồ Dữ Liệu Mẫu — Ứng Dụng Quản Lý Nhà Trọ

> Tài liệu này được viết gọn gàng, dễ đọc (không dùng thuật ngữ code khó hiểu) để bạn dùng làm **tài liệu cầm tay khi tập chạy và bảo vệ luận văn**. Mọi con số, tên phòng, tài khoản và quy tắc đều đối chiếu trực tiếp từ mã nguồn thực tế ([backend/scripts/qa.ts](backend/scripts/qa.ts) và ứng dụng trên nhánh `fix/audit-findings`).

---

## 0. Bộ lệnh điều khiển nhanh (Chạy trong Terminal tại `E:\quan-ly-nha-tro`)

| Mục đích | Lệnh gõ vào Terminal | Giải thích ngắn gọn |
| --- | --- | --- |
| **Bật kho dữ liệu MySQL** | `docker compose up -d` | Mở Docker Desktop trước rồi chạy lệnh này 1 lần. |
| **Chạy máy chủ Backend (API cổng 3000)** | `npm run dev --workspace backend` | Mã OTP `[DEV SMS]` sẽ in trực tiếp tại cửa sổ này. |
| **Chạy ứng dụng Mobile / Expo Web** | `cd mobile; npx expo start --web -c` | Mở bản Web ở `http://localhost:8081` hoặc quét QR bằng Expo Go. |
| **Mở đường hầm Internet (để điện thoại & SePay gọi vào máy)** | `cloudflared tunnel --url http://127.0.0.1:3000` | Sinh link `https://...trycloudflare.com` (nhớ cập nhật `mobile/.env` và Webhook SePay nếu link đổi). |
| **Xóa sạch dữ liệu về trang trắng** | `npm run qa --workspace backend -- reset --yes` | Dọn sạch dữ liệu 21 bảng + ảnh tải lên để chạy lại **Phần 2 (Luồng chính)** từ đầu. |
| **Nạp toàn bộ dữ liệu mẫu QA** | `npm run qa --workspace backend -- seed --fresh --yes` | Xóa cũ và tạo sẵn 3 nhà trọ, 12 phòng, lịch sử 6 tháng, công nợ, đối soát cho **Phần 3**. |
| **Chạy ngay tác vụ tự động hằng ngày (Cron)** | `npm run qa --workspace backend -- cron today` | Kích hoạt ngay ca kiểm tra `00:30` của hôm nay (nếu demo vào ngày `29–31`, chạy thêm `cron YYYY-MM-28` để kích hoạt lập phiếu nháp & quá hạn). |

---

# PHẦN 1: Toàn Bộ Bản Đồ Dữ Liệu Mẫu QA (`seed --fresh --yes`)

Khi chạy lệnh `npm run qa --workspace backend -- seed --fresh --yes`, hệ thống tự tạo sẵn **9 tài khoản**, **3 nhà trọ**, **12 phòng** và **lịch sử 5–6 tháng** với đơn giá siêu nhỏ (`< 10.000 đ`) để bạn thoải mái thử mọi tình huống thực tế.

> **Mật khẩu dùng chung cho TẤT CẢ 9 tài khoản QA:** **`123123123`** *(đều đã xác minh SĐT sẵn, đăng nhập vào thẳng app không cần OTP)*.

## 1.1. Danh sách 9 Tài khoản mẫu

| # | Số điện thoại | Họ tên | Vai trò | Sở hữu / Đang thuê phòng nào? |
| --- | --- | --- | --- | --- |
| 1 | **`0988000001`** | **Chủ Trọ QA** | Chủ trọ | Sở hữu **2 nhà trọ**: `Khu Trọ QA Chính` (9 phòng) & `Khu Trọ Phụ QA` (2 phòng). Đã cài sẵn tài khoản ngân hàng & khóa Webhook (`qa_webhook_secret_key_01`, hoặc lấy từ `.env` nếu bạn cấu hình `QA_BANK_*`). |
| 2 | **`0988000002`** | **Vừa Chủ Vừa Khách** | **2 vai trò** (Chủ trọ + Khách thuê) | Là **Chủ trọ** của `Nhà trọ Xóa Thử` (1 phòng trống `X01`), đồng thời là **Khách thuê** phòng **`B101`** thuộc `Khu Trọ Phụ QA`. |
| 3 | `0988000003` | Trần Minh An | Khách thuê | Đứng tên hợp đồng **`P101`** (ở 5 tháng, luôn đóng tiền đủ — tháng gần nhất đóng dư `1.000 đ`). |
| 4 | `0988000004` | Nguyễn Thị Bình | Khách thuê | Đứng tên hợp đồng **`P102`** (đang nợ 2 phiếu, trong đó có 1 phiếu **quá hạn 5 ngày** và 1 giao dịch **Cần đối chiếu**). |
| 5 | `0988000005` | Lê Hoàng Cường | Khách thuê | Đứng tên hợp đồng **`P103`** (ở cùng 1 bạn không tài khoản; hợp đồng còn đúng **30 ngày** hết hạn). |
| 6 | `0988000006` | Vũ Đã Rời Phòng | Khách thuê cũ | Từng ở **`P103`** nhưng **đã rời phòng 10 ngày trước** (dùng để chứng minh rời phòng rồi sẽ bị chặn quyền xem tiếp). |
| 7 | `0988000007` | Đỗ Quốc Dũng | Khách thuê | Đứng tên hợp đồng **`P104`** (hợp đồng **quá ngày kết thúc 15 ngày** nhưng vẫn đang ở). |
| 8 | `0988000008` | Hoàng Thu Hà | Khách thuê | Đứng tên hợp đồng **`P105`** (**đến ngày trả phòng hôm nay**; đã gửi sẵn 1 chỉ số & 1 yêu cầu thêm người chờ chủ trọ duyệt). |
| 9 | `0988000009` | Phạm Cựu Khách | Khách thuê cũ | Từng thuê **`P108`** và đã **thanh lý hoàn cọc `-300 đ`** (vì ở đến lúc thanh lý nên vẫn xem lại được biên bản & phiếu cũ). |

---

## 1.2. Chi tiết 3 Nhà trọ, Dịch vụ, Dãy / Tầng và 12 Phòng

### A. Nhà trọ 1: **`Khu Trọ QA Chính`** (Chủ: `0988000001` — Chủ Trọ QA)
- **Địa chỉ:** `123 Nguyễn Văn Cừ, Q.5, TP.HCM`
- **Cài đặt kỳ thu:** Ngày lập phiếu = ngày hôm nay (tối đa ngày `28`, để chạy `cron today` là trúng ngay ngày lập phiếu) · Hạn thanh toán = `5` ngày.
- **5 Dịch vụ:**
  1. `Tiền điện`: `100 đ / kWh` — Theo chỉ số công tơ *(Đang dùng)*
  2. `Tiền nước`: `200 đ / m³` — Theo chỉ số công tơ *(Đang dùng)*
  3. `Wifi + Rác`: `1.000 đ / phòng` — Cố định hằng tháng *(Đang dùng)*
  4. `Gửi xe máy`: `500 đ / suất` — Theo số suất *(Đang dùng)*
  5. `Vệ sinh cũ`: `500 đ / phòng` — Cố định hằng tháng ***(Đã ngừng dùng)***
- **Cấu trúc Dãy & Tầng:** **1 Dãy (`Dãy A`)**, chia **2 tầng**, tổng **9 phòng** (`5` Đang thuê · `1` Đã giữ chỗ · `1` Tạm ngừng · `2` Trống):
  - **`Dãy A - Tầng trệt` (5 phòng):** `P101`, `P102`, `P103`, `P106`, `P109`
  - **`Dãy A - Tầng 1` (4 phòng):** `P104`, `P105`, `P107`, `P108`

#### Bảng chi tiết từng phòng trong `Khu Trọ QA Chính`

| Phòng | Tầng · Diện tích · Giá | Trạng thái | Thành viên trong phòng | Hợp đồng (Thời hạn · Giá · Cọc) | Chỉ số điện / nước | Phiếu, Nợ, Giao dịch, Sự cố & Yêu cầu chờ duyệt | Mục đích tạo ra để chứng minh gì? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **`P101`** | Tầng trệt · `20 m²` · tối đa `2` người · `2.000 đ` | **Đang thuê** | **1 người:** Trần Minh An (`0988000003`, đứng tên) | Bắt đầu `M-5` → kết thúc `M+7` · Giá `2.000 đ` · Cọc `2.000 đ` · Dùng đủ 4 DV đang dùng (gồm 1 suất xe máy) | Đầu kỳ `100 / 10`. Đã chốt đủ 5 tháng `M-5`..`M-1` (cuối `M-1` là **`150 / 20`**). Tháng `M` chưa chốt. | - **5 phiếu cũ đã trả đủ** (`M-5`: tiền mặt `3.500 đ`; `M-4`..`M-2`: CK `4.900 đ`; **`M-1`: CK `5.900 đ / 4.900 đ` — trả dư `1.000 đ`**).<br>- Chưa có phiếu tháng `M` (cron sẽ lập nháp `4.900 đ`).<br>- **1 sự cố** tháng `M-2`: *"Bóng đèn ban công bị chập"* (`1.500 đ`, **Chủ trọ chịu**). | Tạo **lịch sử 6 tháng** cho Biểu đồ Thống kê, chứng minh hiển thị **trả dư `1.000 đ`**, và kiểm tra **cron tự lập phiếu nháp**. |
| **`P102`** | Tầng trệt · `20 m²` · tối đa `2` người · `2.000 đ` | **Đang thuê** | **1 người:** Nguyễn Thị Bình (`0988000004`, đứng tên) | Bắt đầu `M-2` → `M+10` · Giá `2.000 đ` · **Cọc `1.000 đ`** · Dùng Điện, Nước, Wifi+Rác | Đầu kỳ `200 / 20`. Đã chốt `M-2` (`205 / 21`) và `M-1` (`210 / 22`). Tháng `M` chưa chốt. | - **Đang nợ 2 phiếu (tổng nợ `5.400 đ`):**<br>  1) Phiếu `M-1` (`PBP000006`): **`3.700 đ` — QUÁ HẠN 5 ngày**, chưa trả.<br>  2) Phiếu tháng `M` (`PBP000007`): `3.700 đ`, hạn còn 3 ngày; chủ trọ đã duyệt tay `2.000 đ` → **còn thiếu `1.700 đ`**.<br>- **1 giao dịch ngân hàng `Cần đối chiếu`** (`2.000 đ`, `QA_SEED_RECONCILE_01`, nội dung `PBP000007`).<br>- **1 sự cố** hôm qua: *"Gãy chốt khóa cửa sổ"* (`1.000 đ`, **Khách chịu**, chưa gắn phiếu). | Chứng minh **Công nợ quá hạn**, nút **Nhắc nợ**, **Đối soát chống cộng trùng tiền**, và kịch bản thanh lý khách phải đóng thêm (`cọc < nợ`). |
| **`P103`** | Tầng trệt · `22 m²` · tối đa `2` người · `2.000 đ` | **Đang thuê** | **2 đang ở + 1 đã rời:**<br>- Lê Hoàng Cường (`0988000005`, đứng tên)<br>- Phạm Bạn Cùng Phòng *(không TK/SĐT)*<br>- Vũ Đã Rời Phòng (`0988000006`, **rời 10 ngày trước**) | Bắt đầu `335` ngày trước → **kết thúc sau đúng `30` ngày nữa** · Giá `2.000 đ` · Cọc `2.000 đ` · Dùng Điện, Nước, Wifi+Rác | Chỉ có đầu kỳ `150 / 15` (**chưa chốt tháng `M-1`** và `M`). | - Chưa có phiếu tháng `M` (khi cron chạy sẽ thành **`Nháp (thiếu chỉ số)`** `3.000 đ` vì thiếu điện/nước tháng `M-1`).<br>- Có 1 thông báo lịch sử gửi cho người đã rời (`0988000006`) cách đây 15 ngày. | Chứng minh **Cron nhắc sắp hết hạn 30 ngày**, **chặn phát hành phiếu thiếu chỉ số**, **bạn cùng phòng không tài khoản**, và **khóa quyền người đã rời phòng**. |
| **`P104`** | Tầng 1 · `20 m²` · tối đa `2` người · `2.000 đ` | **Đang thuê** | **1 người:** Đỗ Quốc Dũng (`0988000007`, đứng tên) | Bắt đầu `M-4` → **đã quá ngày kết thúc `15` ngày trước** · Giá `2.000 đ` · Cọc `2.000 đ` · Dùng Điện, Nước, Wifi+Rác | Đầu kỳ `300 / 30`. Đã chốt `M-2` (`310 / 32`) & `M-1` (`320 / 34`, chưa khóa). Tháng `M` chưa chốt. | - Chưa có phiếu tháng `M` (cron sẽ lập nháp đủ chỉ số `5.800 đ`). | Chứng minh **Cron nhắc hợp đồng quá hạn** và kiểm tra ràng buộc sửa chỉ số kỳ trước không được lớn hơn kỳ sau. |
| **`P105`** | Tầng 1 · `20 m²` · tối đa `2` người · `2.000 đ` | **Đang thuê** | **1 người:** Hoàng Thu Hà (`0988000008`, đứng tên) | Bắt đầu `M-1` → `M+5` · Giá `2.000 đ` · Cọc `2.000 đ` · **Đã chốt ngày trả phòng = HÔM NAY** · Dùng Điện, Nước, Wifi+Rác | Đầu kỳ `400 / 40` (**chưa chốt `M-1`**). Có **1 chỉ số tháng `M` khách tự gửi đang `Chờ duyệt`** (`408 / 42`). | - Chưa có phiếu tháng `M` (cron sẽ lập `Nháp (thiếu chỉ số)` `3.000 đ`).<br>- **1 yêu cầu thành viên đang `Chờ duyệt`:** khách xin thêm `Trần Người Ở Cùng` (`0988000099`, Long An). | Chứng minh **Cron nhắc đến ngày trả phòng**, **khối Yêu cầu từ khách thuê trên Trang chủ** (chủ duyệt chỉ số & thành viên), và **chặn lập phiếu kỳ sau ngày trả phòng**. |
| **`P106`** | Tầng trệt · `18 m²` · tối đa `2` người · `2.000 đ` | **Đã giữ chỗ** | Không có | Chưa có hợp đồng (ghi chú: *"Anh Minh hẹn cuối tuần dọn vào"*) | — | Không có | Chứng minh trạng thái **Giữ chỗ** (chặn xóa phòng khi đang giữ chỗ). |
| **`P107`** | Tầng 1 · `18 m²` · tối đa `2` người · `2.000 đ` | **Tạm ngừng** | Không có | Chưa có hợp đồng (ghi chú: *"Đang sửa lại đường ống nước"*) | — | Không có | Chứng minh trạng thái **Tạm ngừng** (khóa nút lập hợp đồng mới). |
| **`P108`** | Tầng 1 · `20 m²` · tối đa `2` người · `2.000 đ` | **Trống** | Khách cũ đã thanh lý: Phạm Cựu Khách (`0988000009`) | Hợp đồng cũ **`Đã thanh lý`** (`M-3` → trả ngày `15` tháng `M-2`, cọc `2.000 đ`, bàn giao *"Đã trả phòng sạch sẽ, không hư hỏng."*) | Đầu kỳ `500 / 50` → cuối kỳ trả phòng `505 / 51`. | - **1 phiếu thanh lý đã phát hành** tổng **`-300 đ`** (phòng `1.000` + điện `500` + nước `200` − cọc `2.000` → **hoàn lại khách `300 đ`**). | Chứng minh **lịch sử hợp đồng đã thanh lý hoàn cọc**, tiền cọc đã dùng trong Thống kê, và khách cũ vẫn xem lại được hồ sơ. |
| **`P109`** | Tầng trệt · `20 m²` · tối đa `2` người · `2.000 đ` | **Trống** | Không có | Chưa từng có hợp đồng | — | Không có | Phòng trống tinh để thử lập hợp đồng mới, giữ chỗ hoặc xóa phòng. |

---

### B. Nhà trọ 2: **`Khu Trọ Phụ QA`** (Chủ: `0988000001` — Chủ Trọ QA)
- **Địa chỉ:** `45 Lý Thường Kiệt, Q.10, TP.HCM` · Lập phiếu ngày `min(28, hôm nay)` · Hạn `5` ngày.
- **3 Dịch vụ:** `Tiền điện` (`100 đ/kWh`, theo chỉ số) · **`Tiền nước theo người`** (`500 đ/người`, **theo số suất**) · `Wifi` (`500 đ/phòng`, cố định tháng).
- **1 Dãy (`Dãy B`, không chia tầng) — 2 Phòng:**
  - **`B101`** (`24 m²`, tối đa `2` người, `2.000 đ`, **Đang thuê**):
    - Khách: **`Vừa Chủ Vừa Khách` (`0988000002`)** — tài khoản 2 vai trò.
    - Hợp đồng: bắt đầu ngày 01 tháng hiện tại `M` → `M+12`, giá `2.000 đ`, cọc `2.000 đ`, điện ban đầu `50` (nước tính theo người nên không dùng công tơ).
    - Phiếu & Công nợ: **1 phiếu tháng `M` (`PBP000009`)** tổng **`3.000 đ`** (phòng `2.000` + nước theo người `500` + wifi `500`), phát hành hôm nay, hạn sau `5` ngày, **chưa thanh toán**.
  - **`B102`** (`24 m²`, tối đa `2` người, `2.000 đ`, **Trống**).
- **Mục đích:** Chứng minh **quản lý nhiều nhà trọ** trên cùng 1 tài khoản (chuyển đổi nhà ở Topbar & lọc từng nhà trong Thống kê) và dịch vụ nước **tính theo số người**.

---

### C. Nhà trọ 3: **`Nhà trọ Xóa Thử`** (Chủ: `0988000002` — Vừa Chủ Vừa Khách)
- **Địa chỉ:** `88 Võ Văn Tần, Q.3, TP.HCM` · Lập phiếu ngày `5` · Hạn `5` ngày.
- **1 Dãy (`Dãy 1`) — 1 Phòng trống `X01`** (`18 m²`, `2.000 đ`).
- **Mục đích:** Chứng minh tài khoản **`0988000002`** vừa làm Chủ trọ của nhà riêng, vừa đi thuê `B101` ở nhà người khác; có thể thử tính năng **Xóa vai trò Chủ trọ** mà vẫn giữ nguyên tài khoản Khách thuê ở `B101`.

---

## 1.3. Bốn Khoản Thu Chi Khác có sẵn (cho Biểu đồ 6 tháng & Sổ Thu Chi)

| Nhà trọ | Loại | Nội dung | Số tiền | Thời điểm phát sinh |
| --- | --- | --- | ---: | --- |
| `Khu Trọ QA Chính` | **Chi** | Sửa máy bơm nước tổng *(Thay tụ đề máy bơm)* | `2.000 đ` | Ngày `12` tháng `M-3` |
| `Khu Trọ QA Chính` | **Chi** | Đóng tiền rác khu phố | `1.000 đ` | Ngày `20` tháng `M-1` |
| `Khu Trọ QA Chính` | **Thu** | Bán phế liệu kho | `1.500 đ` | Hôm nay |
| `Khu Trọ Phụ QA` | **Chi** | Mua ổ khóa cổng phụ | `1.000 đ` | Hôm nay |

---

# PHẦN 2: Kịch Bản Luồng Chính (Demo A → Z Từ Trang Trắng)

> **Mục tiêu:** Chứng minh ứng dụng vận hành trọn vẹn một vòng đời thuê trọ thực tế từ lúc chưa có dữ liệu gì cho tới khi nhận chuyển khoản thật qua **VietQR + SePay** và **thanh lý hoàn cọc**, với tổng tiền chuyển khoản thật chỉ **`7.000 đ`** (`3.000 đ` + `4.000 đ`, chuyển về đúng tài khoản của bạn nên không mất tiền).
>
> **Thời gian tập chạy mục tiêu trước hội đồng:** **5–7 phút**.

## 2.1. Chuẩn bị trước khi bắt đầu Luồng chính
1. Chạy `npm run qa --workspace backend -- reset --yes` để CSDL sạch trắng về 0.
2. Nếu demo **chuyển khoản thật SePay**: bật `cloudflared tunnel --url http://127.0.0.1:3000`, đảm bảo `PUBLIC_API_URL` (trong `.env` gốc) và `EXPO_PUBLIC_API_URL` (trong `mobile/.env`) đang trỏ đúng link `.trycloudflare.com` mới nhất.

## 2.2. Bảng dữ liệu mẫu để nhập nhanh (Tổng chuyển thật = `7.000 đ`)

| Hạng mục | Nhập chính xác như sau |
| --- | --- |
| **Chủ trọ** | SĐT `0901000001` · Tên `Nguyễn Văn Chủ` · MK `ChuTro@123` *(lấy OTP 6 số ở dòng `[DEV SMS]` trong Terminal backend)* |
| **Ngân hàng** | Ngân hàng thật có nối SePay · STK thật · Tên không dấu *(app tự bỏ dấu & viết hoa khi gõ)* |
| **Nhà trọ** | `Nhà trọ An Bình` · `123 Nguyễn Văn Cừ, Q.5, TP.HCM` · Lập phiếu ngày `5` · Hạn `5` ngày · Tạo nhanh: `1` dãy, `1` tầng lầu (`Tầng trệt` + `Tầng 1`), `2` phòng/tầng (`A01, A02` ở trệt → `A03, A04` ở tầng 1), `20 m²`, giá **`2.000 đ`** |
| **Dịch vụ** | **Điện** (`100 đ/kWh`) · **Nước** (`200 đ/m³`) · **Khác**: `Wifi + Rác` (`1.000 đ/phòng`, cố định tháng) |
| **HĐ `A01`** *(Vòng đời 2 kỳ)* | Bắt đầu **ngày 01 tháng hiện tại** → 1 năm sau · Giá **`2.000 đ`** · Cọc **`2.000 đ`** · Điện đầu `100` · Nước đầu `10` · Chọn đủ 3 DV · Khách `Trần Thị Khách A`, SĐT **`0902000001`** |
| **HĐ `A02`** *(Trả phòng & thanh lý)* | Bắt đầu **ngày 01 tháng hiện tại** → 6 tháng sau · Giá **`3.000 đ`** · Cọc **`3.000 đ`** · Điện đầu `50` · Nước đầu `20` · Chọn đủ 3 DV · Khách `Lê Văn Khách B`, SĐT **`0902000002`** |

## 2.3. 10 bước trình diễn Luồng chính (Mỗi bước đều có lý do để nói với thầy)

1. **Đăng ký Chủ trọ & xác minh OTP:**
   - *Nói với thầy:* Hệ thống bắt buộc xác minh số điện thoại bằng mã OTP khi đăng ký tài khoản chủ trọ mới.
   - *Làm:* Đăng ký `0901000001` / `ChuTro@123` → lấy OTP từ `[DEV SMS]` → vào app.
2. **Cài Ngân hàng nhận tiền & nối Webhook SePay:**
   - *Nói với thầy:* Mỗi chủ trọ chỉ cần khai báo 1 tài khoản nhận tiền để sinh mã VietQR và kết nối SePay giúp tự động gạch nợ khi tiền về.
   - *Làm:* Vào **Tôi → Tài khoản nhận tiền** (nhập MK xác thực lại → chọn ngân hàng, STK, tên không dấu → đối chiếu → Lưu). Tiếp tục vào **Tôi → Kết nối biến động số dư** → copy URL Webhook & API Key dán sang trang SePay → bấm **Hoàn tất**.
3. **Tạo Nhà trọ 3 cấp (Dãy → Tầng → Phòng) & Thiết lập Dịch vụ:**
   - *Nói với thầy:* Giúp chủ trọ khởi tạo hàng loạt phòng có đánh số nối tiếp qua các tầng và bộ dịch vụ cơ bản ngay trong 1 luồng.
   - *Làm:* Tạo `Nhà trọ An Bình` tạo nhanh `4` phòng `A01..A04` → app tự mở màn **Thiết lập dịch vụ cơ bản** → nhập Điện `100 đ`, Nước `200 đ`, Wifi + Rác `1.000 đ` → Lưu 1 lần.
4. **Lập Hợp đồng `A01` & Ghi nhận Bàn giao phòng:**
   - *Nói với thầy:* Lập hợp đồng xong hệ thống tự cấp luôn tài khoản đăng nhập cho khách thuê (mật khẩu ban đầu `123456`), hỗ trợ cả hợp đồng có thời hạn lẫn **Không thời hạn**, và lưu biên bản bàn giao có ảnh làm bằng chứng khi trả phòng.
   - *Làm:* Mở `Phòng A01` → **Lập hợp đồng** theo bảng mẫu (có thể chỉ thêm chip **Không thời hạn** ở ô Ngày kết thúc) → Lưu → vào chi tiết hợp đồng bấm **Bàn giao nhận phòng** ghi chú + ảnh.
5. **Khách thuê A đăng nhập lần đầu, xác minh OTP & Đổi mật khẩu:**
   - *Nói với thầy:* Vì tài khoản khách do chủ trọ tạo hộ nên lần đầu đăng nhập bắt buộc xác minh OTP và đổi mật khẩu riêng để bảo mật.
   - *Làm (trên trình duyệt Web):* Đăng nhập `0902000001` / `123456` → nhập OTP `[DEV SMS]` → vào **Tôi → Đổi mật khẩu** thành `Khach@123`.
6. **Phiếu Kỳ 1 (`3.000 đ`) & Thanh toán thật VietQR + SePay tự gạch nợ:**
   - *Nói với thầy:* Tháng đầu hợp đồng chỉ thu tiền phòng (`2.000 đ`) + dịch vụ cố định (`1.000 đ`), chưa thu điện nước công tơ vì khách chưa ở hết tháng. Cả Chủ trọ lẫn Khách thuê đều mở/chia sẻ được mã VietQR kèm sẵn số tiền và mã tham chiếu `PBP...`.
   - *Làm:* **[Chủ trọ]** `Thu phí → Phiếu phí` → lập & phát hành phiếu `A01` (`3.000 đ`, mã `PBP000001`; có thể chỉ nút **Xem / Chia sẻ mã VietQR** ngay trên máy Chủ trọ). **[Khách A]** mở phiếu → **Thanh toán VietQR** → dùng app ngân hàng quét chuyển thật **`3.000 đ`** → đứng yên 4–8 giây màn hình tự báo **"Đã thanh toán thành công!"**.
7. **Báo Sự cố có chi phí Khách chịu & Khách tự gửi Chỉ số cuối tháng:**
   - *Nói với thầy:* Mọi chi phí sửa chữa khách chịu sẽ tự cộng vào hóa đơn kỳ sau; khách cũng có thể tự chụp ảnh gửi chỉ số điện nước nhưng phải qua chủ trọ duyệt.
   - *Làm:* **[Khách A]** gửi sự cố `"Vỡ vòi xịt"` → **[Chủ trọ]** tiếp nhận → hoàn tất với chi phí **`1.000 đ`, Bên chịu: Khách thuê**. Tiếp theo **[Khách A]** bấm **Gửi chỉ số điện nước** (`Điện: 110`, `Nước: 15`) → **[Chủ trọ]** mở khối yêu cầu trên Trang chủ bấm **Duyệt & chốt chỉ số**.
8. **Phiếu Kỳ 2 (`6.000 đ`) & Thanh toán hỗn hợp Tiền mặt `2.000 đ` + VietQR `4.000 đ`:**
   - *Nói với thầy:* Sang kỳ sau phiếu tự gom đủ 5 khoản (tiền phòng `2.000` + điện `1.000` + nước `1.000` + wifi `1.000` + sự cố `1.000` = `6.000 đ`) và hỗ trợ trả nhiều lần nhiều hình thức.
   - *Làm:* **[Chủ trọ]** ở `Phiếu phí` bấm **`Sau ›`** qua tháng kế tiếp → lập & phát hành cho `A01` → bấm **Thu tiền mặt `2.000 đ`** (còn thiếu `4.000 đ`). **[Khách A]** mở VietQR thấy tự điền đúng **`4.000 đ`** còn thiếu → quét chuyển thật `4.000 đ` → tự báo thành công.
9. **Thu chi khác, Thông báo chung & Đối chiếu Thống kê:**
   - *Nói với thầy:* Tổng hợp được cả khoản chi ngoài hóa đơn và thông báo chung cho cả nhà trọ.
   - *Làm:* **[Chủ trọ]** thêm 1 khoản chi `"Mua bóng đèn hành lang"` `1.500 đ`, gửi 1 thông báo chung, mở **Thống kê** chỉ thấy `Thực thu 9.000 đ`, `Tổng chi 1.500 đ`, `Chênh lệch +7.500 đ`.
10. **Trả phòng & Thanh lý hoàn cọc ngay trong ngày (`Phòng A02`):**
    - *Nói với thầy:* Khi người đứng tên hợp đồng báo trả phòng, hệ thống tự tính tiền phòng theo số ngày ở thực tế chia cho số ngày của tháng (`28/29/30/31`), chốt điện nước cuối kỳ, tự đối trừ tiền cọc để ra rõ ai trả ai (và có sẵn nút **Phạt mất cọc** nếu khách vi phạm hợp đồng).
    - *Làm:* **[Chủ trọ]** lập nhanh HĐ `A02` (`3.000 đ`, cọc `3.000 đ`, khách `0902000002`) → **[Khách B]** đăng nhập bấm **Yêu cầu trả phòng** chọn hôm nay → **[Chủ trọ]** xác nhận ngày chấm dứt hôm nay → **Lập phiếu thanh lý** (Điện cuối `55`, Nước cuối `22`) → Phát hành.
    - *Kết quả:* `A02` tự về **Trống**, hợp đồng sang **Đã thanh lý**, phiếu hiện rõ kết quả hai chiều (từ ngày `1–15` trong tháng là **Hoàn lại cho khách `100 đ`**; từ ngày `16` trở đi tiền phòng kỳ lẻ cao hơn nên khách đóng thêm nhẹ), tiền cọc đang giữ tự giảm tương ứng.

---

# PHẦN 3: Kịch Bản Trình Bày Sau Khi Nạp Dữ Liệu Mẫu QA (`seed` + `cron`)

> **Thời gian trình bày mục tiêu:** **2–3 phút** ngay sau khi xong Phần 2 (hoặc bất cứ khi nào thầy hỏi sâu vào các tình huống khó).

## Bước 0 — Câu chuyển cảnh mượt & Nạp dữ liệu mẫu
- **Câu nói với thầy:**
  > *"Dạ vừa rồi là luồng vận hành chính từ lúc tạo nhà trọ đến khi nhận chuyển khoản thật và thanh lý. Để thầy thấy rõ hơn các tình huống thực tế dài hạn như **báo cáo 6 tháng, công nợ quá hạn, chống cộng trùng chuyển khoản, hệ thống tự động lập phiếu/nhắc hạn hằng ngày và phân quyền 2 vai trò**, em xin nạp bộ dữ liệu mẫu nhiều tháng để trình bày nhanh ạ."*
- **Thao tác:** Gõ lệnh ở Terminal:
  ```powershell
  npm run qa --workspace backend -- seed --fresh --yes
  ```
  Sau đó đăng nhập tài khoản Chủ trọ QA: **`0988000001`** / **`123123123`**.

---

## Bước 1 — Trình bày `Thống kê thu chi` (Biểu đồ 6 tháng, lọc nhiều nhà & Sổ dòng tiền)
- **Lý do nghiệp vụ (nói với thầy):** Khi mới tạo nhà trọ ở Phần 2 chỉ có dữ liệu 1 ngày nên chưa thấy xu hướng; thực tế chủ trọ quản lý nhiều khu cần theo dõi doanh thu nhiều tháng, lọc riêng từng khu và kiểm tra lại từng đồng tiền vào/ra.
- **Thao tác:**
  1. Vào tab **Thống kê**.
  2. Chỉ khung **Phạm vi & thời gian**: hiện đầy đủ `Tất cả nhà trọ`, `Khu Trọ QA Chính` và `Khu Trọ Phụ QA` — chạm thử giữa các nút để thấy số liệu đổi ngay theo từng nhà.
  3. Cuộn xuống chỉ **Biểu đồ Xu hướng 6 tháng** (cột xanh Thu vs cột cam Chi từ dữ liệu 5 tháng của `P101` và thu chi khác) và **Cơ cấu nguồn thu**.
  4. Chuyển sang tab con **Dòng tiền**: chỉ mọi khoản thu/chi gom theo ngày, chạm thử 1 dòng để app nhảy thẳng vào đúng hóa đơn / sự cố / khoản thu chi gốc.

---

## Bước 2 — Trình bày `Công nợ` quá hạn & xử lý `Đối soát` chống cộng trùng (`P102`)
- **Lý do nghiệp vụ (nói với thầy):** Ngoài đời dễ xảy ra 2 vấn đề lớn về tiền: *(1)* khách trễ hạn thanh toán nhiều kỳ, và *(2)* chủ trọ vừa duyệt tay khoản chuyển khoản xong thì hệ thống ngân hàng (SePay) lại báo giao dịch đó về — nếu tự cộng thêm sẽ làm sai sổ sách thành trả gấp đôi.
- **Thao tác:**
  1. Vào tab **Thu phí**, chỉ ngay thanh 4 nút trên cùng đều có số đếm công việc chưa xong (`Chỉ số (5)`, `Phiếu phí (4)`, `Công nợ (2)`, `Đối soát (1)`) để chủ trọ nhìn lướt là biết ngay việc nào cần làm.
  2. Bấm **Công nợ (2)**: chỉ `P102` có phiếu `3.700 đ` gắn nhãn đỏ **Quá hạn** (trễ 5 ngày) và nút **Nhắc nợ** (hoặc **Nhắc tất cả**).
  3. Bấm **Đối soát (1)**: chỉ thẻ `2.000 đ · Cần đối chiếu` của `P102` kèm cảnh báo màu cam *"Phiếu PBP000007 đã có khoản chuyển khoản 2.000 đ được xác nhận thủ công..."*.
  4. Chạm vào thẻ `2.000 đ` đó → chỉ 3 hướng xử lý an toàn → chọn **Khớp với khoản chuyển khoản đã xác nhận thủ công** rồi lưu → thấy `Cần đối chiếu` về `(0)` và tổng tiền đã trả của `P102` **không bị cộng gấp đôi**.

---

## Bước 3 — Chạy `cron today` (Chứng minh tự động hóa hằng ngày lúc `00:30`)
- **Lý do nghiệp vụ (nói với thầy):** Thay vì bắt chủ trọ phải nhớ ngày lập phiếu của từng khu hay nhớ từng hợp đồng sắp hết hạn, máy chủ tự chạy 1 ca kiểm tra vào `00:30` mỗi sáng. Lúc bảo vệ ta không thể đợi đến nửa đêm nên dùng lệnh kích hoạt ngay ca kiểm tra của hôm nay.
- **Thao tác:**
  1. Gõ ở Terminal:
     ```powershell
     npm run qa --workspace backend -- cron today
     ```
     *(Lưu ý: nếu ngày demo rơi vào ngày `29`, `30` hoặc `31`, chạy thêm `npm run qa --workspace backend -- cron YYYY-MM-28` với `YYYY-MM` là tháng hiện tại vì ngày lập phiếu tối đa là ngày `28`.)*
  2. Quay lại app bấm biểu tượng **Chuông thông báo** ở góc trên bên phải: thấy hệ thống tự bắn đủ 4 thông báo mới:
     - **`Đã lập 4 phiếu báo phí nháp`** (`P101, P103, P104, P105`).
     - **`Hợp đồng phòng P103 sắp hết hạn`** (còn đúng 30 ngày).
     - **`Hợp đồng phòng P104 đã quá hạn`** (quá ngày kết thúc 15 ngày).
     - **`Phòng P105 đến ngày trả phòng`** (hôm nay là ngày chấm dứt).
  3. Bấm trực tiếp vào thông báo **`Đã lập 4 phiếu báo phí nháp`**: app tự chuyển thẳng vào tab **Thu phí → Phiếu phí**.

---

## Bước 4 — Thử `Phát hành nhanh` & xem app tự chặn phiếu thiếu chỉ số (`P103`, `P105`)
- **Lý do nghiệp vụ (nói với thầy):** Theo quy tắc nhà trọ thực tế (**tiền phòng thu TRƯỚC cho tháng hiện tại `M`, điện nước thu SAU của tháng trước `M-1`** — ví dụ phiếu Tháng 12 thu điện nước Tháng 11), nếu phòng nào quên chốt tháng `M-1` (`P103`, `P105`), app phải chặn phát hành để chủ trọ không gửi nhầm hóa đơn thiếu tiền cho khách, đồng thời có nút nhảy thẳng về đúng kỳ `M-1` để chốt bổ sung.
- **Thao tác:**
  1. Ngay tại tab **Phiếu phí (kỳ hiện tại `M`)**, chỉ cho thầy thấy `P101` & `P104` ở trạng thái **Nháp** (đủ chỉ số tháng `M-1`), còn `P103` & `P105` có cảnh báo vàng **Nháp (thiếu chỉ số tháng `M-1`)** cùng nút nối tắt **Chốt chỉ số cho phiếu này**.
  2. Bấm nút **Phát hành nhanh (2 phiếu đủ chỉ số)** → xác nhận.
  3. Chỉ kết quả: `P101` và `P104` chuyển ngay sang **Chờ thanh toán** (tăng số đếm ở tab **Công nợ**), còn `P103` và `P105` vẫn được giữ an toàn ở trạng thái **Nháp (thiếu chỉ số)**.

---

## Bước 5 — Duyệt `Yêu cầu từ khách thuê` (`P105`) & Quy tắc chặn kỳ sau ngày trả phòng
- **Lý do nghiệp vụ (nói với thầy):** Khách thuê có thể tự chụp ảnh gửi chỉ số điện nước và gửi yêu cầu thêm người ở cùng để giảm việc nhập tay cho chủ trọ, nhưng mọi yêu cầu đều ở trạng thái **Chờ duyệt** (chưa tự động có hiệu lực cho đến khi chủ trọ xác nhận).
- **Thao tác:**
  1. Về tab **Trang chủ**, chỉ mục **Yêu cầu từ khách thuê**: có sẵn `1 chỉ số điện nước chờ duyệt` (`408 / 42` tháng hiện tại `M` của `P105`) và `1 yêu cầu thành viên chờ duyệt` (`Trần Người Ở Cùng` của `P105`).
  2. Chạm vào từng mục để bấm **Duyệt** (hoặc **Từ chối kèm lý do**).
  3. **Điểm cộng nếu thầy hỏi về `P105`:** Giải thích rằng dù vừa duyệt chỉ số tháng `M` cho `P105`, nhưng nếu sang **Phiếu phí tháng `M+1`** sẽ **không có `P105`** — vì `P105` đã chốt ngày trả phòng trong tháng `M` (`ngayChamDut = hôm nay`), nên app tự chặn lập phiếu định kỳ tháng sau và đưa phần điện nước tháng `M` vào **Phiếu thanh lý** khi trả phòng.

---

## Bước 6 — *(Tùy chọn)* Tài khoản 2 vai trò & Bảng Hỏi – Đáp nhanh trước hội đồng
- **Thử nhanh 2 vai trò (15 giây):** Đăng xuất `0988000001`, đăng nhập **`0988000002`** / **`123123123`** → vào tab **Tôi** bấm **Chuyển sang giao diện Khách thuê / Chủ trọ** trong 1 chạm (vừa thấy `Nhà trọ Xóa Thử` ở vai Chủ trọ, vừa thấy phòng đang thuê `B101` ở vai Khách thuê).

### Bảng trả lời nhanh 7 câu hội đồng hay hỏi nhất

| Câu hỏi của thầy / hội đồng | Cách trả lời ngắn gọn, chắc điểm |
| --- | --- |
| **1. Sao cài Docker làm gì?** | *"Dạ để đóng gói sẵn MySQL cho gọn và đồng nhất môi trường; lỡ đổi máy tính hay bảo vệ trên máy khác chỉ cần mở Docker Desktop rồi chạy `docker compose up -d` là có ngay database đúng phiên bản, không phải cài tay dễ lỗi."* |
| **2. Sao Cron phải chạy mỗi ngày lúc `00:30` thay vì đặt báo thức riêng cho từng phòng?** | *"Dạ giống một cô thư ký mỗi sáng `00:30` mở sổ database dò 1 lượt xem hôm nay trúng ngày lập phiếu của nhà nào hay hợp đồng nào tới hạn. Cách này rất nhẹ, không bị sai sót khi chủ trọ/khách đổi ngày liên tục và không bị mất lịch khi máy chủ khởi động lại."* |
| **3. Sao phiếu Tháng 12 lại thu tiền điện nước của Tháng 11?** | *"Dạ theo đúng thực tế thuê trọ: tiền phòng thu trước cho tháng mới, còn điện nước thì đầu tháng chưa xài hết nên thu sau dựa trên chỉ số đã chốt cuối tháng trước. Nếu phòng nào quên chốt tháng trước thì app khóa không cho phát hành phiếu."* |
| **4. Chủ trọ sửa hóa đơn đã phát hành rồi thì lấy gì làm bằng chứng minh bạch với khách?** | *"Dạ khi sửa phiếu đã phát hành, app bắt buộc nhập lý do, gửi thông báo cho khách và tự ghi vết vào bảng Nhật ký thay đổi (`NHATKYTHAYDOI`) lưu rõ giá cũ, giá mới, thời điểm và lý do sửa — cả hai bên đều xem lại được."* |
| **5. Lỡ xóa phòng hoặc xóa dịch vụ đang dùng thì có mất hóa đơn cũ không?** | *"Dạ phòng đang thuê hoặc đang giữ chỗ bị hệ thống chặn không cho xóa. Còn dịch vụ đang dùng nếu xóa sẽ có cảnh báo rõ và chỉ gỡ khỏi hợp đồng hiện tại, toàn bộ hóa đơn cũ vẫn giữ nguyên tên khoản, số tiền và chỉ số lịch sử."* |
| **6. Khách dọn đi rồi có vào xem trộm thông tin phòng cũ được không?** | *"Dạ hệ thống phân biệt rõ 2 trường hợp: thành viên rời phòng giữa chừng (như `0988000006` ở `P103`) sẽ bị khóa quyền xem tiếp hợp đồng và hóa đơn mới; còn khách ở đến lúc thanh lý (như `0988000009` ở `P108`) vẫn xem lại được biên bản và phiếu thanh lý của riêng mình."* |
| **7. Bạn ở ghép có tự báo trả phòng được không? Hợp đồng không thời hạn xử lý thế nào?** | *"Dạ chỉ người đứng tên hợp đồng (`laNguoiDungTen = true`) mới được gửi hoặc hủy yêu cầu trả cả phòng; thành viên ở ghép chỉ được đề xuất thêm/sửa thông tin thành viên chờ chủ duyệt và không xem được CCCD/quê quán của bạn cùng phòng. Với hợp đồng không thời hạn, trường `ngayKetThuc` để `NULL` nên hệ thống vẫn lập phiếu định kỳ bình thường và tự bỏ qua các tác vụ nhắc hết hạn/quá hạn hợp đồng."* |
