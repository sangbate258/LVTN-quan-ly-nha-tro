import {
  TrangThaiHopDong,
  TrangThaiPhong,
  collapseSpaces,
  normalizeCompareText,
  taoDanhSachPhongTheoDayTang,
} from '@lvtn/shared';
import { Prisma, type NhaTro } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import { safeUnlinkUploadFiles } from '../../lib/upload.js';
import { cascadeDeletePhongsInTx } from '../phong/phong.service.js';
import type { KhoiTaoPhongInput } from './nha-tro.validation.js';

interface NhaTroCounts {
  phong: number;
  dichVu: number;
  khoanThuChi: number;
  thongBao: number;
  phongDangThue: number;
  phongGiuCho: number;
  hopDongHieuLuc: number;
}

export interface NhaTroDto {
  maNhaTro: number;
  maTaiKhoan: number;
  tenNhaTro: string;
  diaChi: string;
  ngayLapPhieu: number;
  soNgayHanThanhToan: number;
  soPhong: number;
  soDichVu: number;
  soKhoanThuChi: number;
  soThongBao: number;
  soPhongDangThue: number;
  soPhongGiuCho: number;
  coTheXoa: boolean;
}

function serializeNhaTro(item: NhaTro, counts: NhaTroCounts): NhaTroDto {
  return {
    maNhaTro: item.maNhaTro,
    maTaiKhoan: item.maTaiKhoan,
    tenNhaTro: item.tenNhaTro,
    diaChi: item.diaChi,
    ngayLapPhieu: item.ngayLapPhieu,
    soNgayHanThanhToan: item.soNgayHanThanhToan,
    soPhong: counts.phong,
    soDichVu: counts.dichVu,
    soKhoanThuChi: counts.khoanThuChi,
    soThongBao: counts.thongBao,
    soPhongDangThue: counts.phongDangThue,
    soPhongGiuCho: counts.phongGiuCho,
    coTheXoa:
      counts.phongDangThue === 0 &&
      counts.phongGiuCho === 0 &&
      counts.hopDongHieuLuc === 0,
  };
}

function throwDuplicateNameError(): never {
  throw new AppError(409, 'TEN_NHA_TRO_DA_TON_TAI', 'Bạn đã có nhà trọ mang tên này.');
}

export async function assertNhaTroOwnership(
  maNhaTro: number,
  maTaiKhoan: number,
  db: DbClient = prisma,
): Promise<NhaTro> {
  const nhaTro = await db.nhaTro.findUnique({ where: { maNhaTro } });
  if (!nhaTro) {
    throw new AppError(404, 'KHONG_TIM_THAY_NHA_TRO', 'Không tìm thấy nhà trọ.');
  }
  if (nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập nhà trọ này.');
  }
  return nhaTro;
}

const NHA_TRO_COUNT_INCLUDE = {
  _count: { select: { phong: true, dichVu: true, khoanThuChi: true, thongBao: true } },
} as const;

export async function loadBlockingCountsByHouseIds(
  houseIds: number[],
  db: DbClient = prisma,
): Promise<Map<number, { phongDangThue: number; phongGiuCho: number; hopDongHieuLuc: number }>> {
  const map = new Map<
    number,
    { phongDangThue: number; phongGiuCho: number; hopDongHieuLuc: number }
  >();
  if (houseIds.length === 0) return map;

  for (const id of houseIds) {
    map.set(id, { phongDangThue: 0, phongGiuCho: 0, hopDongHieuLuc: 0 });
  }

  const [roomGroups, activeContracts] = await Promise.all([
    db.phong.groupBy({
      by: ['maNhaTro', 'trangThai'],
      where: {
        maNhaTro: { in: houseIds },
        trangThai: { in: [TrangThaiPhong.DANG_THUE, TrangThaiPhong.DA_GIU_CHO] },
      },
      _count: { _all: true },
    }),
    db.hopDong.findMany({
      where: {
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        phong: { maNhaTro: { in: houseIds } },
      },
      select: { phong: { select: { maNhaTro: true } } },
    }),
  ]);

  for (const group of roomGroups) {
    const entry = map.get(group.maNhaTro);
    if (!entry) continue;
    if (group.trangThai === TrangThaiPhong.DANG_THUE) {
      entry.phongDangThue = group._count._all;
    } else if (group.trangThai === TrangThaiPhong.DA_GIU_CHO) {
      entry.phongGiuCho = group._count._all;
    }
  }

  for (const hd of activeContracts) {
    const entry = map.get(hd.phong.maNhaTro);
    if (entry) entry.hopDongHieuLuc += 1;
  }

  return map;
}

