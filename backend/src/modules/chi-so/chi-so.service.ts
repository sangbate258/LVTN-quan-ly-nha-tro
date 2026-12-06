import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import type { ChiSoDienNuoc } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { normalizeMeterImages, toDbMeterImages } from '../../lib/upload.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';

function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

function getContractMinMeterMonth(hd: { ngayBatDau: Date; ngayTao: Date }): string {
  const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
  const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
  return startMonth < entryMonth ? entryMonth : startMonth;
}

async function resolveRoomMeterCapabilities(
  tx: DbClient,
  maPhong: number,
  activeOnly = true,
) {
  const hd = await tx.hopDong.findFirst({
    where: {
      maPhong,
      ...(activeOnly ? { trangThai: TrangThaiHopDong.DANG_HIEU_LUC } : {}),
    },
    orderBy: [{ maHopDong: 'desc' }],
    include: {
      dichVuHopDong: {
        include: { dichVu: true },
      },
    },
  });

  if (!hd) {
    return { activeContract: null, canDien: false, canNuoc: false };
  }

  let canDien = false;
  let canNuoc = false;
  for (const item of hd.dichVuHopDong) {
    if (item.dichVu.trangThai !== TrangThaiDichVu.DANG_DUNG) continue;
    if (
      item.dichVu.loaiDichVu === LoaiDichVu.DIEN &&
      item.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO
    ) {
      canDien = true;
    } else if (
      item.dichVu.loaiDichVu === LoaiDichVu.NUOC &&
      item.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO
    ) {
      canNuoc = true;
    }
  }

  return { activeContract: hd, canDien, canNuoc };
}

/** Tìm chỉ số chốt liền trước kỳ `kyThang` (BAN_DAU <= kyThang; DINH_KY/TRA_PHONG < kyThang). */
export async function resolvePreviousAndNextReadingsInTx(
  tx: DbClient,
  maPhong: number,
  kyThang: string,
  excludeMaChiSo?: number,
): Promise<{
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  chiSoDienSau: number | null;
  chiSoNuocSau: number | null;
}> {
  const allRows = await tx.chiSoDienNuoc.findMany({
    where: {
      maPhong,
      ...(excludeMaChiSo !== undefined ? { maChiSo: { not: excludeMaChiSo } } : {}),
    },
    orderBy: [{ ngayGhi: 'desc' }, { maChiSo: 'desc' }],
  });

  const beforeCandidates = allRows
    .map((row) => ({
      row,
      effectiveMonth:
        row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && row.kyThang
          ? row.kyThang
          : dateToIsoDateOnly(row.ngayGhi).slice(0, 7),
      typeRank:
        row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY
          ? 2
          : row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU
            ? 1
            : 0,
    }))
    .filter(({ row, effectiveMonth }) =>
      row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU
        ? effectiveMonth <= kyThang
        : effectiveMonth < kyThang,
    )
    .sort((a, b) => {
      if (a.effectiveMonth !== b.effectiveMonth) {
        return b.effectiveMonth.localeCompare(a.effectiveMonth);
      }
      if (a.typeRank !== b.typeRank) {
        return b.typeRank - a.typeRank;
      }
      const dateDiff = b.row.ngayGhi.getTime() - a.row.ngayGhi.getTime();
      if (dateDiff !== 0) return dateDiff;
      return b.row.maChiSo - a.row.maChiSo;
    });

  let chiSoDienTruoc: number | null = null;
  let chiSoNuocTruoc: number | null = null;
  for (const { row } of beforeCandidates) {
    if (chiSoDienTruoc === null && row.chiSoDien !== null) {
      chiSoDienTruoc = row.chiSoDien;
    }
    if (chiSoNuocTruoc === null && row.chiSoNuoc !== null) {
      chiSoNuocTruoc = row.chiSoNuoc;
    }
    if (chiSoDienTruoc !== null && chiSoNuocTruoc !== null) break;
  }

  const afterCandidates = allRows
    .map((row) => ({
      row,
      effectiveMonth:
        row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && row.kyThang
          ? row.kyThang
          : dateToIsoDateOnly(row.ngayGhi).slice(0, 7),
    }))
    .filter(({ effectiveMonth }) => effectiveMonth > kyThang)
    .sort((a, b) => {
      if (a.effectiveMonth !== b.effectiveMonth) {
        return a.effectiveMonth.localeCompare(b.effectiveMonth);
      }
      const dateDiff = a.row.ngayGhi.getTime() - b.row.ngayGhi.getTime();
      if (dateDiff !== 0) return dateDiff;
      return a.row.maChiSo - b.row.maChiSo;
    });

  let chiSoDienSau: number | null = null;
  let chiSoNuocSau: number | null = null;
  for (const { row } of afterCandidates) {
    if (chiSoDienSau === null && row.chiSoDien !== null) {
      chiSoDienSau = row.chiSoDien;
    }
    if (chiSoNuocSau === null && row.chiSoNuoc !== null) {
      chiSoNuocSau = row.chiSoNuoc;
    }
    if (chiSoDienSau !== null && chiSoNuocSau !== null) break;
  }

  return { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau };
}

