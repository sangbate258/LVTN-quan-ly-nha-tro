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
  - Test backend 16/16 đạt; typecheck và lint mobile đạt.
- **Đang làm:** không có.
- **Bước tiếp theo:**
  1. **Nhóm B backend** (đặc tả 2.3.1.7 đến 2.3.1.14; ràng buộc trong `RANG_BUOC_SERVICE.md` mục "Tài khoản và vai trò" (phần tài khoản nhận tiền) và "Nhà trọ, phòng và dịch vụ"): tài khoản nhận tiền và kết nối webhook (nằm ở bảng TAIKHOAN, cần popup xác thực lại SCR-10), nhà trọ, phòng (thêm hàng loạt, giữ chỗ, tạm ngừng, tra cứu), dịch vụ và đơn giá. Viết test như `backend/tests/auth-group-a.test.ts`.
  2. Sau đó mobile SCR-11 đến SCR-24 cho Nhóm B (xem `docs/SCREEN_INVENTORY.md`), thêm các mục của Chủ trọ vào SCR-07.
  3. Trau chuốt giao diện bằng Impeccable khi đã có nhiều màn (chưa có `DESIGN.md`).
- **Quyết định còn mở:** không có.
- **Chỗ app làm khác luận văn:** ghi ở `CAN_SUA_LUAN_VAN.md` (chủ dự án dùng để sửa LVTN.docx).
- **Giới hạn đã biết:** dữ liệu đăng ký chờ OTP lưu trên RAM máy chủ (mất khi khởi động lại, 10 phút); SMS OTP đang giả lập (in `[DEV SMS]` ra cửa sổ backend, chặn ở production); đăng ký thiết bị nhận thông báo đẩy chưa làm; chưa thử trên điện thoại thật; nút chuyển vai trò chưa bấm thử được vì cần hợp đồng (Nhóm C) để có tài khoản hai vai trò.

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
- **Tự thử giao diện trước khi báo xong** (bắt buộc với mọi thay đổi mobile): mở web, bấm đủ luồng vừa sửa. Cần mã OTP thì đọc dòng `[DEV SMS]` ở cửa sổ backend. Tạo tài khoản thử thì xóa đi sau khi thử xong.

## Nếu hết quota Claude/Codex và chỉ còn Antigravity

Mở Antigravity ở thư mục `E:\quan-ly-nha-tro` rồi gửi: "Đọc AGENTS.md và TIEN_DO.md, rồi làm Bước tiếp theo số 1. Chia nhỏ, làm đúng phạm vi, chạy lệnh kiểm tra và tự thử trên trình duyệt, cập nhật TIEN_DO.md khi xong, không commit nếu tôi chưa bảo." Mọi quy tắc và trạng thái nằm trong hai file này nên không cần giải thích lại.

## Nhật ký

- 2026-11-26: khung monorepo; schema 20 bảng đầu tiên; Nhóm A backend (JWT, OTP giả lập, đăng ký, đăng nhập, quên/đổi mật khẩu, hồ sơ, re-auth) với bộ test tự động.
- 2026-11-29: thay đặc tả bằng bản nghiệp vụ mới; sửa schema 11 bảng và migration; đăng nhập không còn tham số `vaiTro` (có `vaiTroGanNhat` tùy chọn và `/api/auth/switch-role`); sửa lỗi cooldown OTP; chốt quy tắc vai trò Khách thuê (rời giữa chừng mất quyền xem, ở đến thanh lý vẫn xem lịch sử, hai vai trò đã rời hết thì vào thẳng Chủ trọ); bỏ danh sách thu hồi token trên RAM (máy chủ không lưu phiên, giữ `pwv`); mobile SCR-01 đến SCR-10; cài RTK, CodeGraph, Impeccable.
- 2026-11-29: luồng đăng ký mới; sửa kẹt màn OTP khi phiên hết hạn (giữ màn OTP, gửi lại mã xin phiên mới; script `scripts/check-mobile-otp-recovery.ts`); sửa lỗi "Unexpected text node" và "Unmatched Route"; kiểm thật trên trình duyệt.
- 2026-11-29: gọn mục Tôi (bút chì sửa họ tên, bỏ màn Thông tin tài khoản); đổi mật khẩu xong tự về Trang chủ; thêm `CAN_SUA_LUAN_VAN.md`; kiểm thật trên trình duyệt.
