# TIEN_DO.md — Bàn giao tiến độ (đọc file này đầu tiên khi tiếp tục dự án)

Cập nhật lần cuối: 2026-11-29. **Ai làm xong một task thì sửa mục "Trạng thái hiện tại" và thêm một dòng vào "Nhật ký".** Quy tắc chung nằm ở `AGENTS.md`.

## Trạng thái hiện tại

- **Nhánh làm việc:** `docs/dong-bo-nghiep-vu-moi` (chưa push, chưa tạo PR; nhánh gốc `main`). Mọi thay đổi đã commit; xem `git log --oneline`.
- **Đã xong:**
  - Đặc tả nghiệp vụ mới (`docs/SPEC_LUAN_VAN.md`), schema 20 bảng khớp đặc tả (migration `dong_bo_nghiep_vu_moi`), `backend/prisma/RANG_BUOC_SERVICE.md`, `backend/QUY_UOC_TRIEN_KHAI.md`, `docs/SCREEN_INVENTORY.md`, `mobile/PRODUCT.md` (cho Impeccable).
  - **Nhóm A (tài khoản, đăng nhập) — xong backend và mobile, đã bấm thử thật trên trình duyệt:**
    - SCR-01 splash, SCR-02 màn chào, SCR-03 đăng nhập (tự chọn vai trò, nhớ vai trò gần nhất), SCR-04 đăng ký Chủ trọ ("Đăng ký ngay" → hộp xác nhận "Hủy/Gửi OTP" → nhập OTP ngay trên màn đăng ký → vào thẳng app), SCR-05 OTP (phiên hết hạn vẫn ở màn OTP, "Gửi lại mã" sau 60 giây xin phiên mới), SCR-06 quên mật khẩu.
    - SCR-07 mục "Tôi": họ tên + số điện thoại, nút bút chì mở popup SCR-08 sửa họ tên, hàng "Đổi mật khẩu", nút "Chuyển sang giao diện …" (chỉ khi có hai vai trò), "Đăng xuất" ở cuối. SCR-09 đổi mật khẩu xong hiện thông báo rồi tự về Trang chủ. SCR-10 popup xác thực lại (component sẵn, chưa màn nào dùng).
    - Thanh tab theo vai trò; các tab ngoài Nhóm A ghi "Sẽ có ở nhóm sau".
  - **Nhóm B backend — xong toàn bộ API và kiểm thử trên `quan_ly_nha_tro_test`:**
    - `@lvtn/shared`: thêm enum Nhóm B (`TrangThaiPhong`, `LoaiDichVu`, `CachTinhDichVu`, `TrangThaiDichVu`), `NHA_TRO_CONFIG` và danh sách 35 ngân hàng chuẩn VietQR/NAPAS kèm mã BIN 6 số.
    - Tài khoản nhận tiền (`/api/account/bank`, bắt buộc `reAuthToken`, chỉ nhận mã BIN trong danh sách VietQR, STK số, tên chủ TK viết hoa không dấu) và webhook biến động số dư (`/api/account/webhook*`, Cách B: lưu ngay khóa khi kết nối, xem `CAN_SUA_LUAN_VAN.md`).
    - Quản lý nhà trọ (`/api/nha-tro`, gồm `DELETE /api/nha-tro/:maNhaTro` chỉ xóa nhà trọ hoàn toàn trống, xem `CAN_SUA_LUAN_VAN.md`), phòng (`/api/nha-tro/:maNhaTro/phong`, `/api/phong/*`: tạo đơn lẻ/hàng loạt trong transaction, lọc/tìm kiếm/sắp xếp tự nhiên, giữ chỗ/bỏ giữ chỗ lưu riêng `ghiChuGiuCho`, tạm ngừng/mở lại), dịch vụ & đơn giá (`/api/nha-tro/:maNhaTro/dich-vu`, `/api/dich-vu/*`: ma trận loại–cách tính, khóa transaction chống trùng 2 `DIEN` hoặc 2 `NUOC` công tơ, đổi đơn giá không ghi nhật ký, ngừng không xóa).
  - **Nhóm B mobile (`SCR-11` đến `SCR-24`, bổ sung mục Chủ trọ tại `SCR-07`) — xong và đã bấm thử thật toàn bộ luồng trên trình duyệt (`http://localhost:8082`):**
    - `SCR-11` Trang chủ Chủ trọ (yêu cầu tạo nhà trọ đầu tiên khi chưa có nhà trọ, tổng quan 4 trạng thái phòng, nhắc việc cần thiết lập, lối tắt), `SCR-12` bộ chọn nhà trọ đang làm việc ở Topbar, `SCR-13` Danh sách Nhà trọ của tôi, `SCR-14` Thêm / Cập nhật / Xóa nhà trọ trống (kèm `ConfirmDialog` cảnh báo và chặn xóa khi còn dữ liệu).
    - `SCR-15` Thiết lập tài khoản ngân hàng nhận tiền (qua `SCR-10`, chọn ngân hàng từ danh sách BIN VietQR trong `@lvtn/shared`, bước đối chiếu trước khi lưu), `SCR-16` Kết nối thông báo biến động số dư (Cách B: lưu ngay khi tạo khóa, sao chép URL/khóa, nút Hoàn tất đóng màn, Ngắt kết nối qua `SCR-10`).
    - `SCR-17` Danh sách Dịch vụ & Đơn giá, `SCR-18` Thêm dịch vụ (tự khóa/lọc cách tính hợp lệ), `SCR-19` Popup cập nhật đơn giá; `SCR-20` Danh sách Phòng (tìm kiếm, lọc trạng thái & khu/dãy), `SCR-21` Thêm phòng đơn lẻ / hàng loạt có bản xem trước tên, `SCR-22` Chi tiết phòng, `SCR-23` Chỉnh sửa phòng, `SCR-24` Popup đánh dấu giữ chỗ (không lưu tiền).
    - Bổ sung `REAUTH_TOKEN_KHONG_HOP_LE` vào danh sách bỏ qua auto-refresh token ở `mobile/src/lib/api.ts`.
  - **Nhóm C (Hợp đồng, thành viên, tạo/liên kết tài khoản Khách thuê & bàn giao nhận phòng) — xong backend và mobile, đã bấm thử thật trên trình duyệt (`http://localhost:8082`):**
    - `@lvtn/shared`: thêm enum Nhóm C (`TrangThaiHopDong`, `LoaiGhiNhanChiSo`, `LoaiHinhAnhHopDong`, `LoaiDoiTuongNhatKy`, `LoaiThongBao`) và `HOP_DONG_CONFIG`.
    - Backend: API tải ảnh `/api/uploads` + phục vụ tĩnh `/uploads` (dùng `multer` kiểm tra magic bytes JPG/PNG/WEBP, giới hạn 5 MB); helper ngày `Asia/Ho_Chi_Minh` và helper lưu thông báo; chuẩn hóa phân quyền Chủ trọ theo dữ liệu tài khoản (`requireLandlordAccount`, kịch bản `4.1.13 TC 1 d`); module `/api/hop-dong`, `/api/phong/:maPhong/hop-dong`, `/api/nha-tro/:maNhaTro/hop-dong`, `/api/khach-thue/hop-dong` (lập hợp đồng `2.3.1.15` với khóa `PHONG FOR UPDATE` ngay đầu transaction chống trùng lặp đồng thời, chỉ số `BAN_DAU`, tối đa 1 dịch vụ `NUOC` theo `CAN_SUA_LUAN_VAN.md`, cảnh báo vượt số người tối đa `409 CANH_BAO_VUOT_SO_NGUOI`, tạo/liên kết tài khoản Khách thuê `2.3.1.16`, gia hạn/điều chỉnh `2.3.1.30` ghi `NHATKYTHAYDOI` & thông báo thành viên đang ở, ghi nhận `ngayRoi` thu hồi quyền xem & ẩn PII thành viên khác theo `2.3.1.21`, sửa bàn giao nhận phòng `SCR-29`, cùng 2 tác vụ nhắc hạn hợp đồng `notifyExpiringContracts` & `notifyOverdueContractsMonthly`).
    - Mobile: hỗ trợ upload ảnh qua `expo-image-picker`, chọn ngày `DD/MM/YYYY`, `SCR-22` (nút Lập hợp đồng / Xem chi tiết hợp đồng), `SCR-25` Lập hợp đồng mới, `SCR-26` Popup thông tin tài khoản Khách thuê + sao chép mật khẩu ban đầu, `SCR-27` Chi tiết hợp đồng, `SCR-28` Gia hạn & Điều chỉnh hợp đồng, `SCR-29` Biên bản bàn giao nhận phòng, `SCR-62` Modal Nhật ký thay đổi, `SCR-63` Xem ảnh toàn màn hình và `SCR-65` báo lỗi quyền thư viện ảnh.
    - Thư viện bổ sung mới: `multer` (+ `@types/multer`) ở `backend` để nhận và kiểm tra tệp ảnh lưu vào `uploads/`; `expo-image-picker` ở `mobile` để chọn hình ảnh từ thư viện thiết bị/trình duyệt.
  - Test backend 29/29 đạt (Nhóm A 16/16 + Nhóm B 6/6 + Nhóm C 7/7 trên `quan_ly_nha_tro_test`); `npm run typecheck` (3 workspace) và `npx expo lint` (0 lỗi, 0 cảnh báo) đều đạt.
