import {
  KHU_DAY_TANG_SEPARATOR,
  LoaiDoiTuongNhatKy,
  LoaiThongBao,
  TrangThaiHopDong,
  TrangThaiPhong,
  compareKhuDayNatural,
  formatTenPhongDisplay,
  matchesKhuDayFilter,
  parseKhuDay,
  taoTenPhong,
} from '@lvtn/shared';
import { Prisma, type Phong } from '../../../generated/prisma/client.js';
import { dateToIsoDateOnly } from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain, toVnd } from '../../lib/money.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import { normalizeMeterImages, safeUnlinkUploadFiles } from '../../lib/upload.js';
import { compareNatural } from '../../lib/validation.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type { AdjustRentBatchInput, RenameDayInput, UpdatePhongInput } from './phong.validation.js';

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
  coDuLieuLichSu?: boolean;
  nguoiDungTen?: string | null;
  soThanhVienDangO?: number;
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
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
  const cmpKhu = compareKhuDayNatural(a.khuDay, b.khuDay);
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
    include: {
      hopDong: {
        where: { trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
        take: 1,
        select: {
          thanhVien: {
            where: { ngayRoi: null },
            select: { hoTen: true, laNguoiDungTen: true },
            orderBy: [{ laNguoiDungTen: 'desc' }, { maThanhVien: 'asc' }],
          },
        },
      },
    },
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

  const keywordNorm = query.tuKhoa ? normalizeSearchText(query.tuKhoa) : '';
  const filteredRooms = allRooms
    .filter((room) => {
      if (query.trangThai && room.trangThai !== query.trangThai) {
        return false;
      }
      if (query.khuDay && !matchesKhuDayFilter(room.khuDay, query.khuDay)) {
        return false;
      }
      if (keywordNorm) {
        const activeMembers = room.hopDong[0]?.thanhVien ?? [];
        const matchesRoomName =
          normalizeSearchText(room.tenPhong).includes(keywordNorm) ||
          normalizeSearchText(formatTenPhongDisplay(room.tenPhong)).includes(keywordNorm);
        const matchesTenant = activeMembers.some((tv) =>
          normalizeSearchText(tv.hoTen).includes(keywordNorm),
        );
        if (!matchesRoomName && !matchesTenant) {
          return false;
        }
      }
      return true;
    })
    .sort(comparePhongNatural);

  const filteredIds = filteredRooms.map((room) => room.maPhong);
  const historyRoomIds = new Set<number>();
  if (filteredIds.length > 0) {
    const [hdRooms, csRooms, scRooms] = await Promise.all([
      prisma.hopDong.findMany({
        where: { maPhong: { in: filteredIds } },
        distinct: ['maPhong'],
        select: { maPhong: true },
      }),
      prisma.chiSoDienNuoc.findMany({
        where: { maPhong: { in: filteredIds } },
        distinct: ['maPhong'],
        select: { maPhong: true },
      }),
      prisma.suCo.findMany({
        where: { maPhong: { in: filteredIds } },
        distinct: ['maPhong'],
        select: { maPhong: true },
      }),
    ]);
    for (const r of hdRooms) historyRoomIds.add(r.maPhong);
    for (const r of csRooms) historyRoomIds.add(r.maPhong);
    for (const r of scRooms) {
      if (r.maPhong !== null) historyRoomIds.add(r.maPhong);
    }
  }

  const filtered = filteredRooms.map((room) => {
    const { hopDong, ...plainRoom } = room;
    const activeMembers = hopDong[0]?.thanhVien ?? [];
    const nguoiDungTen =
      activeMembers.find((tv) => tv.laNguoiDungTen)?.hoTen ?? activeMembers[0]?.hoTen ?? null;
    return {
      ...serializePhong(plainRoom),
      coDuLieuLichSu: historyRoomIds.has(room.maPhong),
      nguoiDungTen,
      soThanhVienDangO: activeMembers.length,
    };
  });

  return {
    danhSach: filtered,
    khuDayList: Array.from(khuDaySet).sort(compareKhuDayNatural),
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
          select: {
            hoTen: true,
            laNguoiDungTen: true,
            taiKhoan: { select: { soDienThoai: true } },
          },
          orderBy: [{ laNguoiDungTen: 'desc' }, { maThanhVien: 'asc' }],
        },
      },
    }),
    prisma.hopDong.count({ where: { maPhong } }),
    prisma.chiSoDienNuoc.count({ where: { maPhong } }),
    prisma.suCo.count({ where: { maPhong } }),
  ]);

  const activeSigner = activeContract
    ? activeContract.thanhVien.find((tv) => tv.laNguoiDungTen) ?? activeContract.thanhVien[0] ?? null
    : null;
  const activeSignerPhone = activeContract
    ? activeSigner?.taiKhoan?.soDienThoai ??
      activeContract.thanhVien.find((tv) => tv.taiKhoan?.soDienThoai)?.taiKhoan?.soDienThoai ??
      null
    : null;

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
      nguoiDungTen: activeSigner?.hoTen ?? null,
      soDienThoaiNguoiDungTen: activeSignerPhone,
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
    await tx.yeuCauThanhVien.deleteMany({ where: { maHopDong: { in: hopDongIds } } });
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

