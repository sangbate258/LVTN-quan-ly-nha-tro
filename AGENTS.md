# AGENTS.md — Quy tắc cho AI agent (Codex, Claude, Antigravity…)

Dự án: ứng dụng di động quản lý nhà trọ quy mô nhỏ (luận văn tốt nghiệp).
Hai vai trò dùng chung một app: **Chủ trọ** và **Khách thuê**.

## 0. Bắt đầu / tiếp tục công việc

Đọc `TIEN_DO.md` trước (trạng thái hiện tại, bước tiếp theo, cách chạy). Xong task thì cập nhật lại mục "Trạng thái hiện tại" và "Nhật ký" trong file đó.

## 1. Nguồn sự thật

- `docs/SPEC_LUAN_VAN.md` là đặc tả gốc, **bản nghiệp vụ mới nhất (29/11/2026)**. Khi code và đặc tả khác nhau, đặc tả đúng.
  - Nghiệp vụ: mục 2.3.1 (36 quy trình). Mô hình dữ liệu 20 bảng: mục 3.1.3. Use case: mục 3.2.1. Kịch bản kiểm thử: mục 4.1. Ngoại lệ: mục 4.2.
  - File rất lớn (~390 KB). Chỉ đọc đúng mục cần (tìm theo tiêu đề), không đọc cả file. Bảng dữ liệu thì đọc `docs/SCHEMA_20_BANG.md` (gọn hơn nhiều).
- `docs/SCREEN_INVENTORY.md` là danh sách màn hình (SCR-01 … SCR-65), đã đồng bộ với đặc tả mới.
- `backend/prisma/RANG_BUOC_SERVICE.md`: ràng buộc nghiệp vụ mà service phải kiểm tra, trích từ đặc tả theo số mục. `backend/QUY_UOC_TRIEN_KHAI.md`: quy ước kỹ thuật đặc tả không nêu (định dạng API, cron, mã tham chiếu VietQR, làm tròn tiền, che log). Làm task nào thì đọc phần liên quan của hai file này.
- **Không sửa tay file nào trong `docs/`. `docs/SCHEMA_20_BANG.md` chỉ được sinh lại bằng `scripts/extract-schema.mjs`.** Thấy đặc tả mâu thuẫn hoặc thiếu thì dừng lại và báo, không tự đoán.
- Khi chủ dự án quyết làm khác đặc tả: ghi một dòng vào `CAN_SUA_LUAN_VAN.md` (chủ dự án dùng file này để sửa lại luận văn), và cập nhật `docs/SCREEN_INVENTORY.md` nếu đổi màn hình.
- Thấy chỗ thừa, trùng lặp hoặc bất hợp lý (giao diện, nghiệp vụ, code) thì nói với chủ dự án kèm đề xuất, không tự lặng lẽ sửa và cũng không bỏ qua.

## 2. Cách làm việc

