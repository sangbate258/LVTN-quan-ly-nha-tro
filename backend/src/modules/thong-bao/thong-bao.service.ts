import {
  LoaiThongBao,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  VaiTro,
} from '@lvtn/shared';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from './thong-bao.helper.js';
import type {
  CreateThongBaoChungInput,
  ListThongBaoQuery,
} from './thong-bao.validation.js';

export interface ThongBaoItemDto {
  maThongBao: number;
  maNhaTro: number;
  tenNhaTro: string;
  loaiThongBao: LoaiThongBao;
  tieuDe: string;
  noiDung: string;
  maDoiTuong: number | null;
  thoiDiemGui: string;
  daDoc: boolean;
  thoiDiemDoc: string | null;
}

export interface ThongBaoDetailDto extends ThongBaoItemDto {
  coQuyenDieuHuong: boolean;
  doiTuongVaiTro: VaiTro | null;
  lyDoMatQuyen: string | null;
}

export async function listThongBaoCuaToi(
  maTaiKhoan: number,
  vaiTro: VaiTro,
  query: ListThongBaoQuery,
) {
  const onlyUnread = query.chiChuaDoc === 'true';
  const limit = query.limit ?? 50;
  const roleHouseFilter =
    vaiTro === VaiTro.CHU_TRO
      ? { nhaTro: { maTaiKhoan } }
      : { nhaTro: { maTaiKhoan: { not: maTaiKhoan } } };

  const [rows, soChuaDoc] = await Promise.all([
    prisma.thongBaoNguoiNhan.findMany({
      where: {
        maTaiKhoan,
        ...(onlyUnread ? { daDoc: false } : {}),
        thongBao: {
          ...roleHouseFilter,
          ...(query.maNhaTro ? { maNhaTro: query.maNhaTro } : {}),
        },
      },
      include: {
        thongBao: {
          include: {
            nhaTro: { select: { tenNhaTro: true } },
          },
        },
      },
      orderBy: [{ thongBao: { thoiDiemGui: 'desc' } }, { maThongBao: 'desc' }],
      take: limit,
    }),
    prisma.thongBaoNguoiNhan.count({
      where: {
        maTaiKhoan,
        daDoc: false,
        thongBao: roleHouseFilter,
      },
    }),
  ]);

  return {
    danhSach: rows.map(
      (row): ThongBaoItemDto => ({
        maThongBao: row.maThongBao,
        maNhaTro: row.thongBao.maNhaTro,
        tenNhaTro: row.thongBao.nhaTro.tenNhaTro,
        loaiThongBao: row.thongBao.loaiThongBao as LoaiThongBao,
        tieuDe: row.thongBao.tieuDe,
        noiDung: row.thongBao.noiDung,
        maDoiTuong: row.thongBao.maDoiTuong,
        thoiDiemGui: row.thongBao.thoiDiemGui.toISOString(),
        daDoc: row.daDoc,
        thoiDiemDoc: row.thoiDiemDoc ? row.thoiDiemDoc.toISOString() : null,
      }),
    ),
    soChuaDoc,
  };
}

