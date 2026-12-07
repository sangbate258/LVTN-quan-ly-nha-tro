import { MucDichOtp, VaiTro } from '@lvtn/shared';
import { Prisma, type TaiKhoan } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import {
  TOKEN_TTL,
  passwordVersion,
  signAccessToken,
  signOtpToken,
  signRefreshToken,
  signResetToken,
  verifyOtpToken,
  verifyRefreshToken,
  verifyResetToken,
} from '../../lib/jwt.js';
import {
  assertPasswordAttemptAllowed,
  hashPassword,
  recordPasswordFailure,
  resetPasswordFailures,
  verifyPassword,
} from '../../lib/password.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { issueOtp, verifyAndConsumeOtpInTx } from './otp.service.js';
import {
  deletePendingRegistration,
  getPendingRegistration,
  savePendingRegistration,
} from './pending-register.store.js';

export interface SafeTaiKhoan {
  maTaiKhoan: number;
  soDienThoai: string;
  hoTen: string;
  laChuTro: boolean;
  laKhachThue: boolean;
  vaiTroHienTai?: VaiTro;
  daXacMinhSoDienThoai: boolean;
  ngayTao: Date;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  vaiTro: VaiTro;
  taiKhoan: SafeTaiKhoan;
  soNhaTro?: number;
}

export function toSafeTaiKhoan(
  tk: Pick<
    TaiKhoan,
    'maTaiKhoan' | 'soDienThoai' | 'hoTen' | 'laChuTro' | 'daXacMinhSoDienThoai' | 'ngayTao'
  >,
  laKhachThue: boolean,
  vaiTroHienTai?: VaiTro,
): SafeTaiKhoan {
  return {
    maTaiKhoan: tk.maTaiKhoan,
    soDienThoai: tk.soDienThoai,
    hoTen: tk.hoTen,
    laChuTro: tk.laChuTro,
    laKhachThue,
    ...(vaiTroHienTai ? { vaiTroHienTai } : {}),
    daXacMinhSoDienThoai: tk.daXacMinhSoDienThoai,
    ngayTao: tk.ngayTao,
  };
}

// Tài khoản chỉ có vai trò Khách thuê: còn đăng nhập được giao diện Khách thuê khi từng là thành viên (kể cả đã rời).
// Tài khoản có thêm vai trò Chủ trọ: chỉ tính là có hai vai trò khi còn là thành viên chưa rời (ngayRoi rỗng); xem 2.3.1.2.
export async function hasKhachThueRole(
  tk: Pick<TaiKhoan, 'maTaiKhoan' | 'laChuTro'>,
  db: DbClient = prisma,
): Promise<boolean> {
  const count = await db.thanhVienHopDong.count({
    where: { maTaiKhoan: tk.maTaiKhoan, ...(tk.laChuTro ? { ngayRoi: null } : {}) },
  });
  return count > 0;
}

export async function issueSession(
  tk: TaiKhoan,
  vaiTro: VaiTro,
  db: DbClient = prisma,
): Promise<AuthSessionResponse> {
  const laKhachThue = await hasKhachThueRole(tk, db);
  const accessToken = signAccessToken(tk.maTaiKhoan, vaiTro);
  const refreshToken = signRefreshToken(tk.maTaiKhoan, vaiTro, tk.matKhau);
  const soNhaTro =
    vaiTro === VaiTro.CHU_TRO
      ? await db.nhaTro.count({ where: { maTaiKhoan: tk.maTaiKhoan } })
      : undefined;

  return {
    accessToken,
    refreshToken,
    vaiTro,
    taiKhoan: toSafeTaiKhoan(tk, laKhachThue, vaiTro),
    ...(soNhaTro !== undefined ? { soNhaTro } : {}),
  };
}

