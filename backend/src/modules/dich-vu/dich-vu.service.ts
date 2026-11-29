import { CachTinhDichVu, LoaiDichVu, TrangThaiDichVu } from '@lvtn/shared';
import { Prisma, type DichVu } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';

export interface DichVuDto {
  maDichVu: number;
  maNhaTro: number;
  tenDichVu: string;
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
  donViTinh: string;
  donGia: number;
  trangThai: TrangThaiDichVu;
}

const LOAI_SORT_ORDER: Record<LoaiDichVu, number> = {
  [LoaiDichVu.DIEN]: 0,
  [LoaiDichVu.NUOC]: 1,
  [LoaiDichVu.KHAC]: 2,
};

function serializeDichVu(dv: DichVu): DichVuDto {
  return {
    maDichVu: dv.maDichVu,
    maNhaTro: dv.maNhaTro,
    tenDichVu: dv.tenDichVu,
    loaiDichVu: dv.loaiDichVu as LoaiDichVu,
    cachTinh: dv.cachTinh as CachTinhDichVu,
    donViTinh: dv.donViTinh,
    donGia: toVnd(dv.donGia),
    trangThai: dv.trangThai as TrangThaiDichVu,
  };
}

function compareDichVu(a: DichVu, b: DichVu): number {
  if (a.trangThai !== b.trangThai) {
    return a.trangThai === TrangThaiDichVu.DANG_DUNG ? -1 : 1;
  }
  const loaiDiff =
    LOAI_SORT_ORDER[a.loaiDichVu as LoaiDichVu] - LOAI_SORT_ORDER[b.loaiDichVu as LoaiDichVu];
  if (loaiDiff !== 0) {
    return loaiDiff;
  }
  return a.tenDichVu.localeCompare(b.tenDichVu, 'vi', { numeric: true, sensitivity: 'base' });
}

export async function assertDichVuOwnership(
  maDichVu: number,
  maTaiKhoan: number,
  db: DbClient = prisma,
): Promise<DichVu> {
  const dichVu = await db.dichVu.findUnique({
    where: { maDichVu },
    include: { nhaTro: { select: { maTaiKhoan: true } } },
  });
  if (!dichVu) {
    throw new AppError(404, 'KHONG_TIM_THAY_DICH_VU', 'Không tìm thấy dịch vụ.');
  }
  if (dichVu.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập dịch vụ này.');
  }
  const { nhaTro: _nhaTro, ...dichVuData } = dichVu;
  return dichVuData;
}

export async function listDichVu(
  maNhaTro: number,
  maTaiKhoan: number,
  query: { trangThai?: TrangThaiDichVu },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const rows = await prisma.dichVu.findMany({
    where: {
      maNhaTro,
      ...(query.trangThai ? { trangThai: query.trangThai } : {}),
    },
  });

  return {
    danhSach: rows.sort(compareDichVu).map(serializeDichVu),
  };
}

