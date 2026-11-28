import { z } from 'zod';
import { AUTH_LIMITS, VaiTro } from '@lvtn/shared';

export function normalizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s.-]/g, '');
  if (cleaned.startsWith('+84')) {
    return `0${cleaned.slice(3)}`;
  }
  return cleaned;
}

export const phoneSchema = z
  .string({ error: 'Vui lòng nhập số điện thoại.' })
  .transform(normalizePhone)
  .refine((val) => /^0\d{9}$/.test(val), {
    message: 'Số điện thoại không hợp lệ (cần 10 chữ số, bắt đầu bằng 0 hoặc +84).',
  });

export const hoTenSchema = z
  .string({ error: 'Vui lòng nhập họ tên.' })
  .trim()
  .min(1, 'Họ tên không được để trống.')
  .max(AUTH_LIMITS.HO_TEN_MAX_LENGTH, `Họ tên tối đa ${AUTH_LIMITS.HO_TEN_MAX_LENGTH} ký tự.`);

export function passwordSchema(fieldLabel = 'Mật khẩu') {
  return z
    .string({ error: `Vui lòng nhập ${fieldLabel.toLowerCase()}.` })
    .refine((val) => val.trim().length > 0, {
      message: `${fieldLabel} không được chỉ gồm khoảng trắng.`,
    })
    .refine((val) => val.length >= AUTH_LIMITS.PASSWORD_MIN_LENGTH, {
      message: `${fieldLabel} phải có từ ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`,
    })
    .refine((val) => val.length <= AUTH_LIMITS.PASSWORD_MAX_LENGTH, {
      message: `${fieldLabel} tối đa ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`,
    });
}

export const registerRequestOtpSchema = z
  .object({
    soDienThoai: phoneSchema,
    hoTen: hoTenSchema,
    matKhau: passwordSchema('Mật khẩu'),
    xacNhanMatKhau: z.string({ error: 'Vui lòng xác nhận mật khẩu.' }).min(1, 'Vui lòng xác nhận mật khẩu.'),
  })
  .refine((data) => data.matKhau === data.xacNhanMatKhau, {
    path: ['xacNhanMatKhau'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export const upgradeLandlordSchema = z.object({
  soDienThoai: phoneSchema,
  matKhauHienTai: z.string({ error: 'Vui lòng nhập mật khẩu hiện tại.' }).min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
});

export const verifyOtpSchema = z.object({
  otpToken: z.string({ error: 'Thiếu phiên xác minh OTP.' }).min(1, 'Thiếu phiên xác minh OTP.'),
  maOtp: z
    .string({ error: 'Vui lòng nhập mã OTP.' })
    .trim()
    .regex(/^\d{6}$/, 'Mã OTP phải gồm đúng 6 chữ số.'),
});

export const resendOtpSchema = z.object({
  otpToken: z.string({ error: 'Thiếu phiên xác minh OTP.' }).min(1, 'Thiếu phiên xác minh OTP.'),
});

export const loginSchema = z.object({
  soDienThoai: phoneSchema,
  matKhau: z.string({ error: 'Vui lòng nhập mật khẩu.' }).min(1, 'Vui lòng nhập mật khẩu.'),
  vaiTroGanNhat: z.enum([VaiTro.CHU_TRO, VaiTro.KHACH_THUE], {
    error: 'Vai trò gần nhất không hợp lệ.',
  }).optional(),
});

export const switchRoleSchema = z.object({
  vaiTro: z.enum([VaiTro.CHU_TRO, VaiTro.KHACH_THUE], {
    error: 'Vai trò không hợp lệ.',
  }),
  refreshToken: z.string({ error: 'Thiếu mã làm mới phiên.' }).min(1, 'Thiếu mã làm mới phiên.'),
});

export const refreshSchema = z.object({
  refreshToken: z.string({ error: 'Thiếu mã làm mới phiên.' }).min(1, 'Thiếu mã làm mới phiên.'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const forgotPasswordRequestOtpSchema = z.object({
  soDienThoai: phoneSchema,
});

export const forgotPasswordResetSchema = z
  .object({
    resetToken: z
      .string({ error: 'Thiếu phiên đặt lại mật khẩu.' })
      .min(1, 'Thiếu phiên đặt lại mật khẩu.'),
    matKhauMoi: passwordSchema('Mật khẩu mới'),
    xacNhanMatKhauMoi: z
      .string({ error: 'Vui lòng xác nhận mật khẩu mới.' })
      .min(1, 'Vui lòng xác nhận mật khẩu mới.'),
  })
  .refine((data) => data.matKhauMoi === data.xacNhanMatKhauMoi, {
    path: ['xacNhanMatKhauMoi'],
    message: 'Mật khẩu xác nhận không khớp.',
  });
