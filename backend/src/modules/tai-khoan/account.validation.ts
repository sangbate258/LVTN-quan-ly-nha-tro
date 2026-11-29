import { isValidVietQrBankBin } from '@lvtn/shared';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { hoTenSchema, passwordSchema } from './auth.validation.js';

const rawUpdateProfileSchema = z
  .object({
    hoTen: hoTenSchema,
  })
  .strict();

export function parseUpdateProfileInput(body: unknown): { hoTen: string } {
  if (typeof body === 'object' && body !== null && 'soDienThoai' in body) {
    throw new AppError(
      400,
      'KHONG_DUOC_SUA_SO_DIEN_THOAI',
      'Số điện thoại đăng nhập không được chỉnh sửa.',
    );
  }
  return rawUpdateProfileSchema.parse(body);
}

export const changePasswordSchema = z
  .object({
    matKhauHienTai: z
      .string({ error: 'Vui lòng nhập mật khẩu hiện tại.' })
      .min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    matKhauMoi: passwordSchema('Mật khẩu mới'),
    xacNhanMatKhauMoi: z
      .string({ error: 'Vui lòng xác nhận mật khẩu mới.' })
      .min(1, 'Vui lòng xác nhận mật khẩu mới.'),
  })
  .refine((data) => data.matKhauMoi === data.xacNhanMatKhauMoi, {
    path: ['xacNhanMatKhauMoi'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export const reAuthSchema = z.object({
  matKhauHienTai: z
    .string({ error: 'Vui lòng nhập mật khẩu hiện tại.' })
    .min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
});

export const deviceTokenSchema = z.object({
  maThietBiNhanThongBao: z
    .string({ error: 'Mã thiết bị phải là chuỗi hoặc null.' })
    .trim()
    .min(1, 'Mã thiết bị không được để trống.')
    .max(255, 'Mã thiết bị tối đa 255 ký tự.')
    .nullable(),
});

const reAuthTokenFieldSchema = z
  .string({ error: 'Thiếu mã xác thực mật khẩu, vui lòng xác thực lại.' })
  .trim()
  .min(1, 'Thiếu mã xác thực mật khẩu, vui lòng xác thực lại.');

export const reAuthTokenOnlySchema = z.object({
  reAuthToken: reAuthTokenFieldSchema,
});

export const updateBankAccountSchema = z.object({
  reAuthToken: reAuthTokenFieldSchema,
  maNganHang: z
    .string({ error: 'Vui lòng chọn ngân hàng nhận tiền.' })
    .trim()
    .refine(
      isValidVietQrBankBin,
      'Ngân hàng không hợp lệ, vui lòng chọn ngân hàng trong danh sách hỗ trợ VietQR.',
    ),
  soTaiKhoan: z
    .string({ error: 'Vui lòng nhập số tài khoản.' })
    .trim()
    .regex(/^\d{4,30}$/, 'Số tài khoản chỉ được gồm chữ số (từ 4 đến 30 chữ số).'),
  tenChuTaiKhoan: z
    .string({ error: 'Vui lòng nhập tên chủ tài khoản.' })
    .transform((val) => val.trim().replace(/\s+/g, ' '))
    .refine((val) => val.length >= 2 && val.length <= 100, {
      message: 'Tên chủ tài khoản phải có từ 2 đến 100 ký tự.',
    })
    .refine((val) => /^[A-Z]+(?: [A-Z]+)*$/.test(val), {
      message: 'Tên chủ tài khoản phải viết hoa không dấu như trên thẻ ngân hàng (ví dụ: NGUYEN VAN A).',
    }),
});