async function isChiSoLockedByIssuedInvoice(tx: DbClient, maChiSo: number): Promise<boolean> {
  const count = await tx.chiTietPhieu.count({
    where: {
      maChiSo,
      phieuBaoPhi: {
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
    },
  });
  return count > 0;
}

function serializeChiSoRow(row: ChiSoDienNuoc, coTheSua: boolean) {
  return {
    maChiSo: row.maChiSo,
    maPhong: row.maPhong,
    maHopDong: row.maHopDong,
    loaiGhiNhan: row.loaiGhiNhan as LoaiGhiNhanChiSo,
    kyThang: row.kyThang,
    ngayGhi: dateToIsoDateOnly(row.ngayGhi),
    chiSoDien: row.chiSoDien,
    chiSoNuoc: row.chiSoNuoc,
    hinhAnhDien: normalizeMeterImages(row.hinhAnhDien),
    hinhAnhNuoc: normalizeMeterImages(row.hinhAnhNuoc),
    coTheSua,
  };
}

export async function listChiSoByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  kyThangInput?: string,
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const currentMonthVN = todayVietnamDateOnly().slice(0, 7);
  const kyThang = kyThangInput ?? currentMonthVN;

  const rooms = await prisma.phong.findMany({
    where: { maNhaTro },
    include: {
      hopDong: {
        where: { trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
        take: 1,
        include: {
          dichVuHopDong: { include: { dichVu: true } },
          thanhVien: {
            where: { ngayRoi: null, laNguoiDungTen: true },
            select: { hoTen: true },
            take: 1,
          },
        },
      },
      chiSoDienNuoc: {
        where: { loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY, kyThang },
        take: 1,
      },
    },
  });

  const sortedRooms = [...rooms].sort((a, b) => {
    if (a.khuDay && !b.khuDay) return -1;
    if (!a.khuDay && b.khuDay) return 1;
    if (a.khuDay && b.khuDay) {
      const cmp = compareNatural(a.khuDay, b.khuDay);
      if (cmp !== 0) return cmp;
    }
    return compareNatural(a.tenPhong, b.tenPhong);
  });

  const danhSach = [];
  for (const room of sortedRooms) {
    const hd = room.hopDong[0] ?? null;
    const record = room.chiSoDienNuoc[0] ?? null;

    let canDien = false;
    let canNuoc = false;
    if (hd) {
      for (const item of hd.dichVuHopDong) {
        if (item.dichVu.trangThai !== TrangThaiDichVu.DANG_DUNG) continue;
        if (
          item.dichVu.loaiDichVu === LoaiDichVu.DIEN &&
          item.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO
        ) {
          canDien = true;
        } else if (
          item.dichVu.loaiDichVu === LoaiDichVu.NUOC &&
          item.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO
        ) {
          canNuoc = true;
        }
      }
    }

    if (!canDien && !canNuoc && !record) {
      continue;
    }

    if (!record) {
      if (!hd || kyThang > currentMonthVN || kyThang < getContractMinMeterMonth(hd)) {
        continue;
      }
    }

    const prevNext = await resolvePreviousAndNextReadingsInTx(prisma, room.maPhong, kyThang);
    const coTheSua = record ? !(await isChiSoLockedByIssuedInvoice(prisma, record.maChiSo)) : true;

    danhSach.push({
      maPhong: room.maPhong,
      tenPhong: room.tenPhong,
      khuDay: room.khuDay,
      maHopDong: hd?.maHopDong ?? null,
      nguoiDungTen: hd?.thanhVien[0]?.hoTen ?? null,
      canDien,
      canNuoc,
      chiSoDienTruoc: prevNext.chiSoDienTruoc,
      chiSoNuocTruoc: prevNext.chiSoNuocTruoc,
      daChot: record !== null,
      banGhi: record ? serializeChiSoRow(record, coTheSua) : null,
    });
  }

  return {
    kyThang,
    danhSach,
  };
}

export async function createChiSo(
  maPhong: number,
  maTaiKhoan: number,
  input: {
    kyThang: string;
    ngayGhi?: string;
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  },
) {
  const ngayGhiStr = input.ngayGhi ?? todayVietnamDateOnly();
  const todayVN = todayVietnamDateOnly();
  if (ngayGhiStr > todayVN) {
    throw new AppError(400, 'NGAY_GHI_O_TUONG_LAI', 'Ngày ghi chỉ số không được sau ngày hiện tại.');
  }

  return prisma.$transaction(async (tx) => {
    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; chuSoHuu: number }>
    >`SELECT p.maPhong, p.tenPhong, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${maPhong}
      FOR UPDATE`;

    const room = lockedRooms[0];
    if (!room) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
    }
    if (room.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền chốt chỉ số phòng này.');
    }

    const existing = await tx.chiSoDienNuoc.findFirst({
      where: { maPhong, kyThang: input.kyThang },
      select: { maChiSo: true },
    });
    if (existing) {
      throw new AppError(
        409,
        'CHI_SO_KY_DA_CHOT',
        `${formatTenPhongDisplay(room.tenPhong, true)} đã chốt chỉ số cho ${formatKyThangVi(input.kyThang)}. Vui lòng dùng chức năng sửa chỉ số.`,
      );
    }

    const { activeContract, canDien, canNuoc } = await resolveRoomMeterCapabilities(tx, maPhong);
    if (!activeContract) {
      throw new AppError(
        409,
        'PHONG_KHONG_CO_HOP_DONG',
        'Phòng chưa có hợp đồng đang hiệu lực để chốt chỉ số định kỳ.',
      );
    }
    if (!canDien && !canNuoc) {
      throw new AppError(
        400,
        'KHONG_CO_DICH_VU_CONG_TO',
        'Hợp đồng hiện tại của phòng không sử dụng dịch vụ điện hoặc nước tính theo công tơ.',
      );
    }

    const currentMonthVN = todayVN.slice(0, 7);
    if (input.kyThang > currentMonthVN) {
      throw new AppError(
        400,
        'KY_CHI_SO_TUONG_LAI',
        `Không thể chốt chỉ số cho kỳ tương lai (${formatKyThangVi(input.kyThang)}). Kỳ mới nhất được chốt là ${formatKyThangVi(currentMonthVN)}.`,
      );
    }
    const minMonth = getContractMinMeterMonth(activeContract);
    if (input.kyThang < minMonth) {
      throw new AppError(
        400,
        'KY_CHI_SO_TRUOC_HOP_DONG',
        `Không thể chốt chỉ số cho ${formatKyThangVi(input.kyThang)} vì hợp đồng áp dụng chốt chỉ số từ ${formatKyThangVi(minMonth)}.`,
      );
    }

    if (canDien && input.chiSoDien == null) {
      throw new AppError(400, 'THIEU_CHI_SO_DIEN', 'Vui lòng nhập chỉ số điện mới.');
    }
    if (canNuoc && input.chiSoNuoc == null) {
      throw new AppError(400, 'THIEU_CHI_SO_NUOC', 'Vui lòng nhập chỉ số nước mới.');
    }

    const { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau } =
      await resolvePreviousAndNextReadingsInTx(tx, maPhong, input.kyThang);

    const nextDien = canDien ? input.chiSoDien! : null;
    const nextNuoc = canNuoc ? input.chiSoNuoc! : null;

    if (nextDien !== null && chiSoDienTruoc !== null && nextDien < chiSoDienTruoc) {
      throw new AppError(
        400,
        'CHI_SO_NHO_HON_KY_TRUOC',
        `Chỉ số điện mới (${nextDien}) không được nhỏ hơn chỉ số kỳ trước (${chiSoDienTruoc}). Vui lòng kiểm tra lại.`,
      );
    }
    if (nextNuoc !== null && chiSoNuocTruoc !== null && nextNuoc < chiSoNuocTruoc) {
      throw new AppError(
        400,
        'CHI_SO_NHO_HON_KY_TRUOC',
        `Chỉ số nước mới (${nextNuoc}) không được nhỏ hơn chỉ số kỳ trước (${chiSoNuocTruoc}). Vui lòng kiểm tra lại.`,
      );
    }
    if (nextDien !== null && chiSoDienSau !== null && nextDien > chiSoDienSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số điện (${nextDien}) không được lớn hơn chỉ số kỳ sau đã chốt (${chiSoDienSau}).`,
      );
    }
    if (nextNuoc !== null && chiSoNuocSau !== null && nextNuoc > chiSoNuocSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số nước (${nextNuoc}) không được lớn hơn chỉ số kỳ sau đã chốt (${chiSoNuocSau}).`,
      );
    }

    const created = await tx.chiSoDienNuoc.create({
      data: {
        maPhong,
        maHopDong: null,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: input.kyThang,
        ngayGhi: isoDateOnlyToDate(ngayGhiStr),
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        hinhAnhDien: toDbMeterImages(canDien ? input.hinhAnhDien : []),
        hinhAnhNuoc: toDbMeterImages(canNuoc ? input.hinhAnhNuoc : []),
      },
    });

    return serializeChiSoRow(created, true);
  });
}