- Claude lập kế hoạch, giao việc và review; Codex viết code. Làm đúng phạm vi task được giao, không tự mở rộng.
- Nếu chỉ có một AI làm việc (vd. Antigravity khi Claude/Codex hết quota) thì AI đó tự lập kế hoạch, viết code và tự review, vẫn theo đủ các quy tắc trong file này.
- Mỗi task nhỏ, một mục tiêu, xong một phần chạy được rồi mới làm tiếp. Task giao cho Codex phải tự đủ ngữ cảnh: nêu mục đặc tả (số mục), file cần sửa, điều kiện hoàn thành và lệnh kiểm tra. Kết quả trả về gọn: file đã đổi, lệnh đã chạy, kết quả thật.
- Giữ đơn giản: đoạn code không cần thiết là gánh nặng. Dùng lại cái đã có trong repo trước khi viết mới; xóa hẳn code chết, không comment lại. Chưa thấy cùng một mẫu lặp lại rõ ràng thì chép lặp còn hơn tạo abstraction sớm; abstraction sai thì gộp ngược về từng chỗ gọi rồi mới tách lại.
- Claude (orchestrator) giữ luồng điều khiển: quyết định thứ tự việc, review từng kết quả bằng bằng chứng (test, typecheck, đọc diff), và dừng hỏi chủ dự án trước thao tác không đảo ngược được (sửa schema/migration, xóa file, push).
- Làm có tâm, không né việc vì ngại sửa lại: không bao giờ lấy lý do "ngại sửa lại luận văn Word, ngại chụp lại ảnh màn hình, ngại sửa lại code/test" để khuyên giữ nguyên một lỗi UX, lỗi nghiệp vụ hay thiết kế nửa vời. Chỉ giữ nguyên khi cách hiện tại thật sự hợp lý cho người dùng cuối; nếu sai hoặc dở thì thẳng thắn nhận và làm cho tới nơi tới chốn (vẫn giữ code gọn sạch, không vẽ vời thừa).
- Phản biện hai chiều trên cơ sở code thật: biết tự phản biện chính thiết kế/lập luận của mình (không cãi cố bảo vệ cái cũ khi nó phi lý), đồng thời thẳng thắn phản biện cả đề xuất của chủ dự án hoặc AI khác nếu phát hiện mâu thuẫn nghiệp vụ, lệch số liệu, rác dữ liệu hay làm rối giao diện — luôn kiểm chứng bằng `codegraph` / đọc code thật rồi mới đề xuất phương án tốt nhất để chủ dự án chốt.
- Giao tiếp với chủ dự án (không chuyên code): giải thích bằng tiếng Việt bình dân, luôn nêu lý do đằng sau mỗi bước, tách rõ phần cần nhớ để trả lời hội đồng với phần không cần quan tâm; khi giải thích cấu trúc hoặc nghiệp vụ hiện tại phải kiểm tra bằng `codegraph` hoặc đọc code thật, không đoán.
- Công cụ trong repo: `codegraph` (đã lập chỉ mục `.codegraph/`) để tìm symbol và luồng gọi trước khi grep; `rtk` rút gọn đầu ra lệnh shell. Codex không dùng plugin (bị chặn ở workspace), chỉ dùng skill. Codex chạy model `gpt-6.2-sol` với reasoning effort `high` (chủ dự án chỉ định).
- Không tự commit, push, hay xóa file trừ khi task yêu cầu rõ.
- Khi báo xong: nêu file đã đổi, lệnh kiểm tra đã chạy và kết quả thật (kể cả lỗi).
- Sửa gì ở mobile thì phải tự chạy app web (`npx expo start --web`) và bấm thử đủ luồng vừa sửa trước khi báo xong; typecheck/lint/script không thay được việc này (xem mục "Tự thử giao diện" trong `TIEN_DO.md`).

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
- Không thêm cột, bảng hay giá trị enum "dự phòng cho đợt sau" vào `schema.prisma`; chỉ thêm khi tính năng dùng tới nó đã chốt chắc và triển khai ngay trong cùng task.
- Mọi migration phải áp dụng đồng bộ lên **cả hai CSDL** (`quan_ly_nha_tro` và `quan_ly_nha_tro_test`; lưu ý file `.env` nằm ở thư mục gốc repo, không nằm trong `backend/`), sau đó xác nhận `npx prisma migrate dev` báo `Already in sync`.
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
npm run typecheck --workspace backend     # prisma generate + tsc (gồm src, scripts, tests)
npm run typecheck --workspace mobile      # luôn chạy lại sau khi tắt expo start trên Windows
npm run typecheck --workspace @lvtn/shared
npx prisma validate                        # chạy trong backend/, khi có sửa schema
npm test --workspace backend               # chạy trên quan_ly_nha_tro_test; mọi SĐT test mới phải có trong TEST_PHONES
npx jest --runInBand --testTimeout=15000   # chạy trong mobile/
```

Lệnh nào lỗi thì ghi rõ lỗi, không được báo là đã xong.