async function resolveTargetAccess(
  loaiThongBao: LoaiThongBao,
  maDoiTuong: number | null,
  maTaiKhoan: number,
): Promise<{
  coQuyenDieuHuong: boolean;
  doiTuongVaiTro: VaiTro | null;
  lyDoMatQuyen: string | null;
}> {
  if (maDoiTuong === null || loaiThongBao === LoaiThongBao.CHUNG) {
    return { coQuyenDieuHuong: false, doiTuongVaiTro: null, lyDoMatQuyen: null };
  }

  const denied = {
    coQuyenDieuHuong: false,
    doiTuongVaiTro: null,
    lyDoMatQuyen: 'Bạn không còn quyền truy cập nội dung liên quan của thông báo này.',
  };

  if (
    loaiThongBao === LoaiThongBao.PHIEU_BAO_PHI ||
    loaiThongBao === LoaiThongBao.THANH_TOAN ||
    loaiThongBao === LoaiThongBao.NHAC_NO
  ) {
    const phieu = await prisma.phieuBaoPhi.findUnique({
      where: { maPhieu: maDoiTuong },
      select: {
        trangThai: true,
        hopDong: {
          select: {
            phong: { select: { nhaTro: { select: { maTaiKhoan: true } } } },
            thanhVien: {
              where: { ngayRoi: null },
              select: { maTaiKhoan: true },
            },
          },
        },
      },
    });
    if (!phieu || phieu.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
      return denied;
    }
    if (phieu.hopDong.phong.nhaTro.maTaiKhoan === maTaiKhoan) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.CHU_TRO,
        lyDoMatQuyen: null,
      };
    }
    const isVisibleToTenant =
      phieu.trangThai !== TrangThaiPhieuBaoPhi.NHAP &&
      phieu.hopDong.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);
    if (isVisibleToTenant) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.KHACH_THUE,
        lyDoMatQuyen: null,
      };
    }
    return denied;
  }

  if (loaiThongBao === LoaiThongBao.SU_CO) {
    const sc = await prisma.suCo.findUnique({
      where: { maSuCo: maDoiTuong },
      select: {
        phong: { select: { nhaTro: { select: { maTaiKhoan: true } } } },
        hopDong: {
          select: {
            thanhVien: {
              where: { ngayRoi: null },
              select: { maTaiKhoan: true },
            },
          },
        },
      },
    });
    if (!sc) return denied;
    if (sc.phong.nhaTro.maTaiKhoan === maTaiKhoan) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.CHU_TRO,
        lyDoMatQuyen: null,
      };
    }
    if (sc.hopDong?.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan)) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.KHACH_THUE,
        lyDoMatQuyen: null,
      };
    }
    return denied;
  }

  if (loaiThongBao === LoaiThongBao.HOP_DONG) {
    const hd = await prisma.hopDong.findUnique({
      where: { maHopDong: maDoiTuong },
      select: {
        phong: { select: { nhaTro: { select: { maTaiKhoan: true } } } },
        thanhVien: {
          where: { ngayRoi: null },
          select: { maTaiKhoan: true },
        },
      },
    });
    if (!hd) return denied;
    if (hd.phong.nhaTro.maTaiKhoan === maTaiKhoan) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.CHU_TRO,
        lyDoMatQuyen: null,
      };
    }
    if (hd.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan)) {
      return {
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.KHACH_THUE,
        lyDoMatQuyen: null,
      };
    }
    return denied;
  }

  return denied;
}

export async function getThongBaoDetail(
  maThongBao: number,
  maTaiKhoan: number,
): Promise<ThongBaoDetailDto> {
  const row = await prisma.thongBaoNguoiNhan.findUnique({
    where: {
      maThongBao_maTaiKhoan: { maThongBao, maTaiKhoan },
    },
    include: {
      thongBao: {
        include: {
          nhaTro: { select: { tenNhaTro: true } },
        },
      },
    },
  });

  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_THONG_BAO', 'Không tìm thấy thông báo.');
  }

  const loai = row.thongBao.loaiThongBao as LoaiThongBao;
  const access = await resolveTargetAccess(loai, row.thongBao.maDoiTuong, maTaiKhoan);

  return {
    maThongBao: row.maThongBao,
    maNhaTro: row.thongBao.maNhaTro,
    tenNhaTro: row.thongBao.nhaTro.tenNhaTro,
    loaiThongBao: loai,
    tieuDe: row.thongBao.tieuDe,
    noiDung: row.thongBao.noiDung,
    maDoiTuong: row.thongBao.maDoiTuong,
    thoiDiemGui: row.thongBao.thoiDiemGui.toISOString(),
    daDoc: row.daDoc,
    thoiDiemDoc: row.thoiDiemDoc ? row.thoiDiemDoc.toISOString() : null,
    ...access,
  };
}

export async function markThongBaoRead(maThongBao: number, maTaiKhoan: number) {
  const existing = await prisma.thongBaoNguoiNhan.findUnique({
    where: {
      maThongBao_maTaiKhoan: { maThongBao, maTaiKhoan },
    },
  });
  if (!existing) {
    throw new AppError(404, 'KHONG_TIM_THAY_THONG_BAO', 'Không tìm thấy thông báo.');
  }

  const now = new Date();
  const updated = existing.daDoc
    ? existing
    : await prisma.thongBaoNguoiNhan.update({
        where: { maThongBao_maTaiKhoan: { maThongBao, maTaiKhoan } },
        data: { daDoc: true, thoiDiemDoc: now },
      });

  return {
    maThongBao: updated.maThongBao,
    daDoc: updated.daDoc,
    thoiDiemDoc: updated.thoiDiemDoc ? updated.thoiDiemDoc.toISOString() : null,
  };
}