export async function getChiSoDetail(maChiSo: number, maTaiKhoan: number) {
  const row = await prisma.chiSoDienNuoc.findUnique({
    where: { maChiSo },
    include: {
      phong: {
        include: {
          nhaTro: { select: { maTaiKhoan: true, tenNhaTro: true } },
        },
      },
    },
  });
  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
  }
  if (row.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập chỉ số này.');
  }

  const locked = await isChiSoLockedByIssuedInvoice(prisma, maChiSo);
  const kyThangRef = row.kyThang ?? dateToIsoDateOnly(row.ngayGhi).slice(0, 7);
  const prevNext = await resolvePreviousAndNextReadingsInTx(
    prisma,
    row.maPhong,
    kyThangRef,
    row.maChiSo,
  );
  const logs = await prisma.nhatKyThayDoi.findMany({
    where: { loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO, maDoiTuong: maChiSo },
    include: { taiKhoan: { select: { hoTen: true } } },
    orderBy: [{ ngayTao: 'desc' }, { maNhatKy: 'desc' }],
  });

  return {
    ...serializeChiSoRow(row, !locked && row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY),
    tenPhong: row.phong.tenPhong,
    tenNhaTro: row.phong.nhaTro.tenNhaTro,
    chiSoDienTruoc: prevNext.chiSoDienTruoc,
    chiSoNuocTruoc: prevNext.chiSoNuocTruoc,
    nhatKyThayDoi: logs.map((log) => ({
      maNhatKy: log.maNhatKy,
      maTaiKhoan: log.maTaiKhoan,
      tenNguoiThucHien: log.taiKhoan.hoTen,
      lyDo: log.lyDo,
      duLieuTruoc: log.duLieuTruoc,
      duLieuSau: log.duLieuSau,
      ngayTao: log.ngayTao.toISOString(),
    })),
  };
}

