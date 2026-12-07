import {
  LoaiDoiTuongNhatKy,
  TrangThaiHopDong,
  TrangThaiPhong,
  taoTenPhong,
} from '@lvtn/shared';
import { Prisma, type Phong } from '../../../generated/prisma/client.js';
import { dateToIsoDateOnly } from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import { normalizeMeterImages, safeUnlinkUploadFiles } from '../../lib/upload.js';
import { compareNatural } from '../../lib/validation.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import type { UpdatePhongInput } from './phong.validation.js';

export interface PhongDto {
  maPhong: number;
  maNhaTro: number;
  tenPhong: string;
  khuDay: string;
  dienTich: number | null;
  soNguoiToiDa: number;
  giaThueNiemYet: number;
  trangThai: TrangThaiPhong;
  ghiChu: string | null;
  ghiChuGiuCho: string | null;
}

function serializePhong(p: Phong): PhongDto {
  return {
    maPhong: p.maPhong,
    maNhaTro: p.maNhaTro,
    tenPhong: p.tenPhong,
    khuDay: p.khuDay,
    dienTich: p.dienTich !== null ? Number(p.dienTich.toString()) : null,
    soNguoiToiDa: p.soNguoiToiDa,
    giaThueNiemYet: toVnd(p.giaThueNiemYet),
    trangThai: p.trangThai as TrangThaiPhong,
    ghiChu: p.ghiChu,
    ghiChuGiuCho: p.ghiChuGiuCho,
  };
}

function comparePhongNatural(a: Pick<Phong, 'khuDay' | 'tenPhong'>, b: Pick<Phong, 'khuDay' | 'tenPhong'>): number {
  const cmpKhu = compareNatural(a.khuDay, b.khuDay);
  if (cmpKhu !== 0) return cmpKhu;
  return compareNatural(a.tenPhong, b.tenPhong);
}

async function assertPhongOwnership(
  maPhong: number,
  maTaiKhoan: number,
  db: DbClient = prisma,
): Promise<Phong> {
  const phong = await db.phong.findUnique({
    where: { maPhong },
    include: { nhaTro: { select: { maTaiKhoan: true } } },
  });
  if (!phong) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
  }
  if (phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập phòng này.');
  }
  const { nhaTro: _nhaTro, ...phongData } = phong;
  return phongData;
}

async function lockPhongForLandlordInTx(
  tx: DbClient,
  maPhong: number,
  maTaiKhoan: number,
): Promise<{ maPhong: number; tenPhong: string; trangThai: TrangThaiPhong }> {
  const locked = await tx.$queryRaw<
    Array<{ maPhong: number; tenPhong: string; trangThai: string; chuSoHuu: number }>
  >`SELECT p.maPhong, p.tenPhong, p.trangThai, nt.maTaiKhoan AS chuSoHuu
    FROM PHONG p
    INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
    WHERE p.maPhong = ${maPhong}
    FOR UPDATE OF p`;

  const row = locked[0];
  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
  }
  if (row.chuSoHuu !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập phòng này.');
  }
  return {
    maPhong: row.maPhong,
    tenPhong: row.tenPhong,
    trangThai: row.trangThai as TrangThaiPhong,
  };
}

export async function listPhong(
  maNhaTro: number,
  maTaiKhoan: number,
  query: { trangThai?: TrangThaiPhong; khuDay?: string; tuKhoa?: string },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const allRooms = await prisma.phong.findMany({
    where: { maNhaTro },
  });

  const khuDaySet = new Set<string>();
  const thongKeTrangThai = {
    [TrangThaiPhong.TRONG]: 0,
    [TrangThaiPhong.DA_GIU_CHO]: 0,
    [TrangThaiPhong.DANG_THUE]: 0,
    [TrangThaiPhong.TAM_NGUNG]: 0,
    tongSo: allRooms.length,
  };

  for (const room of allRooms) {
    if (room.khuDay) {
      khuDaySet.add(room.khuDay);
    }
    const status = room.trangThai as TrangThaiPhong;
    thongKeTrangThai[status] += 1;
  }

  const keywordLower = query.tuKhoa?.toLowerCase();
  const filtered = allRooms
    .filter((room) => {
      if (query.trangThai && room.trangThai !== query.trangThai) {
        return false;
      }
      if (query.khuDay && room.khuDay !== query.khuDay) {
        return false;
      }
      if (keywordLower && !room.tenPhong.toLowerCase().includes(keywordLower)) {
        return false;
      }
      return true;
    })
    .sort(comparePhongNatural)
    .map(serializePhong);

  return {
    danhSach: filtered,
    khuDayList: Array.from(khuDaySet).sort(compareNatural),
    thongKeTrangThai,
  };
}

