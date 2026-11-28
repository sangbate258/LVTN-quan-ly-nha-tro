# TIEN_DO.md — Bàn giao tiến độ (đọc file này đầu tiên khi tiếp tục dự án)

Cập nhật lần cuối: 2026-11-29. **Ai làm xong một task thì sửa mục "Trạng thái hiện tại" và thêm một dòng vào "Nhật ký".** Quy tắc chung nằm ở `AGENTS.md`.

## Trạng thái hiện tại

- **Nhánh làm việc:** `docs/dong-bo-nghiep-vu-moi` (chưa push, chưa tạo PR; nhánh gốc `main`). Xem `git log --oneline` để biết commit mới nhất.
- **Đã xong:**
  - Đặc tả nghiệp vụ mới (`docs/SPEC_LUAN_VAN.md`), schema 20 bảng khớp đặc tả (migration `dong_bo_nghiep_vu_moi`), `RANG_BUOC_SERVICE.md`, `QUY_UOC_TRIEN_KHAI.md`, `SCREEN_INVENTORY.md`.
  - **Nhóm A (tài khoản, đăng nhập)** backend và mobile bản chức năng: SCR-01 đến SCR-10, đăng ký Chủ trọ (xác nhận rồi OTP ngay trên màn đăng ký), đăng nhập tự chọn vai trò, chuyển vai trò, quên/đổi mật khẩu, sửa họ tên, popup xác thực lại. Test backend 16/16 đạt; mobile mới kiểm bằng script với backend thật.
  - SCR-04/SCR-05 giữ màn OTP khi phiên hết hạn. Nút gửi lại dùng thời gian chờ 60 giây và xin phiên mới khi cần cho đăng ký, đăng nhập chưa xác minh và quên mật khẩu. Mật khẩu dùng để xin lại OTP chỉ giữ trong RAM. Typecheck mobile, Expo lint, Expo web export và script kiểm gửi lại đều đạt. Đã thử thật trên trình duyệt (29/11): đăng nhập, đăng xuất, đăng ký + OTP, phiên hết hạn rồi gửi lại mã, đều vào được app.
  - Mục Tôi (SCR-07) hiển thị họ tên và số điện thoại. Sửa họ tên qua popup SCR-08, mở SCR-09 trực tiếp từ hàng Đổi mật khẩu và chỉ hiện nút chuyển giao diện khi tài khoản có hai vai trò.
- **Đang làm:** chưa có task nào đang chạy.
- **Bước tiếp theo:**
  1. Chủ dự án thử Nhóm A trên web/điện thoại và duyệt (chưa ai thử trên thiết bị thật).
  2. Trau chuốt giao diện mobile bằng Impeccable (đã cài; `mobile/PRODUCT.md` đã có, `DESIGN.md` chưa có).
  3. Nhóm B backend: nhà trọ, tài khoản nhận tiền, webhook biến động số dư, dịch vụ và đơn giá (mục 2.3.1.7 đến 2.3.1.14); sau đó mobile SCR-11 đến SCR-19.
- **Quyết định còn mở:** chưa có.
- **Giới hạn đã biết:** dữ liệu đăng ký chờ OTP lưu trên RAM máy chủ (mất khi khởi động lại, 10 phút); SMS OTP đang giả lập (in `[DEV SMS]` ra cửa sổ backend, chặn ở production); đăng ký thiết bị nhận thông báo đẩy chưa làm; giao diện chưa trau chuốt.

## Cách chạy và kiểm tra

```bash
docker compose up -d                      # MySQL 8.4, cổng 3307
npm run dev --workspace backend           # API cổng 3000, OTP giả hiện ở cửa sổ này
cd mobile && npx expo start --web -c      # cần mobile/.env: EXPO_PUBLIC_API_URL=http://127.0.0.1:3000
npm test --workspace backend              # dùng database riêng quan_ly_nha_tro_test
npm run typecheck --workspace backend     # cũng chạy cho mobile và @lvtn/shared
cd mobile && npx expo lint
```

Đổi schema: phải có đồng ý của chủ dự án, rồi `prisma migrate dev` (xem `AGENTS.md` mục 4). Sinh lại `docs/SCHEMA_20_BANG.md` bằng `node scripts/extract-schema.mjs`.

## Nếu hết quota Claude/Codex và chỉ còn Antigravity

Mở Antigravity ở thư mục `E:\quan-ly-nha-tro` rồi gửi: "Đọc AGENTS.md và TIEN_DO.md, rồi làm 'Bước tiếp theo' số 1 còn dở. Làm đúng phạm vi, chạy lệnh kiểm tra, cập nhật TIEN_DO.md khi xong, không commit nếu tôi chưa bảo." Mọi quy tắc và trạng thái nằm trong hai file này nên không cần giải thích lại.

## Nhật ký

- 2026-11-26: khung monorepo; schema 20 bảng đầu tiên; Nhóm A backend (JWT, OTP giả lập, đăng ký, đăng nhập, quên/đổi mật khẩu, hồ sơ, re-auth) với bộ test tự động.
- 2026-11-29: thay đặc tả bằng bản nghiệp vụ mới; sửa schema 11 bảng và migration; đăng nhập không còn tham số `vaiTro` (có `vaiTroGanNhat` tùy chọn và `/api/auth/switch-role`); sửa lỗi cooldown OTP; chốt quy tắc vai trò Khách thuê (rời giữa chừng mất quyền xem, ở đến thanh lý vẫn xem lịch sử, hai vai trò đã rời hết thì vào thẳng Chủ trọ); bỏ danh sách thu hồi token trên RAM (máy chủ không lưu phiên, giữ `pwv`); mobile SCR-01 đến SCR-10; cài RTK, CodeGraph, Impeccable.
- 2026-11-29: sửa kẹt phiên OTP trên SCR-04/SCR-05 và chuỗi rỗng dưới View trên web. Thêm `scripts/check-mobile-otp-recovery.ts`.
- 2026-11-29: đổi xử lý phiên OTP hết hạn theo quyết định chủ dự án. Giữ màn OTP và xin phiên mới qua nút gửi lại. Cập nhật script kiểm cả phiên còn hạn, hai lỗi hết phiên và giới hạn gửi.
- 2026-11-29: sửa lỗi Unmatched Route sau khi đăng nhập/đăng ký (nhóm `(app)` thiếu route index, thêm `(app)/index.tsx` chuyển tới `/trang-chu`); kiểm thật trên trình duyệt.
- 2026-11-29: gọn mục Tôi, chuyển sửa họ tên sang popup SCR-08 và bỏ route thông tin tài khoản cũ. Typecheck mobile, Expo lint và Expo web export đều đạt.