export async function deletePhongsBatch(
  maNhaTro: number,
  maTaiKhoan: number,
  maPhongList: number[],
): Promise<{ ok: true; deletedCount: number; deletedIds: number[] }> {
  const uniqueIds = Array.from(new Set(maPhongList)).sort((a, b) => a - b);

  return prisma.$transaction(async (tx) => {
    const houses = await tx.$queryRaw<Array<{ maNhaTro: number; maTaiKhoan: number }>>`
      SELECT maNhaTro, maTaiKhoan FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE
    `;
    const house = houses[0];
    if (!house) {
      throw new AppError(404, 'KHONG_TIM_THAY_NHA_TRO', 'Không tìm thấy nhà trọ.');
    }
    if (house.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập nhà trọ này.');
    }

    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; trangThai: string }>
    >`SELECT maPhong, tenPhong, trangThai
      FROM PHONG
      WHERE maNhaTro = ${maNhaTro} AND maPhong IN (${Prisma.join(uniqueIds)})
      ORDER BY maPhong ASC
      FOR UPDATE`;

    if (lockedRooms.length !== uniqueIds.length) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_PHONG',
        'Một hoặc nhiều phòng không tồn tại trong nhà trọ này.',
      );
    }

    const activeContracts = await tx.hopDong.findMany({
      where: { maPhong: { in: uniqueIds }, trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
      select: { maPhong: true },
    });
    const activeIds = new Set(activeContracts.map((c) => c.maPhong));

    const rentedNames = lockedRooms
      .filter((r) => r.trangThai === TrangThaiPhong.DANG_THUE || activeIds.has(r.maPhong))
      .map((r) => r.tenPhong);
    if (rentedNames.length > 0) {
      throw new AppError(
        409,
        'PHONG_DANG_THUE',
        `Không thể xóa vì các phòng sau đang có hợp đồng hiệu lực: ${rentedNames.join(', ')}.`,
        { tenPhongDangThue: rentedNames },
      );
    }

    const heldNames = lockedRooms
      .filter((r) => r.trangThai === TrangThaiPhong.DA_GIU_CHO)
      .map((r) => r.tenPhong);
    if (heldNames.length > 0) {
      throw new AppError(
        409,
        'PHONG_DA_GIU_CHO',
        `Không thể xóa vì các phòng sau đang được giữ chỗ: ${heldNames.join(', ')}.`,
        { tenPhongGiuCho: heldNames },
      );
    }

    const uploadPaths = await cascadeDeletePhongsInTx(tx, uniqueIds);
    if (uploadPaths.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(uploadPaths));
    }

    return {
      ok: true as const,
      deletedCount: uniqueIds.length,
      deletedIds: uniqueIds,
    };
  });
}