export async function createPhong(
  maNhaTro: number,
  maTaiKhoan: number,
  input: {
    tenPhong: string;
    khuDay: string;
    dienTich?: number | null;
    soNguoiToiDa: number;
    giaThueNiemYet: number;
    ghiChu?: string | null;
    soLuong: number;
  },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const names = taoTenPhong(input.tenPhong, input.soLuong);

  const tooLong = names.find((name) => name.length > 50);
  if (tooLong) {
    throw new AppError(
      400,
      'TEN_PHONG_QUA_DAI',
      `Tên phòng sinh ra "${tooLong}" vượt quá 50 ký tự, vui lòng rút ngắn tên gốc.`,
    );
  }

  try {
    const createdRooms = await prisma.$transaction(async (tx) => {
      // Khóa dòng nhà trọ để kiểm tra và lưu hàng loạt không bị xen ngang bởi request đồng thời
      await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;

      const existing = await tx.phong.findMany({
        where: { maNhaTro, tenPhong: { in: names } },
        select: { tenPhong: true },
      });
      if (existing.length > 0) {
        const tenPhongTrung = existing.map((item) => item.tenPhong).sort(compareNatural);
        throw new AppError(
          409,
          'TEN_PHONG_DA_TON_TAI',
          `Tên phòng đã tồn tại trong nhà trọ: ${tenPhongTrung.join(', ')}. Chưa lưu phòng nào.`,
          { tenPhongTrung },
        );
      }

      await tx.phong.createMany({
        data: names.map((tenPhong) => ({
          maNhaTro,
          tenPhong,
          khuDay: input.khuDay,
          dienTich: input.dienTich ?? null,
          soNguoiToiDa: input.soNguoiToiDa,
          giaThueNiemYet: input.giaThueNiemYet,
          trangThai: TrangThaiPhong.TRONG,
          ghiChu: input.ghiChu ?? null,
          ghiChuGiuCho: null,
        })),
      });

      return tx.phong.findMany({
        where: { maNhaTro, tenPhong: { in: names } },
      });
    });

    const danhSachPhong = createdRooms.sort(comparePhongNatural).map(serializePhong);
    return {
      soLuongDaTao: danhSachPhong.length,
      danhSachPhong,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TEN_PHONG_DA_TON_TAI',
        'Tên phòng đã tồn tại trong nhà trọ. Chưa lưu phòng nào.',
      );
    }
    throw error;
  }
}

export async function getPhongDetail(maPhong: number, maTaiKhoan: number) {
  const phong = await assertPhongOwnership(maPhong, maTaiKhoan);

  const [activeContract, hopDongCount, chiSoCount, suCoCount] = await Promise.all([
    prisma.hopDong.findFirst({
      where: { maPhong, trangThai: 'DANG_HIEU_LUC' },
      include: {
        thanhVien: {
          where: { ngayRoi: null },
          select: { hoTen: true, laNguoiDungTen: true },
        },
      },
    }),
    prisma.hopDong.count({ where: { maPhong } }),
    prisma.chiSoDienNuoc.count({ where: { maPhong } }),
    prisma.suCo.count({ where: { maPhong } }),
  ]);

  const hopDongHienTai = activeContract
    ? {
      maHopDong: activeContract.maHopDong,
      ngayBatDau: dateToIsoDateOnly(activeContract.ngayBatDau),
      ngayKetThuc: dateToIsoDateOnly(activeContract.ngayKetThuc),
      ngayChamDut: activeContract.ngayChamDut
        ? dateToIsoDateOnly(activeContract.ngayChamDut)
        : null,
      giaThue: toVnd(activeContract.giaThue),
      tienCoc: toVnd(activeContract.tienCoc),
      trangThai: activeContract.trangThai as TrangThaiHopDong,
      nguoiDungTen:
        activeContract.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null,
      soThanhVien: activeContract.thanhVien.length,
    }
    : null;

  return {
    ...serializePhong(phong),
    hopDongHienTai,
    coTheXoa:
      (phong.trangThai === TrangThaiPhong.TRONG ||
        phong.trangThai === TrangThaiPhong.TAM_NGUNG) &&
      activeContract === null,
    coDuLieuLichSu: hopDongCount > 0 || chiSoCount > 0 || suCoCount > 0,
    thongKeDuLieuLichSu: {
      hopDong: hopDongCount,
      chiSo: chiSoCount,
      suCo: suCoCount,
    },
  };
}