export async function listNhaTro(maTaiKhoan: number) {
  const rows = await prisma.nhaTro.findMany({
    where: { maTaiKhoan },
    orderBy: { maNhaTro: 'asc' },
    include: NHA_TRO_COUNT_INCLUDE,
  });
  const blockingMap = await loadBlockingCountsByHouseIds(rows.map((r) => r.maNhaTro));

  return {
    danhSach: rows.map((row) =>
      serializeNhaTro(row, {
        ...row._count,
        ...(blockingMap.get(row.maNhaTro) ?? {
          phongDangThue: 0,
          phongGiuCho: 0,
          hopDongHieuLuc: 0,
        }),
      }),
    ),
  };
}

export async function getNhaTroDetail(maNhaTro: number, maTaiKhoan: number): Promise<NhaTroDto> {
  const nhaTro = await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const [phong, dichVu, khoanThuChi, thongBao, blockingMap] = await Promise.all([
    prisma.phong.count({ where: { maNhaTro } }),
    prisma.dichVu.count({ where: { maNhaTro } }),
    prisma.khoanThuChi.count({ where: { maNhaTro } }),
    prisma.thongBao.count({ where: { maNhaTro } }),
    loadBlockingCountsByHouseIds([maNhaTro]),
  ]);
  const blocking = blockingMap.get(maNhaTro) ?? {
    phongDangThue: 0,
    phongGiuCho: 0,
    hopDongHieuLuc: 0,
  };
  return serializeNhaTro(nhaTro, {
    phong,
    dichVu,
    khoanThuChi,
    thongBao,
    ...blocking,
  });
}

