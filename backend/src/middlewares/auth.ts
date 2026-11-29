import type { RequestHandler } from 'express';
import type { VaiTro } from '@lvtn/shared';
import { AppError } from '../lib/errors.js';
import { verifyAccessToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';

export interface AuthContext {
  maTaiKhoan: number;
  vaiTro: VaiTro;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError(401, 'CHUA_DANG_NHAP', 'Vui lòng đăng nhập để tiếp tục.');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'CHUA_DANG_NHAP', 'Vui lòng đăng nhập để tiếp tục.');
  }

  const claims = verifyAccessToken(token);
  req.auth = {
    maTaiKhoan: claims.maTaiKhoan,
    vaiTro: claims.vaiTro,
  };
  next();
};

export function requireRole(...roles: VaiTro[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      throw new AppError(401, 'CHUA_DANG_NHAP', 'Vui lòng đăng nhập để tiếp tục.');
    }
    if (!roles.includes(req.auth.vaiTro)) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Tài khoản không có quyền thực hiện thao tác này với vai trò hiện tại.',
      );
    }
    next();
  };
}

/** Phân quyền theo dữ liệu tài khoản (`laChuTro`), không phụ thuộc vai trò giao diện đang chọn (4.1.13 TC 1 d). */
export const requireLandlordAccount: RequestHandler = async (req, _res, next) => {
  if (!req.auth) {
    throw new AppError(401, 'CHUA_DANG_NHAP', 'Vui lòng đăng nhập để tiếp tục.');
  }
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: req.auth.maTaiKhoan },
    select: { laChuTro: true },
  });
  if (!tk || !tk.laChuTro) {
    throw new AppError(
      403,
      'KHONG_CO_QUYEN',
      'Tài khoản này không có quyền Chủ trọ.',
    );
  }
  next();
};
