# Nhật ký tiến độ dự án — Ứng dụng quản lý nhà trọ

## 2026-11-26

### Đã xong trước đó
- Khung monorepo (`backend`, `mobile`, `packages/shared`) — commit `2303cdc`, `553953a`
- Schema 20 bảng theo đặc tả 3.1.3 & migration khởi tạo `init` trên MySQL Docker cổng 3307 — commit `c9209ad`, `b0649f7`
- Nạp `.env` từ thư mục gốc cho backend và Prisma — commit `51644c0`

### Việc đã xong hôm nay (Nhóm A — Backend)
- **Việc 1 — Nền tảng bảo mật, JWT, xử lý lỗi và enum dùng chung** — commit `8e03646`
  - Bổ sung quy tắc vai trò Khách thuê (`ngayRoi IS NULL` khi xem hợp đồng/phiếu/thông báo) vào `backend/prisma/RANG_BUOC_SERVICE.md`.
  - Tạo `packages/shared/src/auth.ts`, `backend/src/lib/{env,prisma,errors,password,jwt}.ts`, `backend/src/middlewares/auth.ts`, `backend/src/app.ts`.
- **Việc 2 — Dịch vụ giả lập SMS, xử lý mã OTP (`MAOTP`) và database test** — commit `08dd2ff`
  - Tạo `backend/src/lib/sms.ts`, `backend/src/modules/tai-khoan/otp.service.ts` và thiết lập DB test `quan_ly_nha_tro_test` trên MySQL Docker cổng 3307.
- **Việc 3 — API đăng ký Chủ trọ mới, bổ sung vai trò Chủ trọ & xác minh/gửi lại OTP (2.3.1.1)** — commit `6c62862`
  - Tạo `backend/src/modules/tai-khoan/{pending-register.store,auth.validation,auth.service,auth.routes}.ts`, gắn `/api/auth` vào `backend/src/app.ts`.
- **Việc 4 — API đăng nhập theo vai trò, làm mới token, đăng xuất và quên mật khẩu (2.3.1.2 – 2.3.1.4)** — commit `debac38`
  - Bổ sung `/login`, `/refresh`, `/logout`, `/forgot-password/request-otp`, `/forgot-password/reset` và luồng OTP cho đăng nhập lần đầu / quên mật khẩu.
- **Việc 5 — API hồ sơ, cập nhật họ tên, đổi mật khẩu, re-auth (`SCR-10`) & bộ kiểm thử tự động Nhóm A** — đã hoàn thành (sẽ ghi hash commit sau khi commit).
  - Tạo `backend/src/modules/tai-khoan/{account.validation,account.service,account.routes}.ts`, gắn `/api/account` vào `backend/src/app.ts`.
  - Sửa lỗi deadlock InnoDB gap-lock trong `otp.service.ts` (`issueOtp`) bằng `ReadCommitted` và cập nhật theo khóa chính `maOTP`.
  - Hoàn thiện bộ test tự động trên database riêng `quan_ly_nha_tro_test` (cổng 3307).

### Việc tiếp theo
- Triển khai Nhóm A phần Mobile (`SCR-01` đến `SCR-10`) hoặc Nhóm B phần Backend (Quản lý nhà trọ, tài khoản ngân hàng nhận tiền, webhook biến động số dư, dịch vụ & đơn giá).

### Hạn chế / Chỗ đang vướng
- **Danh sách thu hồi refresh token nằm trên RAM, mất khi khởi động lại server** (do giữ nguyên 20 bảng trong `schema.prisma`, không thêm bảng session).
- **Dữ liệu đăng ký tạm chờ xác minh OTP** (gồm mật khẩu đã băm) cũng lưu trên RAM server với thời hạn 10 phút, mất nếu server khởi động lại trong lúc người dùng chưa nhập xong OTP (không đặt mật khẩu hay mật khẩu đã băm vào `otpToken`).
- **Dịch vụ SMS OTP hiện mới giả lập** (in mã OTP ra console ở môi trường phát triển; chặn in OTP và trả lỗi `503` khi `NODE_ENV=production` do chưa kết nối cổng SMS thật).

