import { Prisma, type NhaTro } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { prisma, type DbClient } from '../../lib/prisma.js';

export interface NhaTroDto {
  maNhaTro: number;
  maTaiKhoan: number;
  tenNhaTro: string;
  diaChi: string;
  ngayLapPhieu: number;
  soNgayHanThanhToan: number;
  soPhong: number;
}

function serializeNhaTro(item: NhaTro, soPhong: number): NhaTroDto {
  return {
    maNhaTro: item.maNhaTro,
    maTaiKhoan: item.maTaiKhoan,
    tenNhaTro: item.tenNhaTro,
    diaChi: item.diaChi,
    ngayLapPhieu: item.ngayLapPhieu,
    soNgayHanThanhToan: item.soNgayHanThanhToan,
    soPhong,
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

export async function listNhaTro(maTaiKhoan: number) {
  const rows = await prisma.nhaTro.findMany({
    where: { maTaiKhoan },
    orderBy: { maNhaTro: 'asc' },
    include: { _count: { select: { phong: true } } },
  });
  return {
    danhSach: rows.map((row) => serializeNhaTro(row, row._count.phong)),
  };
}

export async function getNhaTroDetail(maNhaTro: number, maTaiKhoan: number): Promise<NhaTroDto> {
  const nhaTro = await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const soPhong = await prisma.phong.count({ where: { maNhaTro } });
  return serializeNhaTro(nhaTro, soPhong);
}

export async function createNhaTro(
  maTaiKhoan: number,
  input: {
    tenNhaTro: string;
    diaChi: string;
    ngayLapPhieu: number;
    soNgayHanThanhToan: number;
  },
): Promise<NhaTroDto> {
  const duplicate = await prisma.nhaTro.findFirst({
    where: { maTaiKhoan, tenNhaTro: input.tenNhaTro },
    select: { maNhaTro: true },
  });
  if (duplicate) {
    throwDuplicateNameError();
  }

  try {
    const created = await prisma.nhaTro.create({
      data: {
        maTaiKhoan,
        tenNhaTro: input.tenNhaTro,
        diaChi: input.diaChi,
        ngayLapPhieu: input.ngayLapPhieu,
        soNgayHanThanhToan: input.soNgayHanThanhToan,
      },
    });
    return serializeNhaTro(created, 0);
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

  if (input.tenNhaTro !== undefined && input.tenNhaTro !== current.tenNhaTro) {
    const duplicate = await prisma.nhaTro.findFirst({
      where: {
        maTaiKhoan,
        tenNhaTro: input.tenNhaTro,
        maNhaTro: { not: maNhaTro },
      },
      select: { maNhaTro: true },
    });
    if (duplicate) {
      throwDuplicateNameError();
    }
  }

  try {
    const updated = await prisma.nhaTro.update({
      where: { maNhaTro },
      data: input,
      include: { _count: { select: { phong: true } } },
    });
    return serializeNhaTro(updated, updated._count.phong);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throwDuplicateNameError();
    }
    throw error;
  }
}

export async function deleteNhaTro(maNhaTro: number, maTaiKhoan: number) {
  try {
    return await prisma.$transaction(async (tx) => {
      const nhaTro = await assertNhaTroOwnership(maNhaTro, maTaiKhoan, tx);
      // Khóa dòng nhà trọ để tránh phòng/dịch vụ được thêm song song ngay trước khi xóa
      await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;

      const [phong, dichVu, khoanThuChi, thongBao] = await Promise.all([
        tx.phong.count({ where: { maNhaTro } }),
        tx.dichVu.count({ where: { maNhaTro } }),
        tx.khoanThuChi.count({ where: { maNhaTro } }),
        tx.thongBao.count({ where: { maNhaTro } }),
      ]);

      const reasons: string[] = [];
      if (phong > 0) reasons.push(`${phong} phòng`);
      if (dichVu > 0) reasons.push(`${dichVu} dịch vụ`);
      if (khoanThuChi > 0) reasons.push(`${khoanThuChi} khoản thu chi`);
      if (thongBao > 0) reasons.push(`${thongBao} thông báo`);

      if (reasons.length > 0) {
        throw new AppError(
          409,
          'NHA_TRO_DA_CO_DU_LIEU',
          `Không thể xóa nhà trọ "${nhaTro.tenNhaTro}" vì đang có ${reasons.join(', ')}.`,
          { counts: { phong, dichVu, khoanThuChi, thongBao } },
        );
      }

      await tx.nhaTro.delete({ where: { maNhaTro } });
      return { ok: true, maNhaTro };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new AppError(
        409,
        'NHA_TRO_DA_CO_DU_LIEU',
        'Không thể xóa nhà trọ vì đang có dữ liệu liên quan.',
      );
    }
    throw error;
  }
}