- **Đang làm:** không có.
- **Bước tiếp theo:**
  1. **Nhóm D (Chỉ số điện nước, Phiếu báo phí, Thanh toán VietQR, Webhook đối soát SePay, Công nợ — `SCR-30` đến `SCR-41`)** — chú ý gắn `node-cron` chạy 00:30 (`Asia/Ho_Chi_Minh`) gọi các tác vụ định kỳ (kèm `notifyExpiringContracts` & `notifyOverdueContractsMonthly` đã viết sẵn ở Nhóm C), chuẩn hóa webhook SePay (chủ dự án đã thử kết nối thành công với MBBank).
  2. Sau đó Nhóm E (Trả phòng & Thanh lý hợp đồng — `SCR-42`, `SCR-43`), Nhóm F (Sự cố, Thu chi, Thống kê, Thông báo), Nhóm G (Giao diện Khách thuê).
  3. Trau chuốt giao diện bằng Impeccable khi đã có nhiều màn (chưa có `DESIGN.md`).
- **Quyết định còn mở:** không có.
- **Chỗ app làm khác luận văn:** ghi ở `CAN_SUA_LUAN_VAN.md` (chủ dự án dùng để sửa LVTN.docx).
- **Giới hạn đã biết:** dữ liệu đăng ký chờ OTP lưu trên RAM máy chủ (mất khi khởi động lại, 10 phút); SMS OTP đang giả lập (in `[DEV SMS]` ra cửa sổ backend, chặn ở production); đăng ký thiết bị nhận thông báo đẩy và `node-cron` 00:30 chưa kích hoạt (mới có 2 hàm nhắc hạn hợp đồng thuần để kiểm thử); chưa thử trên điện thoại thật; giao diện Khách thuê (`SCR-53`–`SCR-61`) chưa dựng nên chưa bấm thử chuyển sang giao diện Khách thuê trên trình duyệt (đã kiểm phân quyền qua test tự động backend).

