---
name: Quản Lý Nhà Trọ — Sổ Tay Tin Cậy
description: Hệ thống thiết kế ứng dụng di động quản lý nhà trọ quy mô nhỏ (Chủ trọ & Khách thuê) theo triết lý Operate rõ ràng, trầm tĩnh và minh bạch số liệu.
colors:
  cobalt-trust: "#1746A2"
  cobalt-pressed: "#123578"
  cobalt-soft: "#E8F0FE"
  cobalt-border: "#C6DAFC"
  canvas: "#F3F6FA"
  surface: "#FFFFFF"
  surface-muted: "#F8FAFC"
  segment-bg: "#EEF2F6"
  ink-primary: "#0F172A"
  ink-secondary: "#334155"
  ink-muted: "#64748B"
  hairline: "#E6EBF2"
  card-border: "rgba(15, 23, 42, 0.08)"
  hairline-soft: "#F1F5F9"
  input-border: "#CBD5E1"
  emerald-text: "#047857"
  emerald-bg: "#ECFDF5"
  emerald-border: "#A7F3D0"
  amber-text: "#B45309"
  amber-bg: "#FFFBEB"
  amber-border: "#FDE68A"
  crimson-text: "#B91C1C"
  crimson-bg: "#FEF2F2"
  crimson-border: "#FECACA"
  slate-badge-text: "#334155"
  slate-badge-bg: "#F1F5F9"
  slate-badge-border: "#CBD5E1"
typography:
  headline:
    fontFamily: "System (SF Pro Display / Roboto / system-ui)"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "System (SF Pro Text / Roboto / system-ui)"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "System (SF Pro Text / Roboto / system-ui)"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "System (SF Pro Text / Roboto / system-ui)"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  money:
    fontFamily: "System (SF Pro Text / Roboto / system-ui)"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
rounded:
  sm: "10px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt-trust}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.segment-bg}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    height: "48px"
  button-soft:
    backgroundColor: "{colors.cobalt-soft}"
    textColor: "{colors.cobalt-trust}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    height: "48px"
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "48px"
  status-badge:
    backgroundColor: "{colors.emerald-bg}"
    textColor: "{colors.emerald-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: Quản Lý Nhà Trọ — Sổ Tay Tin Cậy

## Overview

**Creative North Star: "Sổ Tay Tin Cậy"**

Ứng dụng phục vụ công việc quản lý vận hành và thanh toán tiền phòng hằng ngày cho Chủ trọ quy mô nhỏ và Khách thuê. Giao diện đi theo hướng công cụ vận hành chuẩn mực, giống một cuốn sổ cái gọn gàng trên điện thoại: nền sáng dịu giúp thẻ trắng nổi bật tự nhiên, số liệu tài chính căn đều cột thẳng hàng, mọi trạng thái phòng, phiếu báo phí hay giao dịch đều đi kèm nhãn chữ tiếng Việt rõ ràng để người dùng ở mọi độ tuổi đọc lướt là hiểu ngay mà không phải đoán.

Thay vì trang trí nặng nề hay bày nhiều hộp viền đậm tạo cảm giác như biểu mẫu hành chính, mọi màn hình dùng chung một nhịp khoảng cách nhất quán, nút bấm đủ lớn cho thao tác một tay (tối thiểu 48dp), gom nhóm danh sách cài đặt liền mạch và giữ một màu nhấn xanh dương tin cậy duy nhất cho hành động chính.

**Key Characteristics:**
- Bề mặt phẳng nhiều lớp dịu mắt: nền xám lam mát (`#F3F6FA`) làm nổi bật thẻ nội dung trắng (`#FFFFFF`) với đường viền mảnh vừa đủ rõ (`1px #E2E8F0`).
- Số tiền và chỉ số điện nước dùng số thẳng cột (`tabular-nums`) để dễ cộng nhẩm, đối chiếu phải trả — đã trả — còn thiếu.
- Một ngôn ngữ hình ảnh thống nhất cho 65 màn hình (`SCR-01` đến `SCR-65`), phân tách rõ hai không gian Chủ trọ và Khách thuê ngay từ thanh điều hướng dưới cùng.

## Colors

Bảng màu tiết chế theo chuẩn vận hành tài chính: một tông xanh dương tin cậy cho hành động chính, dải trung tính mát cho nền và chữ, cùng bốn cặp màu ngữ nghĩa tương phản đạt WCAG AA cho trạng thái.

