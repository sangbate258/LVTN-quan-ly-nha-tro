import crypto from 'node:crypto';
import { findVietQrBankByBin } from '@lvtn/shared';
import type { TaiKhoan } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import {
  TOKEN_TTL,
  signAccessToken,
  signReAuthToken,
  signRefreshToken,
  verifyReAuthToken,
} from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthContext } from '../../middlewares/auth.js';
import { hasKhachThueRole, toSafeTaiKhoan } from './auth.service.js';

async function findTaiKhoanOrThrow(maTaiKhoan: number): Promise<TaiKhoan> {
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan },
  });
  if (!tk) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }
  return tk;
}

function assertValidReAuthToken(auth: AuthContext, reAuthToken: string): void {
  const claims = verifyReAuthToken(reAuthToken);
  if (claims.maTaiKhoan !== auth.maTaiKhoan || claims.vaiTro !== auth.vaiTro) {
    throw new AppError(
      401,
      'REAUTH_TOKEN_KHONG_HOP_LE',
      'Xác thực mật khẩu không hợp lệ hoặc đã hết hạn, vui lòng xác thực lại.',
    );
  }
}

function hasBankAccountSetup(
  tk: Pick<TaiKhoan, 'maNganHang' | 'soTaiKhoan' | 'tenChuTaiKhoan'>,
): boolean {
  return Boolean(tk.maNganHang && tk.soTaiKhoan && tk.tenChuTaiKhoan);
}

function toBankAccountResponse(
  tk: Pick<TaiKhoan, 'maNganHang' | 'soTaiKhoan' | 'tenChuTaiKhoan'>,
) {
  return {
    daThietLap: hasBankAccountSetup(tk),
    maNganHang: tk.maNganHang,
    nganHang: tk.maNganHang ? (findVietQrBankByBin(tk.maNganHang) ?? null) : null,
    soTaiKhoan: tk.soTaiKhoan,
    tenChuTaiKhoan: tk.tenChuTaiKhoan,
  };
}

function buildWebhookUrl(baseUrl: string, maTaiKhoan: number): string {
  return `${baseUrl.replace(/\/+$/, '')}/api/webhooks/bank/${maTaiKhoan}`;
}

export async function getMe(auth: AuthContext) {
  const tk = await findTaiKhoanOrThrow(auth.maTaiKhoan);
  const laKhachThue = await hasKhachThueRole(tk);
  return toSafeTaiKhoan(tk, laKhachThue, auth.vaiTro);
}

export async function updateProfile(auth: AuthContext, input: { hoTen: string }) {
  const updated = await prisma.taiKhoan.update({
    where: { maTaiKhoan: auth.maTaiKhoan },
    data: { hoTen: input.hoTen },
  });

  const laKhachThue = await hasKhachThueRole(updated);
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

export async function getBankAccount(maTaiKhoan: number) {
  const tk = await findTaiKhoanOrThrow(maTaiKhoan);
  return toBankAccountResponse(tk);
}

export async function updateBankAccount(
  auth: AuthContext,
  input: { reAuthToken: string; maNganHang: string; soTaiKhoan: string; tenChuTaiKhoan: string },
) {
  assertValidReAuthToken(auth, input.reAuthToken);
  await findTaiKhoanOrThrow(auth.maTaiKhoan);

  const updated = await prisma.taiKhoan.update({
    where: { maTaiKhoan: auth.maTaiKhoan },
    data: {
      maNganHang: input.maNganHang,
      soTaiKhoan: input.soTaiKhoan,
      tenChuTaiKhoan: input.tenChuTaiKhoan,
    },
  });

  return toBankAccountResponse(updated);
}

export async function getWebhookConfig(maTaiKhoan: number, baseUrl: string) {
  const tk = await findTaiKhoanOrThrow(maTaiKhoan);
  const daKetNoi = Boolean(tk.khoaXacThucWebhook);
  return {
    daThietLapNganHang: hasBankAccountSetup(tk),
    daKetNoi,
    webhookUrl: daKetNoi ? buildWebhookUrl(baseUrl, tk.maTaiKhoan) : null,
  };
}

export async function connectWebhook(
  auth: AuthContext,
  input: { reAuthToken: string },
  baseUrl: string,
) {
  assertValidReAuthToken(auth, input.reAuthToken);
  const tk = await findTaiKhoanOrThrow(auth.maTaiKhoan);

  if (!hasBankAccountSetup(tk)) {
    throw new AppError(
      400,
      'CHUA_CO_TAI_KHOAN_NGAN_HANG',
      'Vui lòng thiết lập tài khoản ngân hàng nhận tiền trước khi kết nối thông báo biến động số dư.',
    );
  }

  // Lưu ngay khóa mới khi Chủ trọ kích hoạt/tạo lại kết nối (Cách B, xem CAN_SUA_LUAN_VAN.md 2.3.1.8)
  const khoaXacThucWebhook = crypto.randomBytes(32).toString('hex');
  await prisma.taiKhoan.update({
    where: { maTaiKhoan: tk.maTaiKhoan },
    data: { khoaXacThucWebhook },
  });

  return {
    daKetNoi: true,
    webhookUrl: buildWebhookUrl(baseUrl, tk.maTaiKhoan),
    khoaXacThucWebhook,
  };
}

export async function disconnectWebhook(auth: AuthContext, input: { reAuthToken: string }) {
  assertValidReAuthToken(auth, input.reAuthToken);
  await findTaiKhoanOrThrow(auth.maTaiKhoan);

  await prisma.taiKhoan.update({
    where: { maTaiKhoan: auth.maTaiKhoan },
    data: { khoaXacThucWebhook: null },
  });

  return { daKetNoi: false };
}
