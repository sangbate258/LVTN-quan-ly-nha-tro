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