export async function createNhaTro(
  maTaiKhoan: number,
  input: {
    tenNhaTro: string;
    diaChi: string;
    ngayLapPhieu: number;
    soNgayHanThanhToan: number;
    khoiTaoPhong?: KhoiTaoPhongInput;
  },
): Promise<NhaTroDto> {
  const cleanName = collapseSpaces(input.tenNhaTro);
  const targetKey = normalizeCompareText(cleanName);
  const existingHouses = await prisma.nhaTro.findMany({
    where: { maTaiKhoan },
    select: { tenNhaTro: true },
  });
  if (existingHouses.some((h) => normalizeCompareText(h.tenNhaTro) === targetKey)) {
    throwDuplicateNameError();
  }

  const roomsToCreate = input.khoiTaoPhong
    ? taoDanhSachPhongTheoDayTang(
        input.khoiTaoPhong.soDay,
        input.khoiTaoPhong.soTangMoiDay,
        input.khoiTaoPhong.soPhongMoiTang,
      )
    : [];

  try {
    const created = await prisma.$transaction(async (tx) => {
      const accountRows = await tx.$queryRaw<Array<{ laChuTro: number | boolean }>>`
        SELECT laChuTro FROM TAIKHOAN WHERE maTaiKhoan = ${maTaiKhoan} FOR SHARE
      `;
      const acc = accountRows[0];
      if (!acc || !Number(acc.laChuTro)) {
        throw new AppError(403, 'KHONG_CO_QUYEN', 'Tài khoản này không có quyền Chủ trọ.');
      }

      const nhaTro = await tx.nhaTro.create({
        data: {
          maTaiKhoan,
          tenNhaTro: cleanName,
          diaChi: input.diaChi,
          ngayLapPhieu: input.ngayLapPhieu,
          soNgayHanThanhToan: input.soNgayHanThanhToan,
        },
      });

      if (input.khoiTaoPhong && roomsToCreate.length > 0) {
        const roomConfig = input.khoiTaoPhong;
        await tx.phong.createMany({
          data: roomsToCreate.map((item) => ({
            maNhaTro: nhaTro.maNhaTro,
            tenPhong: item.tenPhong,
            khuDay: item.khuDay,
            dienTich: roomConfig.dienTich ?? null,
            soNguoiToiDa: roomConfig.soNguoiToiDa,
            giaThueNiemYet: roomConfig.giaThueNiemYet,
            trangThai: TrangThaiPhong.TRONG,
          })),
        });
      }

      return nhaTro;
    });

    return serializeNhaTro(created, {
      phong: roomsToCreate.length,
      dichVu: 0,
      khoanThuChi: 0,
      thongBao: 0,
      phongDangThue: 0,
      phongGiuCho: 0,
      hopDongHieuLuc: 0,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throwDuplicateNameError();
    }
    throw error;
  }
}

export async function updateNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  input: {
    tenNhaTro?: string;
    diaChi?: string;
    ngayLapPhieu?: number;
    soNgayHanThanhToan?: number;
  },
): Promise<NhaTroDto> {
  const current = await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const cleanNextName =
    input.tenNhaTro !== undefined ? collapseSpaces(input.tenNhaTro) : undefined;

  if (cleanNextName !== undefined && cleanNextName !== current.tenNhaTro) {
    const targetKey = normalizeCompareText(cleanNextName);
    const otherHouses = await prisma.nhaTro.findMany({
      where: {
        maTaiKhoan,
        maNhaTro: { not: maNhaTro },
      },
      select: { tenNhaTro: true },
    });
    if (otherHouses.some((h) => normalizeCompareText(h.tenNhaTro) === targetKey)) {
      throwDuplicateNameError();
    }
  }

  try {
    const updated = await prisma.nhaTro.update({
      where: { maNhaTro },
      data: {
        ...input,
        ...(cleanNextName !== undefined ? { tenNhaTro: cleanNextName } : {}),
      },
      include: NHA_TRO_COUNT_INCLUDE,
    });
    const blockingMap = await loadBlockingCountsByHouseIds([maNhaTro]);
    return serializeNhaTro(updated, {
      ...updated._count,
      ...(blockingMap.get(maNhaTro) ?? {
        phongDangThue: 0,
        phongGiuCho: 0,
        hopDongHieuLuc: 0,
      }),
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throwDuplicateNameError();
    }
    throw error;
  }
}

export async function cascadeDeleteNhaTrosInTx(
  tx: DbClient,
  houseIds: number[],
): Promise<string[]> {
  if (houseIds.length === 0) return [];

  const rooms = await tx.phong.findMany({
    where: { maNhaTro: { in: houseIds } },
    select: { maPhong: true },
  });
  const uploadPaths = await cascadeDeletePhongsInTx(
    tx,
    rooms.map((r) => r.maPhong),
  );

  await tx.dichVu.deleteMany({ where: { maNhaTro: { in: houseIds } } });
  await tx.khoanThuChi.deleteMany({ where: { maNhaTro: { in: houseIds } } });
  await tx.thongBaoNguoiNhan.deleteMany({ where: { thongBao: { maNhaTro: { in: houseIds } } } });
  await tx.thongBao.deleteMany({ where: { maNhaTro: { in: houseIds } } });
  await tx.nhaTro.deleteMany({ where: { maNhaTro: { in: houseIds } } });

  return uploadPaths;
}

export async function deleteNhaTro(maNhaTro: number, maTaiKhoan: number) {
  return prisma.$transaction(async (tx) => {
    // Khóa nhà trọ làm câu đầu tiên trong transaction để đồng bộ với createPhong/giuChoPhong/createHopDong
    const lockedHouses = await tx.$queryRaw<
      Array<{ maNhaTro: number; maTaiKhoan: number; tenNhaTro: string }>
    >`SELECT maNhaTro, maTaiKhoan, tenNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;
    const nhaTro = lockedHouses[0];
    if (!nhaTro) {
      throw new AppError(404, 'KHONG_TIM_THAY_NHA_TRO', 'Không tìm thấy nhà trọ.');
    }
    if (nhaTro.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập nhà trọ này.');
    }

    // Khóa toàn bộ PHONG thuộc nhà trọ theo thứ tự ID để tuần tự hóa với giuChoPhong/createHopDong
    await tx.$queryRaw`SELECT maPhong FROM PHONG WHERE maNhaTro = ${maNhaTro} ORDER BY maPhong ASC FOR UPDATE`;

    const blockingMap = await loadBlockingCountsByHouseIds([maNhaTro], tx);
    const blocking = blockingMap.get(maNhaTro) ?? {
      phongDangThue: 0,
      phongGiuCho: 0,
      hopDongHieuLuc: 0,
    };

    const blockingReasons: string[] = [];
    if (blocking.phongDangThue > 0) {
      blockingReasons.push(`${blocking.phongDangThue} phòng đang thuê`);
    } else if (blocking.hopDongHieuLuc > 0) {
      blockingReasons.push(`${blocking.hopDongHieuLuc} hợp đồng hiệu lực`);
    }
    if (blocking.phongGiuCho > 0) {
      blockingReasons.push(`${blocking.phongGiuCho} phòng đang giữ chỗ`);
    }

    if (blockingReasons.length > 0) {
      throw new AppError(
        409,
        'NHA_TRO_CON_PHONG_HOAT_DONG',
        `Không thể xóa nhà trọ "${nhaTro.tenNhaTro}" vì đang có ${blockingReasons.join(', ')}. Hãy thanh lý hợp đồng và bỏ giữ chỗ trước.`,
        { blocking },
      );
    }

    const uploadPaths = await cascadeDeleteNhaTrosInTx(tx, [maNhaTro]);

    if (uploadPaths.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(uploadPaths));
    }
    return { ok: true, maNhaTro };
  });
}
