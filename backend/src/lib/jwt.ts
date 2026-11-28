import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { MucDichOtp, VaiTro } from '@lvtn/shared';
import { env } from './env.js';
import { AppError } from './errors.js';

type TokenPurpose = 'access' | 'refresh' | 'otp' | 'reset' | 'reauth' | 'pwv';

export type OtpAction =
  | 'DANG_KY_CHU_TRO'
  | 'BO_SUNG_CHU_TRO'
  | 'DANG_NHAP'
  | 'QUEN_MAT_KHAU';

export interface AccessTokenClaims {
  typ: 'access';
  maTaiKhoan: number;
  vaiTro: VaiTro;
  jti: string;
}

export interface RefreshTokenClaims {
  typ: 'refresh';
  maTaiKhoan: number;
  vaiTro: VaiTro;
  pwv: string;
  jti: string;
  exp?: number;
}

export interface OtpTokenClaims {
  typ: 'otp';
  mucDich: MucDichOtp;
  hanhDong: OtpAction;
  soDienThoai: string;
  maTaiKhoan?: number;
  vaiTroGanNhat?: VaiTro;
  pendingId?: string;
  jti: string;
}

export interface ResetTokenClaims {
  typ: 'reset';
  maTaiKhoan: number;
  pwv: string;
  jti: string;
  exp?: number;
}

export interface ReAuthTokenClaims {
  typ: 'reauth';
  maTaiKhoan: number;
  vaiTro: VaiTro;
  jti: string;
}

export const TOKEN_TTL = {
  ACCESS_SECONDS: 15 * 60,
  REFRESH_SECONDS: 30 * 24 * 60 * 60,
  OTP_TOKEN_SECONDS: 10 * 60,
  RESET_TOKEN_SECONDS: 10 * 60,
  REAUTH_TOKEN_SECONDS: 5 * 60,
} as const;

// shortcut: danh sách thu hồi token nằm trên RAM (mất khi khởi động lại server) vì giữ nguyên 20 bảng schema.prisma
const revokedJtis = new Map<string, number>();

function deriveSecret(purpose: TokenPurpose): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`lvtn:${purpose}`).digest('hex');
}

function pruneRevokedJtis(nowMs = Date.now()): void {
  for (const [jti, expMs] of revokedJtis.entries()) {
    if (expMs <= nowMs) {
      revokedJtis.delete(jti);
    }
  }
}

export function revokeJti(jti: string, expSeconds?: number): void {
  const nowMs = Date.now();
  pruneRevokedJtis(nowMs);
  const expMs = expSeconds ? expSeconds * 1000 : nowMs + TOKEN_TTL.REFRESH_SECONDS * 1000;
  if (expMs > nowMs) {
    revokedJtis.set(jti, expMs);
  }
}

export function isJtiRevoked(jti: string): boolean {
  const expMs = revokedJtis.get(jti);
  if (expMs === undefined) {
    return false;
  }
  if (expMs <= Date.now()) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

export function clearRevokedJtisForTest(): void {
  revokedJtis.clear();
}

export function passwordVersion(passwordHash: string): string {
  return crypto.createHmac('sha256', deriveSecret('pwv')).update(passwordHash).digest('hex').slice(0, 16);
}

export function signAccessToken(maTaiKhoan: number, vaiTro: VaiTro): string {
  const payload: AccessTokenClaims = {
    typ: 'access',
    maTaiKhoan,
    vaiTro,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, deriveSecret('access'), { expiresIn: TOKEN_TTL.ACCESS_SECONDS });
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  return verifyTypedToken<AccessTokenClaims>(
    token,
    'access',
    'PHIEN_KHONG_HOP_LE',
    'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
  );
}

export function signRefreshToken(maTaiKhoan: number, vaiTro: VaiTro, passwordHash: string): string {
  const payload: RefreshTokenClaims = {
    typ: 'refresh',
    maTaiKhoan,
    vaiTro,
    pwv: passwordVersion(passwordHash),
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, deriveSecret('refresh'), { expiresIn: TOKEN_TTL.REFRESH_SECONDS });
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  return verifyTypedToken<RefreshTokenClaims>(
    token,
    'refresh',
    'REFRESH_TOKEN_KHONG_HOP_LE',
    'Phiên làm mới không hợp lệ hoặc đã hết hạn, vui lòng đăng nhập lại.',
  );
}

export function signOtpToken(input: Omit<OtpTokenClaims, 'typ' | 'jti'>): string {
  const payload: OtpTokenClaims = {
    typ: 'otp',
    mucDich: input.mucDich,
    hanhDong: input.hanhDong,
    soDienThoai: input.soDienThoai,
    ...(input.maTaiKhoan !== undefined ? { maTaiKhoan: input.maTaiKhoan } : {}),
    ...(input.vaiTroGanNhat !== undefined ? { vaiTroGanNhat: input.vaiTroGanNhat } : {}),
    ...(input.pendingId !== undefined ? { pendingId: input.pendingId } : {}),
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, deriveSecret('otp'), { expiresIn: TOKEN_TTL.OTP_TOKEN_SECONDS });
}

export function verifyOtpToken(token: string): OtpTokenClaims {
  return verifyTypedToken<OtpTokenClaims>(
    token,
    'otp',
    'OTP_TOKEN_KHONG_HOP_LE',
    'Phiên xác minh OTP không hợp lệ hoặc đã hết hạn, vui lòng thực hiện lại.',
  );
}

export function signResetToken(maTaiKhoan: number, passwordHash: string): string {
  const payload: ResetTokenClaims = {
    typ: 'reset',
    maTaiKhoan,
    pwv: passwordVersion(passwordHash),
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, deriveSecret('reset'), { expiresIn: TOKEN_TTL.RESET_TOKEN_SECONDS });
}

export function verifyResetToken(token: string): ResetTokenClaims {
  return verifyTypedToken<ResetTokenClaims>(
    token,
    'reset',
    'RESET_TOKEN_KHONG_HOP_LE',
    'Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.',
  );
}

export function signReAuthToken(maTaiKhoan: number, vaiTro: VaiTro): string {
  const payload: ReAuthTokenClaims = {
    typ: 'reauth',
    maTaiKhoan,
    vaiTro,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, deriveSecret('reauth'), { expiresIn: TOKEN_TTL.REAUTH_TOKEN_SECONDS });
}

export function verifyReAuthToken(token: string): ReAuthTokenClaims {
  return verifyTypedToken<ReAuthTokenClaims>(
    token,
    'reauth',
    'REAUTH_TOKEN_KHONG_HOP_LE',
    'Xác thực mật khẩu đã hết hạn, vui lòng xác thực lại.',
  );
}

function verifyTypedToken<T extends { typ: TokenPurpose; jti: string }>(
  token: string,
  expectedType: T['typ'],
  errorCode: string,
  errorMessage: string,
): T {
  try {
    const decoded = jwt.verify(token, deriveSecret(expectedType));
    if (typeof decoded !== 'object' || decoded === null || decoded.typ !== expectedType || !decoded.jti) {
      throw new AppError(401, errorCode, errorMessage);
    }
    if (isJtiRevoked(decoded.jti)) {
      throw new AppError(401, errorCode, errorMessage);
    }
    return decoded as T;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, errorCode, errorMessage);
  }
}