## 2026-11-29

### Đồng bộ nghiệp vụ mới (nhánh `docs/dong-bo-nghiep-vu-moi`)
- Thay `docs/SPEC_LUAN_VAN.md` bằng bản nghiệp vụ mới nhất (chuyển từ docx, bỏ ảnh, bảng thường dùng bảng markdown; riêng mục 3.1.3 giữ bảng HTML để `scripts/extract-schema.mjs` đọc được). Sinh lại `docs/SCHEMA_20_BANG.md`.
- Viết lại `backend/prisma/RANG_BUOC_SERVICE.md` theo nghiệp vụ mới (bỏ số dòng, chỉ ghi số mục); thêm `backend/QUY_UOC_TRIEN_KHAI.md` (gộp phần hữu ích từ `SPEC.md` của AI khác); cập nhật `docs/SCREEN_INVENTORY.md` và `AGENTS.md`.

### Việc chờ chủ dự án duyệt
- **Sửa schema 11 bảng** cho khớp mục 3.1.3 mới (danh sách đã gửi trong thread). Chưa tạo migration.

### Việc tiếp theo cho Codex sau khi duyệt schema
- Migration + cập nhật `schema.prisma`, `packages/shared`, test Nhóm A.
- Sửa code Nhóm A lệch nghiệp vụ mới: đăng nhập không còn tham số `vaiTro` (mục 2.3.1.2; hệ thống tự chọn giao diện, nhớ vai trò gần nhất trên thiết bị); đăng xuất xóa `maThietBiNhanThongBao` (đã có) và máy chủ không lưu phiên (danh sách thu hồi token trên RAM là bổ sung của Nhóm A, giữ hay bỏ do chủ dự án quyết).

### Đã xong: sửa schema theo nghiệp vụ mới (chủ dự án đã duyệt 11 bảng)
- Migration `20261128200641_dong_bo_nghiep_vu_moi`; `schema.prisma` khớp `docs/SCHEMA_20_BANG.md` (20 bảng).
- Đăng nhập không còn nhận `vaiTro`; nhận tùy chọn `vaiTroGanNhat`; thêm `POST /api/auth/switch-role`.
- Sửa lỗi cooldown OTP bị bỏ qua khi `ngayTao` làm tròn lên (DATETIME(0)).
- Kiểm tra: `prisma validate`, typecheck backend/shared đạt; test backend 16/16 đạt.

### Đã chốt: vai trò Khách thuê và thành viên đã rời (29/11)
- Rời giữa chừng (`ngayRoi` có giá trị): vẫn đăng nhập nhưng mất quyền xem dữ liệu hợp đồng đó. Ở đến lúc thanh lý (`ngayRoi` rỗng): vẫn xem lịch sử. Tài khoản hai vai trò đã rời hết thì vào thẳng Chủ trọ, không còn nút chuyển vai trò. Đã sửa `hasKhachThueRole`, thêm test, cập nhật `RANG_BUOC_SERVICE.md`.

## 2026-11-29 (tiếp)

### Nhóm A — Mobile (SCR-01 đến SCR-10) đã có bản chức năng
- Nền tảng: `mobile/src/lib` (api client, lưu token SecureStore, làm mới phiên), nhóm route `(auth)` và `(app)` có tab theo vai trò.
- SCR-01..06 (splash, chào, đăng nhập, đăng ký/bổ sung vai trò Chủ trọ, OTP, quên mật khẩu); SCR-07..10 (Tôi + chuyển vai trò + đăng xuất, thông tin tài khoản, đổi mật khẩu, popup xác thực lại).
- Kiểm tra bằng script với backend và MySQL test thật; CHƯA thử trên điện thoại/giả lập. Giao diện mới là bản chức năng, chưa trau chuốt bằng Impeccable.

### Việc tiếp theo
- Chủ dự án thử trên điện thoại/web và duyệt Nhóm A; trau chuốt giao diện bằng Impeccable.
- Nhóm B backend: nhà trọ, tài khoản nhận tiền, webhook, dịch vụ và đơn giá.