export async function renameDay(
  maNhaTro: number,
  maTaiKhoan: number,
  input: RenameDayInput,
): Promise<{
  ok: true;
  tenDayCu: string;
  tenDayMoi: string;
  soPhongCapNhat: number;
  soPhongDoiTen: number;
}> {
  const { tenDayCu, tenDayMoi, tienToPhongMoi } = input;

  return prisma.$transaction(async (tx) => {
    const houses = await tx.$queryRaw<Array<{ maNhaTro: number; maTaiKhoan: number }>>`
      SELECT maNhaTro, maTaiKhoan FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE
    `;
    const house = houses[0];
    if (!house) {
      throw new AppError(404, 'KHONG_TIM_THAY_NHA_TRO', 'Không tìm thấy nhà trọ.');
    }
    if (house.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập nhà trọ này.');
    }

    const allRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; khuDay: string }>
    >`SELECT maPhong, tenPhong, khuDay
      FROM PHONG
      WHERE maNhaTro = ${maNhaTro}
      ORDER BY maPhong ASC
      FOR UPDATE`;

    const targetRooms = allRooms.filter((r) => parseKhuDay(r.khuDay).day === tenDayCu);
    if (targetRooms.length === 0) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_DAY',
        `Không tìm thấy dãy "${tenDayCu}" trong nhà trọ này.`,
      );
    }

    const targetIdSet = new Set(targetRooms.map((r) => r.maPhong));
    const outsideNames = new Set(
      allRooms
        .filter((r) => !targetIdSet.has(r.maPhong))
        .map((r) => r.tenPhong.trim().toLowerCase()),
    );

    const plans = targetRooms.map((room) => {
      const parsed = parseKhuDay(room.khuDay);
      const nextKhuDay = parsed.tang
        ? `${tenDayMoi}${KHU_DAY_TANG_SEPARATOR}${parsed.tang}`
        : tenDayMoi;
      if (nextKhuDay.length > 50) {
        throw new AppError(
          400,
          'KHU_DAY_QUA_DAI',
          `Khu hoặc dãy "${nextKhuDay}" vượt quá 50 ký tự, vui lòng đặt tên dãy ngắn hơn.`,
        );
      }

      let nextTenPhong = room.tenPhong;
      if (tienToPhongMoi) {
        const digits = room.tenPhong.trim().match(/[0-9]+$/)?.[0];
        nextTenPhong = digits ? `${tienToPhongMoi}${digits}` : room.tenPhong;
      }
      if (nextTenPhong.length > 50) {
        throw new AppError(
          400,
          'TEN_PHONG_QUA_DAI',
          `Tên phòng "${nextTenPhong}" vượt quá 50 ký tự, vui lòng dùng tiền tố ngắn hơn.`,
        );
      }

      return {
        maPhong: room.maPhong,
        currentKhuDay: room.khuDay,
        currentTenPhong: room.tenPhong,
        nextKhuDay,
        nextTenPhong,
      };
    });

    const seenBatch = new Set<string>();
    const duplicates: string[] = [];
    for (const plan of plans) {
      const key = plan.nextTenPhong.trim().toLowerCase();
      if (outsideNames.has(key) || seenBatch.has(key)) {
        if (!duplicates.includes(plan.nextTenPhong)) {
          duplicates.push(plan.nextTenPhong);
        }
      }
      seenBatch.add(key);
    }
    if (duplicates.length > 0) {
      throw new AppError(
        409,
        'TEN_PHONG_DA_TON_TAI',
        `Không thể đổi vì tên phòng sau bị trùng trong nhà trọ: ${duplicates.join(', ')}.`,
        { tenPhongTrung: duplicates },
      );
    }

    const nameChanged = plans.filter((p) => p.nextTenPhong !== p.currentTenPhong);
    const targetOldNames = new Set(plans.map((p) => p.currentTenPhong.trim().toLowerCase()));
    const needsTwoPass = nameChanged.some((p) => {
      const nextKey = p.nextTenPhong.trim().toLowerCase();
      return targetOldNames.has(nextKey) && nextKey !== p.currentTenPhong.trim().toLowerCase();
    });

    if (needsTwoPass) {
      const stamp = Date.now().toString(36);
      for (const plan of nameChanged) {
        await tx.phong.update({
          where: { maPhong: plan.maPhong },
          data: { tenPhong: `__tmp_${plan.maPhong}_${stamp}` },
        });
      }
    }

    const changedPlans = plans.filter(
      (p) => p.nextKhuDay !== p.currentKhuDay || p.nextTenPhong !== p.currentTenPhong,
    );
    for (const plan of changedPlans) {
      await tx.phong.update({
        where: { maPhong: plan.maPhong },
        data: {
          khuDay: plan.nextKhuDay,
          tenPhong: plan.nextTenPhong,
        },
      });
    }

    return {
      ok: true as const,
      tenDayCu,
      tenDayMoi,
      soPhongCapNhat: changedPlans.length,
      soPhongDoiTen: nameChanged.length,
    };
  });
}

