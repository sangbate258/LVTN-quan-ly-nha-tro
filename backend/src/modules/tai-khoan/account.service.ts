import crypto from 'node:crypto';
import { findVietQrBankByBin, TrangThaiHopDong, VaiTro } from '@lvtn/shared';
import { Prisma, type TaiKhoan } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import {
  TOKEN_TTL,
  passwordVersion,
  signAccessToken,
  signReAuthToken,
  signRefreshToken,
  verifyReAuthToken,
} from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma, registerPostCommitHook } from '../../lib/prisma.js';
import { safeUnlinkUploadFiles } from '../../lib/upload.js';
import type { AuthContext } from '../../middlewares/auth.js';
import {
  cascadeDeleteNhaTrosInTx,
  loadBlockingCountsByHouseIds,
} from '../nha-tro/nha-tro.service.js';
import { hasKhachThueRole, toSafeTaiKhoan, type SafeTaiKhoan } from './auth.service.js';

async function findTaiKhoanOrThrow(maTaiKhoan: number): Promise<TaiKhoan> {
  const tk = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan },
  });
  if (!tk) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }
  return tk;
}

function assertValidReAuthToken(auth: AuthContext, reAuthToken: string, passwordHash: string): void {
  const claims = verifyReAuthToken(reAuthToken);
  if (
    claims.maTaiKhoan !== auth.maTaiKhoan ||
    claims.vaiTro !== auth.vaiTro ||
    claims.pwv !== passwordVersion(passwordHash)
  ) {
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
  await findTaiKhoanOrThrow(auth.maTaiKhoan);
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
    reAuthToken: signReAuthToken(tk.maTaiKhoan, auth.vaiTro, tk.matKhau),
    hetHanSauGiay: TOKEN_TTL.REAUTH_TOKEN_SECONDS,
  };
}