### Primary
- **Cobalt Trust** (`#1746A2`): Dùng cho nút hành động chính, nút chọn đang kích hoạt, giá tiền nổi bật, liên kết sao chép và biểu tượng tab đang mở.
- **Cobalt Pressed** (`#123578`): Dùng làm phản hồi khi nhấn giữ nút chính hoặc chip đang chọn.
- **Cobalt Soft** (`#EEF4FF`) & **Cobalt Border** (`#BFDBFE`): Dùng cho nền nút phụ nhẹ, bộ chọn nhà trọ trên thanh tiêu đề, nền banner thông tin và nhãn "Đang thuê / Đang làm việc".

### Neutral
- **Canvas** (`#F3F6FA`): Nền tổng thể của mọi màn hình cuộn, tách nhẹ khối thẻ trắng mà không cần dùng bóng đổ nặng.
- **Surface** (`#FFFFFF`): Nền thẻ nội dung, ô nhập liệu, thanh điều hướng dưới cùng, thanh tiêu đề trên cùng và hộp thoại.
- **Surface Muted** (`#F8FAFC`): Nền khối phụ bên trong thẻ hoặc thanh chuyển đoạn (segmented control) ở trạng thái nghỉ.
- **Ink Primary** (`#0F172A`): Tiêu đề màn hình, tên phòng, số tiền, giá trị thông tin chính.
- **Ink Secondary** (`#334155`) & **Ink Muted** (`#64748B`): Nhãn trường nhập, mô tả phụ, chú thích dòng thông tin.
- **Hairline** (`#E2E8F0`), **Hairline Soft** (`#F1F5F9`) & **Input Border** (`#CBD5E1`): Đường viền thẻ `1px`, đường ngăn cách giữa các hàng trong nhóm danh sách cài đặt và viền ô nhập liệu trạng thái nghỉ.

### Semantic Status
- **Emerald Success** (`#047857` trên nền `#ECFDF5`, viền `#A7F3D0`): Trạng thái *Trống*, *Đã thanh toán đủ*, *Đã chốt*, *Đã khớp*, *Đang hiệu lực*, *Hoàn tất* và phản hồi thành công.
- **Amber Pending** (`#B45309` trên nền `#FFFBEB`, viền `#FDE68A`): Trạng thái *Chờ thanh toán*, *Chờ xác nhận*, *Đã giữ chỗ*, *Nháp (thiếu chỉ số)*, *Đang xử lý* và banner cảnh báo.
- **Crimson Alert** (`#B91C1C` trên nền `#FEF2F2`, viền `#FECACA`): Trạng thái *Quá hạn thanh toán*, *Mới* (sự cố), *Từ chối*, *Cần đối chiếu*, nút hành động nguy hiểm (`DangerButton`) và khung báo lỗi `FormError`.
- **Slate Neutral** (`#334155` trên nền `#F1F5F9`, viền `#CBD5E1`): Trạng thái *Nháp*, *Đã thanh lý*, *Tạm ngừng*, *Ngừng sử dụng*, *Đã hủy*, *Đã bỏ*.

### Named Rules
**The One-Accent Voice Rule.** Màu Cobalt Trust (`#1746A2`) chỉ xuất hiện trên hành động chính, lựa chọn hiện tại, liên kết thao tác và điểm nhấn số tiền — không dùng làm màu trang trí tràn lan trên mọi tiêu đề hay thẻ phụ.

**The Semantic Duo Rule.** Mọi trạng thái luôn kết hợp nhãn chữ tiếng Việt rõ ràng cùng chấm tròn và nền pastel có tương phản chữ đạt ≥4.5:1; không bao giờ chỉ dùng màu sắc làm tín hiệu duy nhất.

## Typography

**Display & UI Font:** System sans stack (SF Pro trên iOS, Roboto trên Android, `system-ui` trên Web) cho độ nét cao, hỗ trợ đầy đủ dấu tiếng Việt và tự co giãn theo cỡ chữ cài đặt của người dùng.

**Character:** Một họ chữ chuẩn mực với phân bậc kích thước và độ đậm rõ ràng giữa tiêu đề màn hình, tiêu đề nhóm, nhãn và con số tiền tệ.

### Hierarchy
- **Screen Headline** (`700`, `26px`, line-height `1.25`, tracking `-0.02em`): Tiêu đề đầu mỗi màn hình trong `Screen`.
- **Section & Card Title** (`700`, `16–18px`, line-height `1.35`): Tiêu đề từng nhóm (`SectionHeader`) và tên đối tượng chính trong thẻ.
- **Body & Control** (`400 / 600`, `15px`, line-height `1.45`): Văn bản nội dung, giá trị `KeyValueRow`, nhãn nút bấm (`600`).
- **Label & Hint** (`600 / 400`, `13px`, line-height `1.35`): Nhãn trường nhập (`#334155`), gợi ý phụ (`#64748B`), chữ trên chip lọc và thanh tab (`11–12px`).
- **Tabular Money & Counter** (`700`, `20–26px`, `fontVariant: ['tabular-nums']`): Mọi con số tiền (VND), chỉ số điện nước và số đếm trên thẻ thống kê.