export async function createDichVu(
  maNhaTro: number,
  maTaiKhoan: number,
  input: {
    tenDichVu: string;
    loaiDichVu: LoaiDichVu;
    cachTinh: CachTinhDichVu;
    donViTinh: string;
    donGia: number;
  },
): Promise<DichVuDto> {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Khóa dòng nhà trọ để bảo vệ ràng buộc tối đa 1 DIEN / 1 NUOC THEO_CHI_SO khi gửi đồng thời
      await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;

      const dupName = await tx.dichVu.findFirst({
        where: { maNhaTro, tenDichVu: input.tenDichVu },
        select: { maDichVu: true },
      });
      if (dupName) {
        throw new AppError(
          409,
          'TEN_DICH_VU_DA_TON_TAI',
          `Dịch vụ "${input.tenDichVu}" đã tồn tại trong nhà trọ.`,
        );
      }

      if (input.loaiDichVu === LoaiDichVu.DIEN) {
        const activeDien = await tx.dichVu.findFirst({
          where: {
            maNhaTro,
            loaiDichVu: LoaiDichVu.DIEN,
            trangThai: TrangThaiDichVu.DANG_DUNG,
          },
          select: { maDichVu: true },
        });
        if (activeDien) {
          throw new AppError(
            409,
            'DA_CO_DICH_VU_DIEN',
            'Mỗi nhà trọ chỉ được có tối đa một dịch vụ điện đang dùng.',
          );
        }
      }

      if (
        input.loaiDichVu === LoaiDichVu.NUOC &&
        input.cachTinh === CachTinhDichVu.THEO_CHI_SO
      ) {
        const activeNuocChiSo = await tx.dichVu.findFirst({
          where: {
            maNhaTro,
            loaiDichVu: LoaiDichVu.NUOC,
            cachTinh: CachTinhDichVu.THEO_CHI_SO,
            trangThai: TrangThaiDichVu.DANG_DUNG,
          },
          select: { maDichVu: true },
        });
        if (activeNuocChiSo) {
          throw new AppError(
            409,
            'DA_CO_DICH_VU_NUOC_CHI_SO',
            'Mỗi nhà trọ chỉ được có tối đa một dịch vụ nước tính theo chỉ số công tơ đang dùng.',
          );
        }
      }

      return tx.dichVu.create({
        data: {
          maNhaTro,
          tenDichVu: input.tenDichVu,
          loaiDichVu: input.loaiDichVu,
          cachTinh: input.cachTinh,
          donViTinh: input.donViTinh,
          donGia: input.donGia,
          trangThai: TrangThaiDichVu.DANG_DUNG,
        },
      });
    });

    return serializeDichVu(created);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TEN_DICH_VU_DA_TON_TAI',
        `Dịch vụ "${input.tenDichVu}" đã tồn tại trong nhà trọ.`,
      );
    }
    throw error;
  }
}

export async function updateDonGia(
  maDichVu: number,
  maTaiKhoan: number,
  input: { donGia: number },
): Promise<DichVuDto> {
  // Cập nhật trực tiếp đơn giá hiện hành, không ghi nhật ký thay đổi và không đổi phiếu đã lập (spec 2.3.1.14)
  return prisma.$transaction(async (tx) => {
    const current = await assertDichVuOwnership(maDichVu, maTaiKhoan, tx);
    if (current.trangThai === TrangThaiDichVu.NGUNG) {
      throw new AppError(
        409,
        'DICH_VU_DA_NGUNG',
        'Dịch vụ đã ngừng sử dụng, không thể cập nhật đơn giá.',
      );
    }

    const res = await tx.dichVu.updateMany({
      where: { maDichVu, trangThai: TrangThaiDichVu.DANG_DUNG },
      data: { donGia: input.donGia },
    });
    if (res.count !== 1) {
      throw new AppError(
        409,
        'DICH_VU_DA_NGUNG',
        'Dịch vụ đã ngừng sử dụng, không thể cập nhật đơn giá.',
      );
    }

    const updated = await tx.dichVu.findUniqueOrThrow({ where: { maDichVu } });
    return serializeDichVu(updated);
  });
}

export async function ngungDichVu(maDichVu: number, maTaiKhoan: number): Promise<DichVuDto> {
  return prisma.$transaction(async (tx) => {
    const current = await assertDichVuOwnership(maDichVu, maTaiKhoan, tx);
    if (current.trangThai === TrangThaiDichVu.NGUNG) {
      throw new AppError(409, 'DICH_VU_DA_NGUNG', 'Dịch vụ này đã ở trạng thái ngừng sử dụng.');
    }

    const res = await tx.dichVu.updateMany({
      where: { maDichVu, trangThai: TrangThaiDichVu.DANG_DUNG },
      data: { trangThai: TrangThaiDichVu.NGUNG },
    });
    if (res.count !== 1) {
      throw new AppError(409, 'DICH_VU_DA_NGUNG', 'Dịch vụ này đã ở trạng thái ngừng sử dụng.');
    }

    const updated = await tx.dichVu.findUniqueOrThrow({ where: { maDichVu } });
    return serializeDichVu(updated);
  });
}