export async function checkRoleAndIssueSession(
  tk: TaiKhoan,
  vaiTro: VaiTro,
  db: DbClient = prisma,
): Promise<AuthSessionResponse> {
  if (vaiTro === VaiTro.CHU_TRO) {
    if (!tk.laChuTro) {
      throw new AppError(
        403,
        'CHUA_CO_VAI_TRO_CHU_TRO',
        'Tài khoản chưa có vai trò Chủ trọ. Vui lòng đăng ký bổ sung vai trò Chủ trọ.',
        { soDienThoai: tk.soDienThoai },
      );
    }
    return issueSession(tk, VaiTro.CHU_TRO, db);
  }

  const laKhachThue = await hasKhachThueRole(tk, db);
  if (!laKhachThue) {
    throw new AppError(
      403,
      'CHUA_CO_VAI_TRO_KHACH_THUE',
      'Vai trò Khách thuê chỉ được cấp khi Chủ trọ thêm bạn vào một hợp đồng.',
    );
  }
  return issueSession(tk, VaiTro.KHACH_THUE, db);
}

async function issueLoginSession(tk: TaiKhoan, vaiTroGanNhat?: VaiTro) {
  const vaiTro = tk.laChuTro && (
    vaiTroGanNhat !== VaiTro.KHACH_THUE || !(await hasKhachThueRole(tk))
  ) ? VaiTro.CHU_TRO : VaiTro.KHACH_THUE;
  return checkRoleAndIssueSession(tk, vaiTro);
}

export async function requestRegisterOtp(input: {
  soDienThoai: string;
  hoTen: string;
  matKhau: string;
}) {
  const existing = await prisma.taiKhoan.findUnique({
    where: { soDienThoai: input.soDienThoai },
    select: { maTaiKhoan: true, laChuTro: true },
  });

  if (existing?.laChuTro) {
    throw new AppError(
      409,
      'SO_DIEN_THOAI_DA_LA_CHU_TRO',
      'Số điện thoại này đã có tài khoản Chủ trọ, vui lòng đăng nhập.',
    );
  }

  if (existing && !existing.laChuTro) {
    throw new AppError(
      409,
      'TAI_KHOAN_KHACH_THUE_CAN_BO_SUNG_CHU_TRO',
      'Số điện thoại này đã có tài khoản Khách thuê. Vui lòng nhập mật khẩu hiện tại để bổ sung vai trò Chủ trọ.',
    );
  }

  const matKhauBam = await hashPassword(input.matKhau);
  const pendingId = savePendingRegistration({
    soDienThoai: input.soDienThoai,
    hoTen: input.hoTen,
    matKhauBam,
  });

  let otpMeta: { hetHanSauGiay: number; guiLaiSauGiay: number };
  try {
    otpMeta = await issueOtp(input.soDienThoai, MucDichOtp.DANG_KY);
  } catch (error) {
    deletePendingRegistration(pendingId);
    throw error;
  }

  const otpToken = signOtpToken({
    mucDich: MucDichOtp.DANG_KY,
    hanhDong: 'DANG_KY_CHU_TRO',
    soDienThoai: input.soDienThoai,
    pendingId,
  });

  return {
    canXacMinhOtp: true as const,
    otpToken,
    ...otpMeta,
  };
}

