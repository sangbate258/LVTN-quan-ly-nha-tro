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
- **Việc 2 — Dịch vụ giả lập SMS, xử lý mã OTP (`MAOTP`) và database test** — đã hoàn thành (sẽ ghi hash commit ở lượt kế).
  - Tạo `backend/src/lib/sms.ts` (giả lập SMS in console khi phát triển; chặn in OTP và báo 503 khi `NODE_ENV=production`).
  - Tạo `backend/src/modules/tai-khoan/otp.service.ts` (OTP 6 số, băm bcrypt, hạn 5 phút, chờ gửi lại 60s, vô hiệu sau 5 lần sai, tiêu thụ OTP nguyên tử trong transaction).
  - Tạo database riêng `quan_ly_nha_tro_test` trên MySQL Docker cổng 3307 và áp dụng migration `init` lên database test (không đụng database chính `quan_ly_nha_tro`).

### Việc tiếp theo
- **Việc 3**: API đăng ký Chủ trọ mới, bổ sung vai trò Chủ trọ, xác minh & gửi lại OTP (mục 2.3.1.1).
- **Việc 4**: API đăng nhập theo vai trò, làm mới token, đăng xuất và quên mật khẩu (mục 2.3.1.2 – 2.3.1.4).
- **Việc 5**: API hồ sơ, cập nhật họ tên, đổi mật khẩu, re-auth (`SCR-10`) và bộ kiểm thử tự động Nhóm A.

### Hạn chế / Chỗ đang vướng
- **Danh sách thu hồi refresh token nằm trên RAM, mất khi khởi động lại server** (do giữ nguyên 20 bảng trong `schema.prisma`, không thêm bảng session).
- **Dữ liệu đăng ký tạm chờ xác minh OTP** (gồm mật khẩu đã băm) cũng lưu trên RAM server với thời hạn 10 phút, mất nếu server khởi động lại trong lúc người dùng chưa nhập xong OTP (không lưu vào `otpToken`).