export async function markAllThongBaoRead(maTaiKhoan: number, vaiTro: VaiTro) {
  const now = new Date();
  const roleHouseFilter =
    vaiTro === VaiTro.CHU_TRO
      ? { nhaTro: { maTaiKhoan } }
      : { nhaTro: { maTaiKhoan: { not: maTaiKhoan } } };
  const res = await prisma.thongBaoNguoiNhan.updateMany({
    where: {
      maTaiKhoan,
      daDoc: false,
      thongBao: roleHouseFilter,
    },
    data: { daDoc: true, thoiDiemDoc: now },
  });
  return { updatedCount: res.count };
}

export async function sendThongBaoChung(
  maNhaTro: number,
  maTaiKhoan: number,
  input: CreateThongBaoChungInput,
) {
  return prisma.$transaction(async (tx) => {
    await assertNhaTroOwnership(maNhaTro, maTaiKhoan, tx);

    let roomIdsFilter: number[] | undefined;
    if (input.phamVi === 'THEO_PHONG') {
      const requestedRoomIds = Array.from(new Set(input.danhSachMaPhong ?? []));
      const validRooms = await tx.phong.findMany({
        where: { maNhaTro, maPhong: { in: requestedRoomIds } },
        select: { maPhong: true },
      });
      if (validRooms.length !== requestedRoomIds.length) {
        throw new AppError(
          404,
          'KHONG_TIM_THAY_PHONG',
          'Có phòng được chọn không thuộc nhà trọ này.',
        );
      }
      roomIdsFilter = requestedRoomIds;
    }

    const activeContracts = await tx.hopDong.findMany({
      where: {
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        phong: {
          maNhaTro,
          ...(roomIdsFilter ? { maPhong: { in: roomIdsFilter } } : {}),
        },
      },
      select: {
        thanhVien: {
          where: {
            ngayRoi: null,
            maTaiKhoan: { not: null },
          },
          select: { maTaiKhoan: true },
        },
      },
    });

    const recipientIds = Array.from(
      new Set(
        activeContracts.flatMap((hd) =>
          hd.thanhVien
            .map((tv) => tv.maTaiKhoan)
            .filter((id): id is number => id !== null && id !== maTaiKhoan),
        ),
      ),
    );

    if (recipientIds.length === 0) {
      throw new AppError(
        400,
        'KHONG_CO_NGUOI_NHAN',
        'Không có khách thuê đang ở có tài khoản trong phạm vi đã chọn để gửi thông báo.',
      );
    }

    const maThongBao = await createNotificationInTx(tx, {
      maNhaTro,
      loaiThongBao: LoaiThongBao.CHUNG,
      tieuDe: input.tieuDe,
      noiDung: input.noiDung,
      maDoiTuong: null,
      recipientAccountIds: recipientIds,
    });

    if (maThongBao === null) {
      throw new AppError(
        400,
        'KHONG_CO_NGUOI_NHAN',
        'Không có người nhận hợp lệ để gửi thông báo.',
      );
    }

    const created = await tx.thongBao.findUniqueOrThrow({
      where: { maThongBao },
      select: { maThongBao: true, tieuDe: true, noiDung: true, thoiDiemGui: true },
    });

    return {
      maThongBao: created.maThongBao,
      maNhaTro,
      tieuDe: created.tieuDe,
      noiDung: created.noiDung,
      soNguoiNhan: recipientIds.length,
      thoiDiemGui: created.thoiDiemGui.toISOString(),
    };
  });
}

export async function listThongBaoDaGuiByNhaTro(maNhaTro: number, maTaiKhoan: number) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const rows = await prisma.thongBao.findMany({
    where: {
      maNhaTro,
      loaiThongBao: LoaiThongBao.CHUNG,
    },
    include: {
      nguoiNhan: {
        select: { daDoc: true },
      },
    },
    orderBy: [{ thoiDiemGui: 'desc' }, { maThongBao: 'desc' }],
    take: 50,
  });

  return {
    danhSach: rows.map((row) => ({
      maThongBao: row.maThongBao,
      maNhaTro: row.maNhaTro,
      tieuDe: row.tieuDe,
      noiDung: row.noiDung,
      thoiDiemGui: row.thoiDiemGui.toISOString(),
      soNguoiNhan: row.nguoiNhan.length,
      soDaDoc: row.nguoiNhan.filter((n) => n.daDoc).length,
    })),
  };
}