### Named Rules
**The Tabular Money Rule.** Toàn bộ số tiền tệ VND, số công tơ điện nước và số đếm KPI phải bật `tabular-nums` để thẳng hàng dọc khi quét mắt nhanh.

## Layout

Bố cục ưu tiên sử dụng một tay trên màn hình điện thoại dọc, tự căn giữa với `maxWidth: 460px` khi mở trên màn hình rộng (như trình duyệt Web) để giữ độ dài dòng đọc dễ nhìn.

- **Khoảng đệm màn hình:** `16px` hai bên, `16px` phía trên, `32px` phía dưới để tránh sát đáy khi cuộn hết trang.
- **Nhịp khoảng cách:** `12px` giữa các thành phần liên quan trong cùng một thẻ, `16px` giữa các thẻ đồng cấp, và `8px` đệm trên bổ sung trước mỗi `SectionHeader` để khoảng cách trên tiêu đề luôn rộng hơn bên dưới.
- **Danh sách hành động:** Các mục điều hướng cùng nhóm (như Cài đặt, Tài khoản, Lối tắt quản lý) dùng `SettingGroup` dạng thẻ bo tròn liền khối chia bằng gạch mảnh `#F1F5F9` thay vì nhiều thẻ rời rạc; nhóm thao tác nhanh thường dùng trên Trang chủ dùng lưới 2 cột cân đối.
- **Thanh Tab Bar:** Cao tối thiểu `72px` trên Android/Web (và `84px` trên iOS đã tính safe area đáy), đệm trên `6px`, đệm dưới `10px` (`24px` trên iOS) với `lineHeight: 15px` để biểu tượng và nhãn chữ `11px` tiếng Việt có dấu luôn thông thoáng, không cắt chân chữ `'g'`.
- **Tiêu đề màn hình & phân cấp nút (Material 3):** Chỉ hiển thị tiêu đề lớn 26px ở các tab gốc; màn hình con trong Stack dùng duy nhất tiêu đề trên thanh điều hướng (`hideTitle`) để tránh lặp. Mỗi màn hình/thẻ ưu tiên 1 nút chính (`Primary`), hành động phụ dùng nền tonal không viền nặng (`Secondary`/`Soft`) hoặc gom vào `SettingGroup`. Hàng chip lọc đặt 1 dòng cuộn ngang và tự ẩn khi chưa có dữ liệu.

## Elevation & Depth

Hệ thống áp dụng phân tầng bề mặt bằng tương phản nền và đường viền mảnh thay vì bóng đổ nặng, giữ giao diện sắc nét trên cả Android, iOS và Web.

- **Màn hình cuộn & thẻ nội dung:** Phẳng trên nền `#F3F6FA`, các thẻ `#FFFFFF` khai báo độ tách lớp một lần bằng viền `1px solid #E2E8F0` (không xếp chồng bóng đổ lớn lên viền `1px`).
- **Lớp nổi (Modals, Dialogs, Drawer, Thanh nổi):** Dùng nền `#FFFFFF` đặt trên lớp phủ tối bán trong suốt (`rgba(15, 23, 42, 0.45)`) và bóng mềm cục bộ để phân tách ngữ cảnh tạm thời với nội dung bên dưới.

### Named Rules
**The Whisper Hairline Rule.** Chọn một cách phân tách cho mỗi thẻ: viền mảnh `#E2E8F0` `1px` trên nền `#F3F6FA` cho mọi thẻ nội dung và nhóm cài đặt; chỉ những lớp phủ nổi (modal, drawer) mới dùng bóng đổ.

## Shapes

Ngôn ngữ bo góc nhất quán theo kích thước khối để tạo cảm giác thân thiện nhưng gãy gọn:

- **Thẻ nội dung, nhóm danh sách (`Card`, `SettingGroup`, `EmptyBox`):** Bo góc `16px` (`rounded.lg`).
- **Hộp thoại, ngăn kéo, bảng chọn (`Modal`, `ConfirmDialog`, `HouseSwitcherDrawer`):** Bo góc `20px` (`rounded.xl`).
- **Nút bấm, ô nhập liệu, khung thông báo (`Button`, `TextField`, `InfoBanner`):** Bo góc `12px` (`rounded.md`).
- **Ô biểu tượng nhỏ dẫn đầu hàng (`36×36px`) và nút phân đoạn:** Bo góc `10px` (`rounded.sm`).
- **Huy hiệu trạng thái (`StatusBadge`) và chip lọc (`Chip`):** Bo tròn toàn phần `999px` (`rounded.pill`).