const MAX_RENT_AMOUNT = 999_999_999_999;

export async function adjustRentBatch(
  maNhaTro: number,
  maTaiKhoan: number,
  input: AdjustRentBatchInput,
) {
  const uniqueIds = Array.from(new Set(input.maPhongList)).sort((a, b) => a - b);

  return prisma.$transaction(async (tx) => {
    const houses = await tx.$queryRaw<
      Array<{ maNhaTro: number; maTaiKhoan: number; tenNhaTro: string }>
    >`SELECT maNhaTro, maTaiKhoan, tenNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;
    const house = houses[0];
    if (!house) {
      throw new AppError(404, 'KHONG_TIM_THAY_NHA_TRO', 'Không tìm thấy nhà trọ.');
    }
    if (house.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập nhà trọ này.');
    }

    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; giaThueNiemYet: Prisma.Decimal }>
    >`SELECT maPhong, tenPhong, giaThueNiemYet
      FROM PHONG
      WHERE maNhaTro = ${maNhaTro} AND maPhong IN (${Prisma.join(uniqueIds)})
      ORDER BY maPhong ASC
      FOR UPDATE`;

    if (lockedRooms.length !== uniqueIds.length) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_PHONG',
        'Một hoặc nhiều phòng không tồn tại trong nhà trọ này.',
      );
    }

    const computeNextRent = (currentAmount: number, roomName: string, kind: 'phòng' | 'hợp đồng') => {
      const next = input.kieuDieuChinh === 'DAT_GIA_MOI' ? input.giaTri : currentAmount + input.giaTri;
      if (next < 0 || next > MAX_RENT_AMOUNT) {
        throw new AppError(
          400,
          'GIA_THUE_KHONG_HOP_LE',
          `${formatTenPhongDisplay(roomName, true)}: Giá thuê ${kind} sau điều chỉnh phải nằm trong khoảng 0 đến 999.999.999.999 đồng.`,
        );
      }
      return next;
    };

    const roomPlans = lockedRooms.map((room) => ({
      maPhong: room.maPhong,
      tenPhong: room.tenPhong,
      nextListedPrice: computeNextRent(toVnd(room.giaThueNiemYet), room.tenPhong, 'phòng'),
    }));
    const roomById = new Map(lockedRooms.map((r) => [r.maPhong, r]));

    // Khóa hợp đồng đang hiệu lực thuộc các phòng đã chọn trước khi đọc để snapshot REPEATABLE READ thấy trạng thái mới nhất.
    if (input.apDungHopDongDangThue) {
      await tx.$queryRaw`
        SELECT maHopDong
        FROM HOPDONG
        WHERE maPhong IN (${Prisma.join(uniqueIds)})
          AND trangThai = ${TrangThaiHopDong.DANG_HIEU_LUC}
        ORDER BY maHopDong ASC
        FOR UPDATE
      `;
    }

    const activeContracts = await tx.hopDong.findMany({
      where: {
        maPhong: { in: uniqueIds },
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
      orderBy: [{ maHopDong: 'asc' }],
      include: {
        thanhVien: {
          where: { ngayRoi: null },
          select: { maTaiKhoan: true },
        },
        phieuBaoPhi: {
          where: { loaiPhieu: 'THANH_LY' },
          select: { maPhieu: true },
          take: 1,
        },
      },
    });

    let soHopDongCapNhat = 0;
    let boQuaHopDongThanhLy = 0;
    if (input.apDungHopDongDangThue) {
      for (const hd of activeContracts) {
        if (hd.phieuBaoPhi.length > 0) {
          boQuaHopDongThanhLy += 1;
          continue;
        }
        const roomName = roomById.get(hd.maPhong)?.tenPhong ?? '';
        const oldRent = toVnd(hd.giaThue);
        const nextRent = computeNextRent(oldRent, roomName, 'hợp đồng');
        if (nextRent !== oldRent) {
          await tx.hopDong.update({
            where: { maHopDong: hd.maHopDong },
            data: { giaThue: nextRent },
          });
          await tx.nhatKyThayDoi.create({
            data: {
              maTaiKhoan,
              loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
              maDoiTuong: hd.maHopDong,
              duLieuTruoc: { giaThue: oldRent },
              duLieuSau: { giaThue: nextRent },
              lyDo: input.lyDo ?? 'Điều chỉnh giá thuê hàng loạt',
            },
          });
          soHopDongCapNhat += 1;
        }
      }
    }

    for (const plan of roomPlans) {
      await tx.phong.update({
        where: { maPhong: plan.maPhong },
        data: { giaThueNiemYet: plan.nextListedPrice },
      });
    }

    let soNguoiNhanThongBao = 0;
    if (input.guiThongBao) {
      const recipientIds = Array.from(
        new Set(
          activeContracts
            .filter((hd) => hd.phieuBaoPhi.length === 0)
            .flatMap((hd) =>
              hd.thanhVien
                .map((tv) => tv.maTaiKhoan)
                .filter((id): id is number => id !== null),
            ),
        ),
      );
      if (recipientIds.length > 0) {
        const defaultBody =
          input.kieuDieuChinh === 'DAT_GIA_MOI'
            ? `Giá thuê phòng mới tại ${house.tenNhaTro} là ${formatVndPlain(input.giaTri)}${input.apDungHopDongDangThue ? ', áp dụng cho hợp đồng từ kỳ phiếu báo phí tiếp theo.' : '.'}`
            : `Giá thuê phòng tại ${house.tenNhaTro} được điều chỉnh ${input.giaTri >= 0 ? `tăng ${formatVndPlain(input.giaTri)}` : `giảm ${formatVndPlain(Math.abs(input.giaTri))}`}${input.apDungHopDongDangThue ? ', áp dụng cho hợp đồng từ kỳ phiếu báo phí tiếp theo.' : '.'}`;
        await createNotificationInTx(tx, {
          maNhaTro,
          loaiThongBao: LoaiThongBao.CHUNG,
          tieuDe: input.tieuDeThongBao ?? 'Thông báo điều chỉnh giá thuê phòng',
          noiDung: input.noiDungThongBao ?? defaultBody,
          recipientAccountIds: recipientIds,
        });
        soNguoiNhanThongBao = recipientIds.length;
      }
    }

    return {
      ok: true as const,
      soPhongCapNhat: roomPlans.length,
      soHopDongCapNhat,
      boQuaHopDongThanhLy,
      soNguoiNhanThongBao,
    };
  });
}
