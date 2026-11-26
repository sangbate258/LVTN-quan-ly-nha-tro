import { AppError } from '../../lib/errors.js';
import {
  TOKEN_TTL,
  signAccessToken,
  signReAuthToken,
  signRefreshToken,
} from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthContext } from '../../middlewares/auth.js';
import { hasKhachThueRole, toSafeTaiKhoan } from './auth.service.js';

export async function getMe(auth: AuthContext) {
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: auth.maTaiKhoan },
  });
  if (!tk) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }

  const laKhachThue = await hasKhachThueRole(tk.maTaiKhoan);
  return toSafeTaiKhoan(tk, laKhachThue, auth.vaiTro);
}

export async function updateProfile(auth: AuthContext, input: { hoTen: string }) {
  const updated = await prisma.taiKhoan.update({
    where: { maTaiKhoan: auth.maTaiKhoan },
    data: { hoTen: input.hoTen },
  });

  const laKhachThue = await hasKhachThueRole(updated.maTaiKhoan);
  return toSafeTaiKhoan(updated, laKhachThue, auth.vaiTro);
}

export async function changePassword(
  auth: AuthContext,
  input: { matKhauHienTai: string; matKhauMoi: string },
) {
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: auth.maTaiKhoan },
  });
  if (!tk) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }

  if (!(await verifyPassword(input.matKhauHienTai, tk.matKhau))) {
    throw new AppError(400, 'MAT_KHAU_HIEN_TAI_SAI', 'Mật khẩu hiện tại không chính xác.');
  }

  const matKhauMoiBam = await hashPassword(input.matKhauMoi);
  const updated = await prisma.taiKhoan.update({
    where: { maTaiKhoan: tk.maTaiKhoan },
    data: { matKhau: matKhauMoiBam },
  });

  const accessToken = signAccessToken(updated.maTaiKhoan, auth.vaiTro);
  const refreshToken = signRefreshToken(updated.maTaiKhoan, auth.vaiTro, updated.matKhau);

  return {
    ok: true,
    accessToken,
    refreshToken,
  };
}

export async function reAuth(auth: AuthContext, input: { matKhauHienTai: string }) {
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: auth.maTaiKhoan },
  });
  if (!tk) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }

  if (!(await verifyPassword(input.matKhauHienTai, tk.matKhau))) {
    throw new AppError(401, 'MAT_KHAU_HIEN_TAI_SAI', 'Mật khẩu hiện tại không chính xác.');
  }

  return {
    reAuthToken: signReAuthToken(tk.maTaiKhoan, auth.vaiTro),
    hetHanSauGiay: TOKEN_TTL.REAUTH_TOKEN_SECONDS,
  };
}

export async function updateDeviceToken(
  maTaiKhoan: number,
  input: { maThietBiNhanThongBao: string | null },
) {
  await prisma.taiKhoan.update({
    where: { maTaiKhoan },
    data: { maThietBiNhanThongBao: input.maThietBiNhanThongBao },
  });

  return { ok: true };
}
