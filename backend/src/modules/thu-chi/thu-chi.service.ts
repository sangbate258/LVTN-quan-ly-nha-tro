import { LoaiKhoanThuChi } from '@lvtn/shared';
import type { KhoanThuChi } from '../../../generated/prisma/client.js';
import { dateToIsoDateOnly, isoDateOnlyToDate } from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import type {
  CreateThuChiInput,
  ListThuChiQuery,
  UpdateThuChiInput,
} from './thu-chi.validation.js';

export interface KhoanThuChiDto {
  maKhoanThuChi: number;
  maNhaTro: number;
  loai: LoaiKhoanThuChi;
  noiDung: string;
  soTien: number;
  ngayPhatSinh: string;
  ghiChu: string | null;
  ngayTao: string;
}

function serializeKhoanThuChi(row: KhoanThuChi): KhoanThuChiDto {
  return {
    maKhoanThuChi: row.maKhoanThuChi,
    maNhaTro: row.maNhaTro,
    loai: row.loai as LoaiKhoanThuChi,
    noiDung: row.noiDung,
    soTien: toVnd(row.soTien),
    ngayPhatSinh: dateToIsoDateOnly(row.ngayPhatSinh),
    ghiChu: row.ghiChu,
    ngayTao: row.ngayTao.toISOString(),
  };
}

export async function listThuChiByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  query: ListThuChiQuery,
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  if (query.tuNgay && query.denNgay && query.tuNgay > query.denNgay) {
    throw new AppError(400, 'NGAY_KHONG_HOP_LE', 'Từ ngày không được sau đến ngày.');
  }

  const rows = await prisma.khoanThuChi.findMany({
    where: {
      maNhaTro,
      ...(query.loai ? { loai: query.loai } : {}),
      ...(query.tuNgay || query.denNgay
        ? {
            ngayPhatSinh: {
              ...(query.tuNgay ? { gte: isoDateOnlyToDate(query.tuNgay) } : {}),
              ...(query.denNgay ? { lte: isoDateOnlyToDate(query.denNgay) } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ ngayPhatSinh: 'desc' }, { maKhoanThuChi: 'desc' }],
  });

  let tongThuKhac = 0;
  let tongChiKhac = 0;
  for (const row of rows) {
    const amount = toVnd(row.soTien);
    if (row.loai === LoaiKhoanThuChi.THU) {
      tongThuKhac += amount;
    } else {
      tongChiKhac += amount;
    }
  }

  return {
    danhSach: rows.map(serializeKhoanThuChi),
    tongThuKhac,
    tongChiKhac,
    chenhLech: tongThuKhac - tongChiKhac,
  };
}

export async function createThuChi(
  maNhaTro: number,
  maTaiKhoan: number,
  input: CreateThuChiInput,
): Promise<KhoanThuChiDto> {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const created = await prisma.khoanThuChi.create({
    data: {
      maNhaTro,
      loai: input.loai,
      noiDung: input.noiDung,
      soTien: input.soTien,
      ngayPhatSinh: isoDateOnlyToDate(input.ngayPhatSinh),
      ghiChu: input.ghiChu ?? null,
    },
  });

  return serializeKhoanThuChi(created);
}

export async function updateThuChi(
  maKhoanThuChi: number,
  maTaiKhoan: number,
  input: UpdateThuChiInput,
): Promise<KhoanThuChiDto> {
  const existing = await prisma.khoanThuChi.findUnique({
    where: { maKhoanThuChi },
    include: { nhaTro: { select: { maTaiKhoan: true } } },
  });
  if (!existing) {
    throw new AppError(404, 'KHONG_TIM_THAY_KHOAN_THU_CHI', 'Không tìm thấy khoản thu chi.');
  }
  if (existing.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền sửa khoản thu chi này.');
  }

  const updated = await prisma.khoanThuChi.update({
    where: { maKhoanThuChi },
    data: {
      ...(input.loai !== undefined ? { loai: input.loai } : {}),
      ...(input.noiDung !== undefined ? { noiDung: input.noiDung } : {}),
      ...(input.soTien !== undefined ? { soTien: input.soTien } : {}),
      ...(input.ngayPhatSinh !== undefined
        ? { ngayPhatSinh: isoDateOnlyToDate(input.ngayPhatSinh) }
        : {}),
      ...(input.ghiChu !== undefined ? { ghiChu: input.ghiChu } : {}),
    },
  });

  return serializeKhoanThuChi(updated);
}

export async function deleteThuChi(maKhoanThuChi: number, maTaiKhoan: number) {
  const existing = await prisma.khoanThuChi.findUnique({
    where: { maKhoanThuChi },
    include: { nhaTro: { select: { maTaiKhoan: true } } },
  });
  if (!existing) {
    throw new AppError(404, 'KHONG_TIM_THAY_KHOAN_THU_CHI', 'Không tìm thấy khoản thu chi.');
  }
  if (existing.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xóa khoản thu chi này.');
  }

  await prisma.khoanThuChi.delete({ where: { maKhoanThuChi } });
  return { deleted: true, maKhoanThuChi };
}