export async function upgradeLandlord(input: { soDienThoai: string; matKhauHienTai: string }) {
  const throttleKey = `login:${input.soDienThoai}`;
  assertPasswordAttemptAllowed(throttleKey);

  const tk = await prisma.taiKhoan.findUnique({
    where: { soDienThoai: input.soDienThoai },
  });

  if (!tk || !(await verifyPassword(input.matKhauHienTai, tk.matKhau))) {
    recordPasswordFailure(throttleKey);
    throw new AppError(401, 'THONG_TIN_DANG_NHAP_KHONG_DUNG', 'Số điện thoại hoặc mật khẩu không đúng.');
  }
  resetPasswordFailures(throttleKey);

  if (tk.laChuTro) {
    throw new AppError(
      409,
      'DA_CO_VAI_TRO_CHU_TRO',
      'Tài khoản này đã có vai trò Chủ trọ, vui lòng đăng nhập.',
    );
  }

  if (tk.daXacMinhSoDienThoai) {
    const updated = await prisma.taiKhoan.update({
      where: { maTaiKhoan: tk.maTaiKhoan },
      data: { laChuTro: true },
    });
    const session = await issueSession(updated, VaiTro.CHU_TRO);
    return {
      canXacMinhOtp: false as const,
      ...session,
      canTaoNhaTroDauTien: (session.soNhaTro ?? 0) === 0,
    };
  }

  const otpMeta = await issueOtp(tk.soDienThoai, MucDichOtp.XAC_MINH);
  const otpToken = signOtpToken({
    mucDich: MucDichOtp.XAC_MINH,
    hanhDong: 'BO_SUNG_CHU_TRO',
    soDienThoai: tk.soDienThoai,
    maTaiKhoan: tk.maTaiKhoan,
  });

  return {
    canXacMinhOtp: true as const,
    otpToken,
    ...otpMeta,
  };
}