export async function updateDeviceToken(
  maTaiKhoan: number,
  input: { maThietBiNhanThongBao: string | null },
) {
  await findTaiKhoanOrThrow(maTaiKhoan);
  await prisma.$transaction(async (tx) => {
    // Một mã thiết bị chỉ gắn cho một tài khoản đăng nhập sau cùng để tránh đẩy thông báo chéo tài khoản.
    if (input.maThietBiNhanThongBao) {
      await tx.taiKhoan.updateMany({
        where: {
          maThietBiNhanThongBao: input.maThietBiNhanThongBao,
          maTaiKhoan: { not: maTaiKhoan },
        },
        data: { maThietBiNhanThongBao: null },
      });
    }

    await tx.taiKhoan.update({
      where: { maTaiKhoan },
      data: { maThietBiNhanThongBao: input.maThietBiNhanThongBao },
    });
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
  verifyReAuthToken(input.reAuthToken);
  const tk = await findTaiKhoanOrThrow(auth.maTaiKhoan);
  assertValidReAuthToken(auth, input.reAuthToken, tk.matKhau);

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
  verifyReAuthToken(input.reAuthToken);
  const tk = await findTaiKhoanOrThrow(auth.maTaiKhoan);
  assertValidReAuthToken(auth, input.reAuthToken, tk.matKhau);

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
  verifyReAuthToken(input.reAuthToken);
  const tk = await findTaiKhoanOrThrow(auth.maTaiKhoan);
  assertValidReAuthToken(auth, input.reAuthToken, tk.matKhau);

  await prisma.taiKhoan.update({
    where: { maTaiKhoan: auth.maTaiKhoan },
    data: { khoaXacThucWebhook: null },
  });

  return { daKetNoi: false };
}

export interface DeleteAccountPreviewDto {
  cheDoXoa: 'XOA_TAI_KHOAN' | 'XOA_VAI_TRO_CHU_TRO';
  giuTaiKhoanKhachThue: boolean;
  coTheXoa: boolean;
  lyDoChan: string | null;
  thongKe: {
    soNhaTro: number;
    soPhong: number;
    soPhongDangThue: number;
    soPhongGiuCho: number;
    soHopDongHieuLuc: number;
    soHopDongCu: number;
    soGiaoDichNganHang: number;
  };
}

export interface DeleteAccountResultDto {
  ok: true;
  hanhDong: 'DA_XOA_TAI_KHOAN' | 'CHUYEN_KHACH_THUE';
  session: {
    accessToken: string;
    refreshToken: string;
    vaiTro: VaiTro;
    taiKhoan: SafeTaiKhoan;
  } | null;
}

function summarizeHouseBlocking(
  blockingMap: Map<number, { phongDangThue: number; phongGiuCho: number; hopDongHieuLuc: number }>,
) {
  let soPhongDangThue = 0;
  let soPhongGiuCho = 0;
  let soHopDongHieuLuc = 0;
  for (const counts of blockingMap.values()) {
    soPhongDangThue += counts.phongDangThue;
    soPhongGiuCho += counts.phongGiuCho;
    soHopDongHieuLuc += counts.hopDongHieuLuc;
  }

  const reasons: string[] = [];
  if (soPhongDangThue > 0) {
    reasons.push(`${soPhongDangThue} phòng đang thuê`);
  } else if (soHopDongHieuLuc > 0) {
    reasons.push(`${soHopDongHieuLuc} hợp đồng hiệu lực`);
  }
  if (soPhongGiuCho > 0) {
    reasons.push(`${soPhongGiuCho} phòng đang giữ chỗ`);
  }

  return { soPhongDangThue, soPhongGiuCho, soHopDongHieuLuc, reasons };
}

export async function getDeleteAccountPreview(maTaiKhoan: number): Promise<DeleteAccountPreviewDto> {
  const houses = await prisma.nhaTro.findMany({
    where: { maTaiKhoan },
    select: { maNhaTro: true },
  });
  const houseIds = houses.map((h) => h.maNhaTro);

  const [
    blockingMap,
    soPhong,
    soHopDongCu,
    soGiaoDichNganHang,
    externalActiveTenantCount,
    externalSuCoCount,
  ] = await Promise.all([
    loadBlockingCountsByHouseIds(houseIds),
    houseIds.length > 0 ? prisma.phong.count({ where: { maNhaTro: { in: houseIds } } }) : 0,
    houseIds.length > 0
      ? prisma.hopDong.count({
          where: {
            phong: { maNhaTro: { in: houseIds } },
            trangThai: TrangThaiHopDong.DA_THANH_LY,
          },
        })
      : 0,
    prisma.giaoDichNganHang.count({ where: { maTaiKhoan } }),
    prisma.thanhVienHopDong.count({
      where: {
        maTaiKhoan,
        ngayRoi: null,
        ...(houseIds.length > 0 ? { hopDong: { phong: { maNhaTro: { notIn: houseIds } } } } : {}),
      },
    }),
    prisma.suCo.count({
      where: {
        maTaiKhoan,
        ...(houseIds.length > 0 ? { phong: { maNhaTro: { notIn: houseIds } } } : {}),
      },
    }),
  ]);

  const { soPhongDangThue, soPhongGiuCho, soHopDongHieuLuc, reasons } =
    summarizeHouseBlocking(blockingMap);
  const coTheXoa = reasons.length === 0;
  const giuTaiKhoanKhachThue = externalActiveTenantCount > 0 || externalSuCoCount > 0;

  return {
    cheDoXoa: giuTaiKhoanKhachThue ? 'XOA_VAI_TRO_CHU_TRO' : 'XOA_TAI_KHOAN',
    giuTaiKhoanKhachThue,
    coTheXoa,
    lyDoChan: coTheXoa
      ? null
      : `Không thể xóa vì bạn vẫn còn ${reasons.join(', ')}. Hãy thanh lý hợp đồng và bỏ giữ chỗ ở tất cả nhà trọ trước.`,
    thongKe: {
      soNhaTro: houseIds.length,
      soPhong,
      soPhongDangThue,
      soPhongGiuCho,
      soHopDongHieuLuc,
      soHopDongCu,
      soGiaoDichNganHang,
    },
  };
}

export async function deleteLandlordAccount(
  auth: AuthContext,
  input: { reAuthToken: string },
): Promise<DeleteAccountResultDto> {
  verifyReAuthToken(input.reAuthToken);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT maTaiKhoan FROM TAIKHOAN WHERE maTaiKhoan = ${auth.maTaiKhoan} FOR UPDATE`;
    const tk = await tx.taiKhoan.findUnique({ where: { maTaiKhoan: auth.maTaiKhoan } });
    if (!tk) {
      throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
    }
    assertValidReAuthToken(auth, input.reAuthToken, tk.matKhau);
    if (!tk.laChuTro) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Tài khoản này không có quyền Chủ trọ.');
    }

    const houses = await tx.nhaTro.findMany({
      where: { maTaiKhoan: auth.maTaiKhoan },
      select: { maNhaTro: true },
    });
    const houseIds = houses.map((h) => h.maNhaTro);
    if (houseIds.length > 0) {
      await tx.$queryRaw`
        SELECT maNhaTro FROM NHATRO WHERE maTaiKhoan = ${auth.maTaiKhoan} ORDER BY maNhaTro ASC FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT maPhong FROM PHONG WHERE maNhaTro IN (${Prisma.join(houseIds)}) ORDER BY maPhong ASC FOR UPDATE
      `;
    }

    const blockingMap = await loadBlockingCountsByHouseIds(houseIds, tx);
    const { soPhongDangThue, soPhongGiuCho, soHopDongHieuLuc, reasons } =
      summarizeHouseBlocking(blockingMap);
    if (reasons.length > 0) {
      throw new AppError(
        409,
        'TAI_KHOAN_CON_PHONG_HOAT_DONG',
        `Không thể xóa vì bạn vẫn còn ${reasons.join(', ')}. Hãy thanh lý hợp đồng và bỏ giữ chỗ ở tất cả nhà trọ trước.`,
        { blocking: { soPhongDangThue, soPhongGiuCho, soHopDongHieuLuc } },
      );
    }

    const uploadPaths = await cascadeDeleteNhaTrosInTx(tx, houseIds);
    await tx.giaoDichNganHang.deleteMany({ where: { maTaiKhoan: auth.maTaiKhoan } });
    await tx.nhatKyThayDoi.deleteMany({ where: { maTaiKhoan: auth.maTaiKhoan } });

    const [remainingActiveTenantCount, remainingExternalSuCoCount] = await Promise.all([
      tx.thanhVienHopDong.count({ where: { maTaiKhoan: auth.maTaiKhoan, ngayRoi: null } }),
      tx.suCo.count({ where: { maTaiKhoan: auth.maTaiKhoan } }),
    ]);

    if (uploadPaths.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(uploadPaths));
    }

    // Nhánh 1: Giữ lại tài khoản Khách thuê khi còn hợp đồng đang thuê hoặc từng gửi sự cố ở nhà trọ khác (bảo toàn SUCO.maTaiKhoan NOT NULL).
    if (remainingActiveTenantCount > 0 || remainingExternalSuCoCount > 0) {
      const updated = await tx.taiKhoan.update({
        where: { maTaiKhoan: auth.maTaiKhoan },
        data: {
          laChuTro: false,
          maNganHang: null,
          soTaiKhoan: null,
          tenChuTaiKhoan: null,
          khoaXacThucWebhook: null,
        },
      });
      const laKhachThue = await hasKhachThueRole(updated, tx);
      const accessToken = signAccessToken(updated.maTaiKhoan, VaiTro.KHACH_THUE);
      const refreshToken = signRefreshToken(updated.maTaiKhoan, VaiTro.KHACH_THUE, updated.matKhau);
      return {
        ok: true,
        hanhDong: 'CHUYEN_KHACH_THUE',
        session: {
          accessToken,
          refreshToken,
          vaiTro: VaiTro.KHACH_THUE,
          taiKhoan: toSafeTaiKhoan(updated, laKhachThue, VaiTro.KHACH_THUE),
        },
      };
    }

    // Nhánh 2: Thuần Chủ trọ -> gỡ liên kết thành viên cũ/yêu cầu/chỉ số (nếu có), dọn thông báo/OTP và xóa hẳn dòng TAIKHOAN.
    await tx.chiSoDienNuoc.updateMany({
      where: { maNguoiGui: auth.maTaiKhoan },
      data: { maNguoiGui: null },
    });
    await tx.yeuCauThanhVien.updateMany({
      where: { maNguoiGui: auth.maTaiKhoan },
      data: { maNguoiGui: null },
    });
    await tx.thanhVienHopDong.updateMany({
      where: { maTaiKhoan: auth.maTaiKhoan },
      data: { maTaiKhoan: null },
    });
    await tx.thongBaoNguoiNhan.deleteMany({ where: { maTaiKhoan: auth.maTaiKhoan } });
    await tx.maOtp.deleteMany({ where: { soDienThoai: tk.soDienThoai } });
    await tx.taiKhoan.delete({ where: { maTaiKhoan: auth.maTaiKhoan } });

    return {
      ok: true,
      hanhDong: 'DA_XOA_TAI_KHOAN',
      session: null,
    };
  });
}