export async function updateChiSo(
  maChiSo: number,
  maTaiKhoan: number,
  input: {
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
    lyDo?: string | null;
  },
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT maChiSo FROM CHISODIENNUOC WHERE maChiSo = ${maChiSo} FOR UPDATE`;

    const current = await tx.chiSoDienNuoc.findUnique({
      where: { maChiSo },
      include: {
        phong: {
          include: {
            nhaTro: { select: { maTaiKhoan: true } },
          },
        },
      },
    });
    if (!current) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (current.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền sửa chỉ số này.');
    }
    if (current.loaiGhiNhan !== LoaiGhiNhanChiSo.DINH_KY || !current.kyThang) {
      throw new AppError(
        409,
        'CHI_SO_KHONG_THE_SUA',
        'Chỉ được chỉnh sửa chỉ số chốt định kỳ tại đây.',
      );
    }

    if (await isChiSoLockedByIssuedInvoice(tx, maChiSo)) {
      throw new AppError(
        409,
        'CHI_SO_DA_PHAT_HANH',
        'Không thể sửa chỉ số vì đã có phiếu báo phí đã phát hành sử dụng lần ghi chỉ số này.',
      );
    }

    const { canDien, canNuoc } = await resolveRoomMeterCapabilities(tx, current.maPhong);
    if ((canDien || current.chiSoDien !== null) && input.chiSoDien === null) {
      throw new AppError(
        400,
        'THIEU_CHI_SO_DIEN',
        'Không thể xóa trống chỉ số điện của phòng đang tính theo công tơ.',
      );
    }
    if ((canNuoc || current.chiSoNuoc !== null) && input.chiSoNuoc === null) {
      throw new AppError(
        400,
        'THIEU_CHI_SO_NUOC',
        'Không thể xóa trống chỉ số nước của phòng đang tính theo công tơ.',
      );
    }

    const { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau } =
      await resolvePreviousAndNextReadingsInTx(
        tx,
        current.maPhong,
        current.kyThang,
        current.maChiSo,
      );

    const nextDien = input.chiSoDien !== undefined ? input.chiSoDien : current.chiSoDien;
    const nextNuoc = input.chiSoNuoc !== undefined ? input.chiSoNuoc : current.chiSoNuoc;
    const currImgDien = normalizeMeterImages(current.hinhAnhDien);
    const currImgNuoc = normalizeMeterImages(current.hinhAnhNuoc);
    const nextImgDien = input.hinhAnhDien !== undefined ? input.hinhAnhDien : currImgDien;
    const nextImgNuoc = input.hinhAnhNuoc !== undefined ? input.hinhAnhNuoc : currImgNuoc;

    if (nextDien !== null && chiSoDienTruoc !== null && nextDien < chiSoDienTruoc) {
      throw new AppError(
        400,
        'CHI_SO_NHO_HON_KY_TRUOC',
        `Chỉ số điện mới (${nextDien}) không được nhỏ hơn chỉ số kỳ trước (${chiSoDienTruoc}).`,
      );
    }
    if (nextNuoc !== null && chiSoNuocTruoc !== null && nextNuoc < chiSoNuocTruoc) {
      throw new AppError(
        400,
        'CHI_SO_NHO_HON_KY_TRUOC',
        `Chỉ số nước mới (${nextNuoc}) không được nhỏ hơn chỉ số kỳ trước (${chiSoNuocTruoc}).`,
      );
    }
    if (nextDien !== null && chiSoDienSau !== null && nextDien > chiSoDienSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số điện (${nextDien}) không được lớn hơn chỉ số kỳ sau đã chốt (${chiSoDienSau}).`,
      );
    }
    if (nextNuoc !== null && chiSoNuocSau !== null && nextNuoc > chiSoNuocSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số nước (${nextNuoc}) không được lớn hơn chỉ số kỳ sau đã chốt (${chiSoNuocSau}).`,
      );
    }

    const beforeSnap = {
      chiSoDien: current.chiSoDien,
      chiSoNuoc: current.chiSoNuoc,
      hinhAnhDien: currImgDien,
      hinhAnhNuoc: currImgNuoc,
    };
    const afterSnap = {
      chiSoDien: nextDien,
      chiSoNuoc: nextNuoc,
      hinhAnhDien: nextImgDien,
      hinhAnhNuoc: nextImgNuoc,
    };

    const updated = await tx.chiSoDienNuoc.update({
      where: { maChiSo },
      data: {
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        hinhAnhDien: toDbMeterImages(nextImgDien),
        hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
      },
    });

    if (JSON.stringify(beforeSnap) !== JSON.stringify(afterSnap)) {
      await tx.nhatKyThayDoi.create({
        data: {
          maTaiKhoan,
          loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
          maDoiTuong: maChiSo,
          duLieuTruoc: beforeSnap,
          duLieuSau: afterSnap,
          lyDo: input.lyDo ?? null,
        },
      });
    }

    return serializeChiSoRow(updated, true);
  });
}