export async function updatePhong(
  maPhong: number,
  maTaiKhoan: number,
  input: UpdatePhongInput,
): Promise<PhongDto> {
  const current = await assertPhongOwnership(maPhong, maTaiKhoan);

  if (input.tenPhong !== undefined && input.tenPhong !== current.tenPhong) {
    const duplicate = await prisma.phong.findFirst({
      where: {
        maNhaTro: current.maNhaTro,
        tenPhong: input.tenPhong,
        maPhong: { not: maPhong },
      },
      select: { maPhong: true },
    });
    if (duplicate) {
      throw new AppError(
        409,
        'TEN_PHONG_DA_TON_TAI',
        `Tên phòng "${input.tenPhong}" đã tồn tại trong nhà trọ.`,
        { tenPhongTrung: [input.tenPhong] },
      );
    }
  }

  try {
    const updated = await prisma.phong.update({
      where: { maPhong },
      data: {
        ...(input.tenPhong !== undefined ? { tenPhong: input.tenPhong } : {}),
        ...(input.khuDay !== undefined ? { khuDay: input.khuDay } : {}),
        ...(input.dienTich !== undefined ? { dienTich: input.dienTich } : {}),
        ...(input.soNguoiToiDa !== undefined ? { soNguoiToiDa: input.soNguoiToiDa } : {}),
        ...(input.giaThueNiemYet !== undefined ? { giaThueNiemYet: input.giaThueNiemYet } : {}),
        ...(input.ghiChu !== undefined ? { ghiChu: input.ghiChu } : {}),
      },
    });
    return serializePhong(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TEN_PHONG_DA_TON_TAI',
        'Tên phòng đã tồn tại trong nhà trọ.',
      );
    }
    throw error;
  }
}

async function transitionPhongStatus(
  maPhong: number,
  maTaiKhoan: number,
  expectedStatus: TrangThaiPhong,
  nextData: { trangThai: TrangThaiPhong; ghiChuGiuCho?: string | null },
  mismatchError: (actual: TrangThaiPhong) => AppError,
): Promise<PhongDto> {
  return prisma.$transaction(async (tx) => {
    const current = await lockPhongForLandlordInTx(tx, maPhong, maTaiKhoan);
    if (current.trangThai !== expectedStatus) {
      throw mismatchError(current.trangThai);
    }

    const updated = await tx.phong.update({
      where: { maPhong },
      data: nextData,
    });
    return serializePhong(updated);
  });
}

export async function giuChoPhong(
  maPhong: number,
  maTaiKhoan: number,
  input: { ghiChuGiuCho?: string | null },
): Promise<PhongDto> {
  return transitionPhongStatus(
    maPhong,
    maTaiKhoan,
    TrangThaiPhong.TRONG,
    {
      trangThai: TrangThaiPhong.DA_GIU_CHO,
      ghiChuGiuCho: input.ghiChuGiuCho ?? null,
    },
    (actual) => {
      if (actual === TrangThaiPhong.DANG_THUE) {
        return new AppError(
          409,
          'PHONG_DANG_THUE',
          'Phòng đang có hợp đồng còn hiệu lực, không thể đánh dấu giữ chỗ.',
        );
      }
      if (actual === TrangThaiPhong.DA_GIU_CHO) {
        return new AppError(409, 'PHONG_DA_GIU_CHO', 'Phòng này đã được đánh dấu giữ chỗ rồi.');
      }
      return new AppError(
        409,
        'PHONG_DANG_TAM_NGUNG',
        'Phòng đang tạm ngừng sử dụng, vui lòng mở lại trước khi giữ chỗ.',
      );
    },
  );
}

export async function boGiuChoPhong(maPhong: number, maTaiKhoan: number): Promise<PhongDto> {
  return transitionPhongStatus(
    maPhong,
    maTaiKhoan,
    TrangThaiPhong.DA_GIU_CHO,
    {
      trangThai: TrangThaiPhong.TRONG,
      ghiChuGiuCho: null,
    },
    () =>
      new AppError(
        409,
        'TRANG_THAI_PHONG_KHONG_HOP_LE',
        'Chỉ có thể bỏ giữ chỗ đối với phòng đang ở trạng thái Đã giữ chỗ.',
      ),
  );
}