## Cách chạy và kiểm tra

```bash
docker compose up -d                      # MySQL 8.4, cổng 3307
npm run dev --workspace backend           # API cổng 3000, OTP giả hiện ở cửa sổ này
cd mobile && npx expo start --web -c      # web ở http://localhost:8081, cần mobile/.env: EXPO_PUBLIC_API_URL=http://127.0.0.1:3000
npm test --workspace backend              # dùng database riêng quan_ly_nha_tro_test
npm run typecheck --workspace backend     # cũng chạy cho mobile và @lvtn/shared
cd mobile && npx expo lint
```

- Đổi schema: phải có đồng ý của chủ dự án, rồi `prisma migrate dev` (xem `AGENTS.md` mục 4). Sinh lại `docs/SCHEMA_20_BANG.md` bằng `node scripts/extract-schema.mjs`.
- **Lỗi hay gặp:**
  - "Chưa cấu hình địa chỉ máy chủ": thiếu `mobile/.env` hoặc expo chạy trước khi có file đó → tắt expo, chạy lại với `-c`.
  - "Requiring unknown module …" (Server Error của Metro): xảy ra sau khi xóa/đổi tên file màn hình trong lúc expo đang chạy → tắt expo, chạy lại `npx expo start --web -c`, tải lại trang.
  - "Unmatched Route" sau khi đăng nhập: mỗi nhóm route cần có `index` (đã có `(app)/index.tsx`); thêm nhóm mới thì nhớ điều này.
  - Lỗi `TS2345` (`"/nha-tro"` vs `"/nha-tro/index"`) khi chạy `npm run typecheck` sau khi sửa file trong `mobile/src/app/` lúc `expo start` đang chạy trên Windows (do watch mode của Expo Router dùng dấu `\` nên sinh nhầm `.expo/types/router.d.ts`): tắt `expo start` và bật lại `npm run web --workspace mobile` để sinh lại `.expo/types/router.d.ts`, rồi tắt trước khi chạy `typecheck`.
- **Tự thử giao diện trước khi báo xong** (bắt buộc với mọi thay đổi mobile): mở web, bấm đủ luồng vừa sửa. Cần mã OTP thì đọc dòng `[DEV SMS]` ở cửa sổ backend. Tạo tài khoản thử thì xóa đi sau khi thử xong.

## Nếu hết quota Claude/Codex và chỉ còn Antigravity

Mở Antigravity ở thư mục `E:\quan-ly-nha-tro` rồi gửi: "Đọc AGENTS.md và TIEN_DO.md, rồi làm Bước tiếp theo số 1. Chia nhỏ, làm đúng phạm vi, chạy lệnh kiểm tra và tự thử trên trình duyệt, cập nhật TIEN_DO.md khi xong, không commit nếu tôi chưa bảo." Mọi quy tắc và trạng thái nằm trong hai file này nên không cần giải thích lại.

## Nhật ký

- 2026-11-26: khung monorepo; schema 20 bảng đầu tiên; Nhóm A backend (JWT, OTP giả lập, đăng ký, đăng nhập, quên/đổi mật khẩu, hồ sơ, re-auth) với bộ test tự động.
- 2026-11-29: thay đặc tả bằng bản nghiệp vụ mới; sửa schema 11 bảng và migration; đăng nhập không còn tham số `vaiTro` (có `vaiTroGanNhat` tùy chọn và `/api/auth/switch-role`); sửa lỗi cooldown OTP; chốt quy tắc vai trò Khách thuê (rời giữa chừng mất quyền xem, ở đến thanh lý vẫn xem lịch sử, hai vai trò đã rời hết thì vào thẳng Chủ trọ); bỏ danh sách thu hồi token trên RAM (máy chủ không lưu phiên, giữ `pwv`); mobile SCR-01 đến SCR-10; cài RTK, CodeGraph, Impeccable.
- 2026-11-29: luồng đăng ký mới; sửa kẹt màn OTP khi phiên hết hạn (giữ màn OTP, gửi lại mã xin phiên mới; script `scripts/check-mobile-otp-recovery.ts`); sửa lỗi "Unexpected text node" và "Unmatched Route"; kiểm thật trên trình duyệt.
- 2026-11-29: gọn mục Tôi (bút chì sửa họ tên, bỏ màn Thông tin tài khoản); đổi mật khẩu xong tự về Trang chủ; thêm `CAN_SUA_LUAN_VAN.md`; kiểm thật trên trình duyệt.
- 2026-11-29: Nhóm B backend — thêm enum và danh sách 35 ngân hàng VietQR ở `@lvtn/shared`; API tài khoản nhận tiền, kết nối webhook Cách B (ghi `CAN_SUA_LUAN_VAN.md`), quản lý nhà trọ, phòng, dịch vụ & đơn giá; viết và chạy bộ test tích hợp Nhóm B (tổng 22/22 test backend đạt trên `quan_ly_nha_tro_test`).
- 2026-11-29: Thêm `DELETE /api/nha-tro/:maNhaTro` (chỉ xóa nhà trọ trống, ghi `CAN_SUA_LUAN_VAN.md`, cập nhật `SCR-14` trong `docs/SCREEN_INVENTORY.md`); hoàn thiện toàn bộ Mobile Nhóm B (`SCR-11`–`SCR-24`, bổ sung mục Chủ trọ vào `SCR-07`, sửa bỏ qua auto-refresh cho `REAUTH_TOKEN_KHONG_HOP_LE` ở `mobile/src/lib/api.ts`); bấm thử thật trên trình duyệt qua Expo Web (`http://localhost:8082`) và dọn tài khoản thử `0944440099`; kiểm tra chốt cuối `typecheck`, `expo lint` và `22/22` test backend đạt.
- 2026-11-29: Hoàn thiện **Nhóm C (Backend + Mobile + Test)** — cài `multer` (`backend`) và `expo-image-picker` (`mobile`), API `/api/uploads`, phân quyền Chủ trọ theo dữ liệu tài khoản (`requireLandlordAccount`), đầy đủ API hợp đồng/thành viên/tài khoản Khách thuê/bàn giao/nhắc hạn và kiểm thử tích hợp `group-c.test.ts` (sửa lỗi khóa giao dịch đồng thời `PHONG FOR UPDATE`); dựng `SCR-25`–`SCR-29`, `SCR-26`, `SCR-62`, `SCR-63`, `SCR-65` và cập nhật `SCR-22`; kiểm thử trọn luồng trên Expo Web (`http://localhost:8082`, có upload ảnh bàn giao, xem toàn màn hình, gia hạn/đánh dấu rời và nhật ký thay đổi) rồi dọn sạch dữ liệu & ảnh thử (`0944440096`–`0944440098`); chốt cuối `typecheck` (3 workspace), `expo lint` (0 lỗi, 0 cảnh báo) và `29/29` test backend đều đạt.
