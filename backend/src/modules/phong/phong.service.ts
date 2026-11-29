import { TrangThaiPhong } from '@lvtn/shared';
import { Prisma, type Phong } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import type { UpdatePhongInput } from './phong.validation.js';

export interface PhongDto {
  maPhong: number;
  maNhaTro: number;
  tenPhong: string;
  khuDay: string | null;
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

function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

function comparePhongNatural(a: Pick<Phong, 'khuDay' | 'tenPhong'>, b: Pick<Phong, 'khuDay' | 'tenPhong'>): number {
  if (a.khuDay && !b.khuDay) return -1;
  if (!a.khuDay && b.khuDay) return 1;
  if (a.khuDay && b.khuDay) {
    const cmpKhu = compareNatural(a.khuDay, b.khuDay);
    if (cmpKhu !== 0) return cmpKhu;
  }
  return compareNatural(a.tenPhong, b.tenPhong);
}

export async function assertPhongOwnership(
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
      if (query.khuDay && (room.khuDay ?? '') !== query.khuDay) {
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
    khuDay?: string | null;
    dienTich?: number | null;
    soNguoiToiDa: number;
    giaThueNiemYet: number;
    ghiChu?: string | null;
    soLuong: number;
  },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const names =
    input.soLuong === 1
      ? [input.tenPhong]
      : Array.from({ length: input.soLuong }, (_, idx) => `${input.tenPhong} ${idx + 1}`);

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
          khuDay: input.khuDay ?? null,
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

  const activeContract = await prisma.hopDong.findFirst({
    where: { maPhong, trangThai: 'DANG_HIEU_LUC' },
    include: {
      thanhVien: {
        where: { ngayRoi: null },
        select: { hoTen: true, laNguoiDungTen: true },
      },
    },
  });

  const hopDongHienTai = activeContract
    ? {
        maHopDong: activeContract.maHopDong,
        ngayBatDau: activeContract.ngayBatDau,
        ngayKetThuc: activeContract.ngayKetThuc,
        ngayChamDut: activeContract.ngayChamDut,
        giaThue: toVnd(activeContract.giaThue),
        tienCoc: toVnd(activeContract.tienCoc),
        trangThai: activeContract.trangThai,
        nguoiDungTen:
          activeContract.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null,
        soThanhVien: activeContract.thanhVien.length,
      }
    : null;

  return {
    ...serializePhong(phong),
    hopDongHienTai,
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
    const current = await assertPhongOwnership(maPhong, maTaiKhoan, tx);
    const actual = current.trangThai as TrangThaiPhong;

    if (actual !== expectedStatus) {
      throw mismatchError(actual);
    }

    const res = await tx.phong.updateMany({
      where: { maPhong, trangThai: expectedStatus },
      data: nextData,
    });
    if (res.count !== 1) {
      throw new AppError(
        409,
        'TRANG_THAI_PHONG_DA_THAY_DOI',
        'Trạng thái phòng vừa thay đổi, vui lòng tải lại và thử lại.',
      );
    }

    const updated = await tx.phong.findUniqueOrThrow({ where: { maPhong } });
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