export async function tamNgungPhong(maPhong: number, maTaiKhoan: number): Promise<PhongDto> {
  return transitionPhongStatus(
    maPhong,
    maTaiKhoan,
    TrangThaiPhong.TRONG,
    {
      trangThai: TrangThaiPhong.TAM_NGUNG,
    },
    (actual) => {
      if (actual === TrangThaiPhong.DANG_THUE) {
        return new AppError(
          409,
          'PHONG_DANG_THUE',
          'Phòng đang có hợp đồng còn hiệu lực, không thể tạm ngừng sử dụng.',
        );
      }
      if (actual === TrangThaiPhong.DA_GIU_CHO) {
        return new AppError(
          409,
          'PHONG_DA_GIU_CHO',
          'Phòng đang được giữ chỗ, vui lòng bỏ giữ chỗ trước khi tạm ngừng sử dụng.',
        );
      }
      return new AppError(
        409,
        'PHONG_DANG_TAM_NGUNG',
        'Phòng đã ở trạng thái tạm ngừng sử dụng.',
      );
    },
  );
}

export async function moLaiPhong(maPhong: number, maTaiKhoan: number): Promise<PhongDto> {
  return transitionPhongStatus(
    maPhong,
    maTaiKhoan,
    TrangThaiPhong.TAM_NGUNG,
    {
      trangThai: TrangThaiPhong.TRONG,
    },
    () =>
      new AppError(
        409,
        'TRANG_THAI_PHONG_KHONG_HOP_LE',
        'Chỉ có thể mở lại phòng đang ở trạng thái Tạm ngừng sử dụng.',
      ),
  );
}

export async function updateGhiChuGiuCho(
  maPhong: number,
  maTaiKhoan: number,
  input: { ghiChuGiuCho?: string | null },
): Promise<PhongDto> {
  return transitionPhongStatus(
    maPhong,
    maTaiKhoan,
    TrangThaiPhong.DA_GIU_CHO,
    {
      trangThai: TrangThaiPhong.DA_GIU_CHO,
      ghiChuGiuCho: input.ghiChuGiuCho ?? null,
    },
    () =>
      new AppError(
        409,
        'PHONG_KHONG_GIU_CHO',
        'Chỉ có thể sửa ghi chú giữ chỗ khi phòng đang ở trạng thái Đã giữ chỗ.',
      ),
  );
}

/**
 * Xóa toàn bộ dữ liệu phụ thuộc của danh sách phòng trong transaction theo thứ tự ngược khóa ngoại.
 * Giữ lại GIAODICHNGANHANG nhưng gỡ liên kết `maThanhToan = null` để không mất lịch sử đối soát ngân hàng.
 */
