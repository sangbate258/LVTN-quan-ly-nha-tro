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