## Components

### Buttons
- **Hình dáng:** Bo góc `12px`, chiều cao tối thiểu `48px` bảo đảm vùng chạm thoải mái.
- **Primary:** Nền `#1746A2`, chữ trắng `#FFFFFF`, đậm `600`; khi nhấn chuyển `#123578`.
- **Secondary:** Nền `#FFFFFF`, viền `1px #CBD5E1`, chữ `#0F172A`.
- **Soft:** Nền `#EEF4FF`, viền `1px #BFDBFE`, chữ `#1746A2` dùng cho hành động thứ cấp nổi bật hoặc nút sao chép gọn (`Sao chép`).
- **Ghost / Danger:** Ghost không nền chữ `#1746A2` dùng cho liên kết phụ (*Quên mật khẩu*); `DangerButton` nền `#FEF2F2`, viền `#FECACA`, chữ `#B91C1C` cho thao tác xóa/ngắt kết nối.

### Chips & Segmented Switcher
- **Filter Chip:** Nền `#FFFFFF`, viền `#CBD5E1`, chữ `#334155`, cao `38px`; khi chọn chuyển nền `#1746A2`, chữ `#FFFFFF`.
- **Segmented Control (Thu phí hub):** Thanh nền `#EEF2F6` bo góc `12px` chứa 4 mục; mục đang chọn nổi trên nền `#FFFFFF` viền mảnh `#E2E8F0`, chữ `#1746A2` đậm `700`.

### Cards & Grouped Lists
- **Card:** Nền `#FFFFFF`, bo góc `16px`, viền `1px #E2E8F0`, đệm `16px`, khoảng cách con `12px`. Riêng thẻ tóm tắt Nhà trọ đầu Trang chủ Chủ trọ dùng biến thể `accent` nền `#1746A2` chữ trắng để neo ngữ cảnh đang làm việc.
- **SettingGroup & SettingRow:** Nhóm nhiều hàng điều hướng vào một khối thẻ trắng duy nhất ngăn bằng đường mảnh `1px #F1F5F9`, mỗi hàng có tùy chọn ô icon `36×36px` tinted bên trái và mũi tên `chevron_right` bên phải.

### Inputs & KeyValueRows
- **TextField:** Nhãn `14px` `#334155` đặt phía trên ô nhập cao `48px`, nền `#FFFFFF`, bo góc `12px`; viền `#CBD5E1` chuyển `#1746A2` (`1.5px`) khi focus.
- **KeyValueRow:** Dạng mặc định căn 2 cột ngang (nhãn `#64748B` trái, giá trị `#0F172A` đậm `600` phải kèm `tabular-nums`); tự động xếp dọc (`stacked` hoặc khi bật `selectable`) với các chuỗi dài như địa chỉ Webhook.

### Banners & Navigation
- **InfoBanner / FormError / FormStatus:** Hộp thông báo có đường viền đầy đủ đồng nhất (không dùng thanh gạch dọc một bên) kết hợp màu nền pastel và icon `SymbolView` dẫn đầu.
- **Header & Tab Bar:** Header phẳng nền `#FFFFFF` chữ `#0F172A`, không đổ bóng nặng; nút chuông Topbar đặt trong vòng tròn `#F1F5F9` `40×40px`; Tab Bar tách riêng theo vai trò (Chủ trọ 5 tab, Khách thuê 5 tab).

## Do's and Don'ts

### Do:
- **Do** dùng `Theme` từ `auth-ui.tsx` và các component dùng chung (`Card`, `SettingGroup`, `SettingRow`, `KeyValueRow`, `InfoBanner`, `StatusBadge`) cho mọi màn hình.
- **Do** giữ vùng chạm tối thiểu `48dp` cho nút/ô nhập và khoảng đệm rộng trên Tab Bar để nhãn tiếng Việt có dấu không bị cắt mép dưới.
- **Do** dùng `SymbolView` (`expo-symbols`) đồng nhất cho mọi biểu tượng giao diện và bật `tabular-nums` cho mọi số tiền, chỉ số công tơ.

### Don't:
- **Don't** xếp thẻ lồng thẻ (`Card` bên trong `Card`) hay đặt vạch màu chỉ có ở một cạnh bên trái/phải của hộp bo góc.
- **Don't** dùng emoji hoặc ký tự Unicode làm biểu tượng thay thế icon hệ thống (`SymbolView`).
- **Don't** gắn thêm bóng đổ lớn lên trên thẻ đã có viền `1px`, hoặc tự ý đặt mã màu cứng tách khỏi bảng màu ngữ nghĩa của hệ thống.
