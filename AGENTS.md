# AGENTS.md — Quy tắc cho AI agent (Codex, Claude, Antigravity…)

Dự án: ứng dụng di động quản lý nhà trọ quy mô nhỏ (luận văn tốt nghiệp).
Hai vai trò dùng chung một app: **Chủ trọ** và **Khách thuê**.

## 1. Nguồn sự thật

- `docs/SPEC_LUAN_VAN.md` là đặc tả gốc. Khi code và đặc tả khác nhau, đặc tả đúng.
  - Nghiệp vụ: mục 2.3.1. Mô hình dữ liệu 20 bảng: mục 3.1.3. Use case: mục 3.2.1.
  - File rất lớn (~440 KB). Chỉ đọc đúng mục cần, không đọc cả file.
- `docs/SCREEN_INVENTORY.md` là danh sách màn hình (SCR-01 … SCR-65).
- **Không sửa tay file nào trong `docs/`. `docs/SCHEMA_20_BANG.md` chỉ được sinh lại bằng `scripts/extract-schema.mjs`.** Thấy đặc tả mâu thuẫn hoặc thiếu thì dừng lại và báo, không tự đoán.

## 2. Cách làm việc

- Claude lập kế hoạch và review; Codex viết code. Làm đúng phạm vi task được giao, không tự mở rộng.
- Mỗi task nhỏ, xong một phần chạy được rồi mới làm tiếp.
- Không tự commit, push, hay xóa file trừ khi task yêu cầu rõ.
- Khi báo xong: nêu file đã đổi, lệnh kiểm tra đã chạy và kết quả thật (kể cả lỗi).

## 3. Cấu trúc và công nghệ (đã chốt, không tự đổi)

```
backend/          Node.js + Express 5 + TypeScript, REST API
  prisma/schema.prisma   20 bảng theo đặc tả 3.1.3
  prisma.config.ts       cấu hình Prisma v7 (url database nằm ở đây, không nằm trong schema)
mobile/           Expo SDK 58 + React Native + Expo Router (xem thêm mobile/AGENTS.md)
packages/shared/  @lvtn/shared: type, enum, hằng số dùng chung cho backend và mobile
docs/             đặc tả (chỉ đọc)
```

- Prisma **v7** với `@prisma/adapter-mariadb`, client sinh ra ở `backend/generated/prisma`. MySQL 8.4 chạy bằng `docker-compose.yml`.
- **Không nâng hay hạ phiên bản** Prisma, Expo, React, React Native, TypeScript, Express. Không đổi sang ORM, framework hay database khác.
- Thêm thư viện mới phải nêu lý do trong báo cáo. Ở `mobile/` luôn cài bằng `npx expo install <gói>`, không dùng `npm install`.
- Quản lý gói bằng **npm workspaces** từ thư mục gốc. Không dùng yarn, pnpm, bun.

## 4. Cơ sở dữ liệu

- **Sửa `schema.prisma` phải có sự đồng ý của chủ dự án.** Mọi thay đổi đi qua migration (`prisma migrate dev`), không sửa database bằng tay, không dùng `db push`.
- Ràng buộc mà schema không thể hiện được nằm ở `backend/prisma/RANG_BUOC_SERVICE.md`; service phải kiểm tra.
- Đặt tên **giữ đúng đặc tả** để bảng khớp với luận văn:
  - Model viết PascalCase từ tên bảng, map về tên bảng gốc: `model TaiKhoan { … @@map("TAIKHOAN") }`.
  - Tên trường giữ nguyên như đặc tả: `maTaiKhoan`, `soDienThoai`, `matKhau`…
  - Giá trị enum giữ nguyên đặc tả: `TRONG`, `DA_GIU_CHO`, `DANG_THUE`, `TAM_NGUNG`…
- Tiền: `Decimal @db.Decimal(15, 0)`, đơn vị đồng. Không dùng Float/Double cho tiền.
- Hình ảnh lưu thành tệp trên máy chủ (thư mục `uploads/`), database chỉ lưu đường dẫn.
- Enum dùng chung cho mobile thì khai báo lại trong `packages/shared` cho khớp với schema.

## 5. Bảo mật và nghiệp vụ bắt buộc

- Mật khẩu chỉ lưu dạng băm. Không ghi mật khẩu, mã OTP, token hay khóa webhook ra log hoặc trả về trong phản hồi lỗi.
- Không đưa bí mật thật vào code hay commit. Bí mật nằm trong `.env` (đã gitignore); chỉ cập nhật `.env.example` với giá trị giả.
- Backend phải tự kiểm tra quyền: mỗi request chỉ được đọc/sửa dữ liệu thuộc nhà trọ, hợp đồng của chính tài khoản đó. Không tin dữ liệu từ app gửi lên.
- Kiểm tra dữ liệu đầu vào ở backend (type TypeScript không thay thế kiểm tra lúc chạy).
- Thao tác nhiều bảng liên quan đến tiền (phát hành phiếu, xác nhận thanh toán, thanh lý) phải chạy trong transaction.
- Sửa phiếu báo phí đã phát hành phải ghi vào bảng NHATKYTHAYDOI như đặc tả.

## 6. Quy ước code

- TypeScript `strict`. Không dùng `any` nếu tránh được.
- Backend chia theo nhóm nghiệp vụ (vd. `src/modules/tai-khoan`, `src/modules/phong`…): route mỏng, logic ở service, truy cập DB qua Prisma.
- Mobile: màn hình nằm trong `mobile/src/app/` (Expo Router); component, hook, gọi API để ngoài `src/app/`. Ghi mã màn hình (vd. `// SCR-03`) ở đầu file màn hình.
- Chữ hiển thị cho người dùng bằng tiếng Việt có dấu.

## 7. Trước khi báo xong

Chạy những lệnh liên quan tới phần đã sửa và báo kết quả:

```bash
npm run typecheck --workspace backend     # prisma generate + tsc
npm run typecheck --workspace mobile
npm run typecheck --workspace @lvtn/shared
npx prisma validate                        # chạy trong backend/, khi có sửa schema
```

Lệnh nào lỗi thì ghi rõ lỗi, không được báo là đã xong.