export async function cascadeDeletePhongsInTx(
  tx: DbClient,
  phongIds: number[],
): Promise<string[]> {
  if (phongIds.length === 0) return [];

  const hopDongs = await tx.hopDong.findMany({
    where: { maPhong: { in: phongIds } },
    select: { maHopDong: true },
  });
  const hopDongIds = hopDongs.map((h) => h.maHopDong);

  const [chiSos, suCos, hinhAnhHopDongs, phieus] = await Promise.all([
    tx.chiSoDienNuoc.findMany({
      where: {
        OR: [
          { maPhong: { in: phongIds } },
          ...(hopDongIds.length > 0 ? [{ maHopDong: { in: hopDongIds } }] : []),
        ],
      },
      select: { maChiSo: true, hinhAnhDien: true, hinhAnhNuoc: true },
    }),
    tx.suCo.findMany({
      where: {
        OR: [
          { maPhong: { in: phongIds } },
          ...(hopDongIds.length > 0 ? [{ maHopDong: { in: hopDongIds } }] : []),
        ],
      },
      select: { maSuCo: true },
    }),
    hopDongIds.length > 0
      ? tx.hinhAnhHopDong.findMany({
          where: { maHopDong: { in: hopDongIds } },
          select: { duongDan: true },
        })
      : Promise.resolve([]),
    hopDongIds.length > 0
      ? tx.phieuBaoPhi.findMany({
          where: { maHopDong: { in: hopDongIds } },
          select: { maPhieu: true },
        })
      : Promise.resolve([]),
  ]);

  const chiSoIds = chiSos.map((cs) => cs.maChiSo);
  const suCoIds = suCos.map((sc) => sc.maSuCo);
  const phieuIds = phieus.map((p) => p.maPhieu);

  const [hinhAnhSuCos, thanhToans] = await Promise.all([
    suCoIds.length > 0
      ? tx.hinhAnhSuCo.findMany({
          where: { maSuCo: { in: suCoIds } },
          select: { duongDan: true },
        })
      : Promise.resolve([]),
    phieuIds.length > 0
      ? tx.thanhToan.findMany({
          where: { maPhieu: { in: phieuIds } },
          select: { maThanhToan: true, hinhAnhChungTu: true },
        })
      : Promise.resolve([]),
  ]);

  const thanhToanIds = thanhToans.map((tt) => tt.maThanhToan);
  const uploadPaths: string[] = [];
  for (const tt of thanhToans) {
    if (tt.hinhAnhChungTu) uploadPaths.push(tt.hinhAnhChungTu);
  }
  for (const img of hinhAnhSuCos) uploadPaths.push(img.duongDan);
  for (const img of hinhAnhHopDongs) uploadPaths.push(img.duongDan);
  for (const cs of chiSos) {
    uploadPaths.push(...normalizeMeterImages(cs.hinhAnhDien));
    uploadPaths.push(...normalizeMeterImages(cs.hinhAnhNuoc));
  }

  if (thanhToanIds.length > 0) {
    await tx.giaoDichNganHang.updateMany({
      where: { maThanhToan: { in: thanhToanIds } },
      data: { maThanhToan: null },
    });
  }

  const lineOrConditions: Prisma.ChiTietPhieuWhereInput[] = [];
  if (phieuIds.length > 0) lineOrConditions.push({ maPhieu: { in: phieuIds } });
  if (suCoIds.length > 0) lineOrConditions.push({ maSuCo: { in: suCoIds } });
  if (chiSoIds.length > 0) lineOrConditions.push({ maChiSo: { in: chiSoIds } });
  if (lineOrConditions.length > 0) {
    await tx.chiTietPhieu.deleteMany({ where: { OR: lineOrConditions } });
  }

  if (thanhToanIds.length > 0) {
    await tx.thanhToan.deleteMany({ where: { maThanhToan: { in: thanhToanIds } } });
  }
  if (phieuIds.length > 0) {
    await tx.phieuBaoPhi.deleteMany({ where: { maPhieu: { in: phieuIds } } });
  }
  if (suCoIds.length > 0) {
    await tx.hinhAnhSuCo.deleteMany({ where: { maSuCo: { in: suCoIds } } });
    await tx.suCo.deleteMany({ where: { maSuCo: { in: suCoIds } } });
  }
  if (chiSoIds.length > 0) {
    await tx.chiSoDienNuoc.deleteMany({ where: { maChiSo: { in: chiSoIds } } });
  }
  if (hopDongIds.length > 0) {
    await tx.hinhAnhHopDong.deleteMany({ where: { maHopDong: { in: hopDongIds } } });
    await tx.dichVuHopDong.deleteMany({ where: { maHopDong: { in: hopDongIds } } });
    await tx.thanhVienHopDong.deleteMany({ where: { maHopDong: { in: hopDongIds } } });
    await tx.hopDong.deleteMany({ where: { maHopDong: { in: hopDongIds } } });
  }

  const auditOrConditions: Prisma.NhatKyThayDoiWhereInput[] = [];
  if (hopDongIds.length > 0) {
    auditOrConditions.push({
      loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
      maDoiTuong: { in: hopDongIds },
    });
  }
  if (phieuIds.length > 0) {
    auditOrConditions.push({
      loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
      maDoiTuong: { in: phieuIds },
    });
  }
  if (chiSoIds.length > 0) {
    auditOrConditions.push({
      loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
      maDoiTuong: { in: chiSoIds },
    });
  }
  if (auditOrConditions.length > 0) {
    await tx.nhatKyThayDoi.deleteMany({ where: { OR: auditOrConditions } });
  }

  await tx.phong.deleteMany({ where: { maPhong: { in: phongIds } } });
  return uploadPaths;
}

export async function deletePhong(
  maPhong: number,
  maTaiKhoan: number,
): Promise<{ ok: true; maPhong: number }> {
  return prisma.$transaction(async (tx) => {
    const current = await lockPhongForLandlordInTx(tx, maPhong, maTaiKhoan);

    const activeContracts = await tx.hopDong.count({
      where: { maPhong, trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
    });

    if (current.trangThai === TrangThaiPhong.DANG_THUE || activeContracts > 0) {
      throw new AppError(
        409,
        'PHONG_DANG_THUE',
        `Phòng "${current.tenPhong}" đang có hợp đồng thuê hiệu lực, hãy thanh lý hợp đồng trước khi xóa phòng.`,
      );
    }

    if (current.trangThai === TrangThaiPhong.DA_GIU_CHO) {
      throw new AppError(
        409,
        'PHONG_DA_GIU_CHO',
        `Phòng "${current.tenPhong}" đang được giữ chỗ, hãy bỏ giữ chỗ trước khi xóa phòng.`,
      );
    }

    const uploadPaths = await cascadeDeletePhongsInTx(tx, [maPhong]);
    if (uploadPaths.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(uploadPaths));
    }
    return { ok: true as const, maPhong };
  });
}