export async function verifyOtp(input: { otpToken: string; maOtp: string }) {
  const claims = verifyOtpToken(input.otpToken);

  if (claims.hanhDong === 'DANG_KY_CHU_TRO') {
    if (!claims.pendingId) {
      throw new AppError(
        401,
        'PHIEN_DANG_KY_HET_HAN',
        'Phiên đăng ký không hợp lệ hoặc đã hết hạn, vui lòng thực hiện đăng ký lại.',
      );
    }

    const pending = getPendingRegistration(claims.pendingId);
    if (!pending || pending.soDienThoai !== claims.soDienThoai) {
      throw new AppError(
        401,
        'PHIEN_DANG_KY_HET_HAN',
        'Phiên đăng ký đã hết hạn, vui lòng thực hiện đăng ký lại.',
      );
    }

    let created: TaiKhoan;
    try {
      created = await verifyAndConsumeOtpInTx(claims.soDienThoai, claims.mucDich, input.maOtp, async (tx) => {
        const duplicate = await tx.taiKhoan.findUnique({
          where: { soDienThoai: pending.soDienThoai },
          select: { maTaiKhoan: true },
        });
        if (duplicate) {
          throw new AppError(
            409,
            'SO_DIEN_THOAI_DA_TON_TAI',
            'Số điện thoại này đã được đăng ký trước đó.',
          );
        }

        return tx.taiKhoan.create({
          data: {
            soDienThoai: pending.soDienThoai,
            hoTen: pending.hoTen,
            matKhau: pending.matKhauBam,
            laChuTro: true,
            daXacMinhSoDienThoai: true,
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(
          409,
          'SO_DIEN_THOAI_DA_TON_TAI',
          'Số điện thoại này đã được đăng ký trước đó.',
        );
      }
      throw error;
    }

    deletePendingRegistration(claims.pendingId);
    const session = await issueSession(created, VaiTro.CHU_TRO);
    return {
      ...session,
      canTaoNhaTroDauTien: true,
    };
  }

  if (claims.hanhDong === 'BO_SUNG_CHU_TRO') {
    if (!claims.maTaiKhoan) {
      throw new AppError(401, 'OTP_TOKEN_KHONG_HOP_LE', 'Phiên xác minh OTP không hợp lệ.');
    }

    const maTaiKhoan = claims.maTaiKhoan;
    const updated = await verifyAndConsumeOtpInTx(
      claims.soDienThoai,
      claims.mucDich,
      input.maOtp,
      async (tx) => {
        const tk = await tx.taiKhoan.findUnique({ where: { maTaiKhoan } });
        if (!tk) {
          throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
        }
        if (tk.laChuTro) {
          throw new AppError(
            409,
            'DA_CO_VAI_TRO_CHU_TRO',
            'Tài khoản này đã có vai trò Chủ trọ, vui lòng đăng nhập.',
          );
        }
        return tx.taiKhoan.update({
          where: { maTaiKhoan },
          data: {
            daXacMinhSoDienThoai: true,
            laChuTro: true,
          },
        });
      },
    );

    const session = await issueSession(updated, VaiTro.CHU_TRO);
    return {
      ...session,
      canTaoNhaTroDauTien: (session.soNhaTro ?? 0) === 0,
    };
  }

  if (claims.hanhDong === 'DANG_NHAP') {
    if (!claims.maTaiKhoan) {
      throw new AppError(401, 'OTP_TOKEN_KHONG_HOP_LE', 'Phiên xác minh OTP không hợp lệ.');
    }

    const maTaiKhoan = claims.maTaiKhoan;
    const updated = await verifyAndConsumeOtpInTx(
      claims.soDienThoai,
      claims.mucDich,
      input.maOtp,
      async (tx) => {
        const tk = await tx.taiKhoan.findUnique({ where: { maTaiKhoan } });
        if (!tk) {
          throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
        }
        return tx.taiKhoan.update({
          where: { maTaiKhoan },
          data: { daXacMinhSoDienThoai: true },
        });
      },
    );

    // Kiểm tra vai trò sau khi đã commit xác minh SĐT để lỗi 403 không làm mất trạng thái đã xác minh
    return issueLoginSession(updated, claims.vaiTroGanNhat);
  }

  if (claims.hanhDong === 'QUEN_MAT_KHAU') {
    if (!claims.maTaiKhoan) {
      throw new AppError(401, 'OTP_TOKEN_KHONG_HOP_LE', 'Phiên xác minh OTP không hợp lệ.');
    }

    const maTaiKhoan = claims.maTaiKhoan;
    const tk = await verifyAndConsumeOtpInTx(
      claims.soDienThoai,
      claims.mucDich,
      input.maOtp,
      async (tx) => {
        const account = await tx.taiKhoan.findUnique({ where: { maTaiKhoan } });
        if (!account) {
          throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
        }
        return account;
      },
    );

    const resetToken = signResetToken(tk.maTaiKhoan, tk.matKhau);
    return {
      resetToken,
      hetHanSauGiay: TOKEN_TTL.RESET_TOKEN_SECONDS,
    };
  }

  throw new AppError(400, 'HANH_DONG_OTP_KHONG_HOP_LE', 'Hành động xác minh OTP không hợp lệ.');
}

export async function resendOtp(input: { otpToken: string }) {
  const claims = verifyOtpToken(input.otpToken);

  if (claims.hanhDong === 'DANG_KY_CHU_TRO') {
    if (!claims.pendingId || !getPendingRegistration(claims.pendingId)) {
      throw new AppError(
        401,
        'PHIEN_DANG_KY_HET_HAN',
        'Phiên đăng ký đã hết hạn, vui lòng thực hiện đăng ký lại.',
      );
    }
  }

  const otpMeta = await issueOtp(claims.soDienThoai, claims.mucDich);
  return {
    ok: true,
    ...otpMeta,
  };
}

export async function login(input: { soDienThoai: string; matKhau: string; vaiTroGanNhat?: VaiTro }) {
  const throttleKey = `login:${input.soDienThoai}`;
  assertPasswordAttemptAllowed(throttleKey);

  const tk = await prisma.taiKhoan.findUnique({
    where: { soDienThoai: input.soDienThoai },
  });

  if (!tk || !(await verifyPassword(input.matKhau, tk.matKhau))) {
    recordPasswordFailure(throttleKey);
    throw new AppError(401, 'THONG_TIN_DANG_NHAP_KHONG_DUNG', 'Số điện thoại hoặc mật khẩu không đúng.');
  }
  resetPasswordFailures(throttleKey);

  if (!tk.daXacMinhSoDienThoai) {
    const otpMeta = await issueOtp(tk.soDienThoai, MucDichOtp.XAC_MINH);
    const otpToken = signOtpToken({
      mucDich: MucDichOtp.XAC_MINH,
      hanhDong: 'DANG_NHAP',
      maTaiKhoan: tk.maTaiKhoan,
      soDienThoai: tk.soDienThoai,
      vaiTroGanNhat: input.vaiTroGanNhat,
    });
    return {
      canXacMinhOtp: true as const,
      otpToken,
      ...otpMeta,
    };
  }

  const session = await issueLoginSession(tk, input.vaiTroGanNhat);
  return {
    canXacMinhOtp: false as const,
    ...session,
  };
}

export async function switchRole(maTaiKhoan: number, input: { vaiTro: VaiTro; refreshToken: string }) {
  const claims = verifyRefreshToken(input.refreshToken);
  if (claims.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(401, 'PHIEN_KHONG_HOP_LE', 'Phiên đăng nhập không hợp lệ.');
  }
  return refreshSession(input);
}

export async function refreshSession(input: { refreshToken: string; vaiTro?: VaiTro }) {
  const claims = verifyRefreshToken(input.refreshToken);

  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: claims.maTaiKhoan },
  });

  if (!tk || claims.pwv !== passwordVersion(tk.matKhau)) {
    throw new AppError(401, 'PHIEN_HET_HAN', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
  }

  // Khi tự làm mới phiên (không chuyển vai trò tường minh): tài khoản 2 vai trò vừa rời hết
  // hợp đồng thuê thì rơi về giao diện Chủ trọ thay vì 403 đăng xuất.
  if (input.vaiTro === undefined && claims.vaiTro === VaiTro.KHACH_THUE && tk.laChuTro) {
    const laKhachThue = await hasKhachThueRole(tk);
    if (!laKhachThue) {
      return issueSession(tk, VaiTro.CHU_TRO);
    }
  }

  return checkRoleAndIssueSession(tk, input.vaiTro ?? claims.vaiTro);
}

export async function logout(maTaiKhoan: number) {
  await prisma.taiKhoan.update({
    where: { maTaiKhoan },
    data: { maThietBiNhanThongBao: null },
  });

  return { ok: true };
}

export async function requestForgotPasswordOtp(input: { soDienThoai: string }) {
  const tk = await prisma.taiKhoan.findUnique({
    where: { soDienThoai: input.soDienThoai },
    select: { maTaiKhoan: true, soDienThoai: true },
  });

  if (!tk) {
    throw new AppError(
      404,
      'KHONG_TIM_THAY_TAI_KHOAN',
      'Không tìm thấy tài khoản với số điện thoại này.',
    );
  }

  const otpMeta = await issueOtp(tk.soDienThoai, MucDichOtp.QUEN_MAT_KHAU);
  const otpToken = signOtpToken({
    mucDich: MucDichOtp.QUEN_MAT_KHAU,
    hanhDong: 'QUEN_MAT_KHAU',
    maTaiKhoan: tk.maTaiKhoan,
    soDienThoai: tk.soDienThoai,
  });

  return {
    canXacMinhOtp: true as const,
    otpToken,
    ...otpMeta,
  };
}

export async function resetForgotPassword(input: { resetToken: string; matKhauMoi: string }) {
  const claims = verifyResetToken(input.resetToken);
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: claims.maTaiKhoan },
  });

  if (!tk || claims.pwv !== passwordVersion(tk.matKhau)) {
    throw new AppError(
      401,
      'RESET_TOKEN_KHONG_HOP_LE',
      'Phiên đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.',
    );
  }

  const matKhauMoiBam = await hashPassword(input.matKhauMoi);
  const updated = await prisma.taiKhoan.updateMany({
    where: {
      maTaiKhoan: tk.maTaiKhoan,
      matKhau: tk.matKhau,
    },
    data: {
      matKhau: matKhauMoiBam,
      daXacMinhSoDienThoai: true,
    },
  });

  if (updated.count !== 1) {
    throw new AppError(
      401,
      'RESET_TOKEN_KHONG_HOP_LE',
      'Phiên đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.',
    );
  }

  return {
    ok: true,
    message: 'Đặt lại mật khẩu thành công, vui lòng đăng nhập lại.',
  };
}
