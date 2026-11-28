# Ứng dụng Quản lý nhà trọ

Chạy `npm run build:shared` ở thư mục gốc để sinh mã và kiểu TypeScript cho `@lvtn/shared`. Sao chép `mobile/.env.example` thành `mobile/.env` và đặt `EXPO_PUBLIC_API_URL` theo địa chỉ backend. Dùng `http://127.0.0.1:3000` cho web trên cùng máy, hoặc IP LAN của máy chạy backend cho điện thoại.

1. Ở thư mục gốc, chạy `npm run dev --workspace backend` với MySQL dev đang chạy. Mở http://127.0.0.1:3000/health để kiểm tra phản hồi `{"ok":true}`.
2. Trong `mobile/`, chạy `npx expo start` cho ứng dụng native hoặc `npx expo start --web` cho web. Với cổng mặc định, mở http://localhost:8081 và chọn **Đăng ký tài khoản Chủ trọ**.
3. Điền dữ liệu thử với số điện thoại chưa đăng ký và chọn **Gửi mã OTP**. Lấy mã trong dòng `[DEV SMS]` của terminal backend (chế độ development) rồi nhập vào ứng dụng. Khi xác minh thành công, ứng dụng hiển thị họ tên và nút **Đăng xuất**.

Ứng dụng lưu phiên bằng SecureStore trên Android/iOS. Bản web lưu cặp token bằng `sessionStorage` theo tab và vai trò gần nhất bằng `localStorage`. Phiên web kết thúc khi đóng tab.

Kiểm tra bằng `npm run typecheck --workspace mobile` ở thư mục gốc và `npx expo lint`, `npx expo-doctor` trong `mobile/`.
