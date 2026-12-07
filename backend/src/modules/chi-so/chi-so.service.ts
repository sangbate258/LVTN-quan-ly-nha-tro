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
import { compareNatural } from '../../lib/validation.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';

function getContractMinMeterMonth(hd: { ngayBatDau: Date; ngayTao: Date }): string {
  const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
  const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
  return startMonth < entryMonth ? entryMonth : startMonth;
}

function resolveServiceMeterCapabilities(
  dichVuHopDong: Array<{
    dichVu: { trangThai: string; loaiDichVu: string; cachTinh: string };
  }>,
): { canDien: boolean; canNuoc: boolean } {
  let canDien = false;
  let canNuoc = false;
  for (const item of dichVuHopDong) {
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
  return { canDien, canNuoc };
}

async function resolveRoomMeterCapabilities(tx: DbClient, maPhong: number) {
  const hd = await tx.hopDong.findFirst({
    where: {
      maPhong,
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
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

  return {
    activeContract: hd,
    ...resolveServiceMeterCapabilities(hd.dichVuHopDong),
  };
}

export interface PrevNextMeterOptions {
  excludeMaChiSo?: number;
  targetMaChiSo?: number;
  targetHopDongId?: number;
  minContractMonth?: string;
}

/** Tách chuỗi bản ghi công tơ của một phòng thành từng phân đoạn hợp đồng độc lập. */
export function selectContractMeterSegment(
  allRows: ChiSoDienNuoc[],
  options: PrevNextMeterOptions = {},
): ChiSoDienNuoc[] {
  const chronological = [...allRows].sort((a, b) => a.maChiSo - b.maChiSo);

  const segments: ChiSoDienNuoc[][] = [];
  let current: ChiSoDienNuoc[] = [];

  for (const row of chronological) {
    if (row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU && current.length > 0) {
      const hasDifferentContract = current.some(
        (r) =>
          r.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU ||
          r.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG ||
          (r.maHopDong !== null && row.maHopDong !== null && r.maHopDong !== row.maHopDong),
      );
      if (hasDifferentContract) {
        segments.push(current);
        current = [];
      }
    }
    current.push(row);
    if (row.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }

  let selected: ChiSoDienNuoc[] | undefined;
  if (options.targetMaChiSo !== undefined) {
    selected = segments.find((seg) => seg.some((r) => r.maChiSo === options.targetMaChiSo));
  }
  if (!selected && options.targetHopDongId !== undefined) {
    selected = segments.find((seg) => seg.some((r) => r.maHopDong === options.targetHopDongId));
    if (!selected) {
      let lastOlderIdx = -1;
      for (let i = 0; i < chronological.length; i += 1) {
        const mh = chronological[i]!.maHopDong;
        if (mh !== null && mh < options.targetHopDongId) {
          lastOlderIdx = i;
        }
      }
      const afterOlder = lastOlderIdx >= 0 ? chronological.slice(lastOlderIdx + 1) : chronological;
      selected = afterOlder.filter((row) =>
        row.maHopDong !== null ? row.maHopDong === options.targetHopDongId : true,
      );
    }
  }
  if (!selected) {
    selected = segments[segments.length - 1] ?? [];
  }

  return selected.filter((row) => {
    if (options.excludeMaChiSo !== undefined && row.maChiSo === options.excludeMaChiSo) {
      return false;
    }
    if (
      options.minContractMonth &&
      row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY &&
      row.kyThang !== null &&
      row.kyThang < options.minContractMonth
    ) {
      return false;
    }
    return true;
  });
}

function pickFirstMeters<T extends { chiSoDien: number | null; chiSoNuoc: number | null }>(
  candidates: Array<{ row: T }>,
): { dien: number | null; nuoc: number | null } {
  let dien: number | null = null;
  let nuoc: number | null = null;
  for (const { row } of candidates) {
    if (dien === null && row.chiSoDien !== null) dien = row.chiSoDien;
    if (nuoc === null && row.chiSoNuoc !== null) nuoc = row.chiSoNuoc;
    if (dien !== null && nuoc !== null) break;
  }
  return { dien, nuoc };
}

function getEffectiveMeterMonth(row: {
  loaiGhiNhan: string;
  kyThang: string | null;
  ngayGhi: Date;
}): string {
  return row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && row.kyThang
    ? row.kyThang
    : dateToIsoDateOnly(row.ngayGhi).slice(0, 7);
}

function assertMeterReadingsInBounds(params: {
  nextDien: number | null;
  nextNuoc: number | null;
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  chiSoDienSau: number | null;
  chiSoNuocSau: number | null;
}): void {
  const {
    nextDien,
    nextNuoc,
    chiSoDienTruoc,
    chiSoNuocTruoc,
    chiSoDienSau,
    chiSoNuocSau,
  } = params;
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
}

export function computePrevNextFromRows(
  allRows: ChiSoDienNuoc[],
  kyThang: string,
  options: PrevNextMeterOptions = {},
): {
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  chiSoDienSau: number | null;
  chiSoNuocSau: number | null;
} {
  const scopedRows = selectContractMeterSegment(allRows, options);

  const beforeCandidates = scopedRows
    .map((row) => ({
      row,
      effectiveMonth: getEffectiveMeterMonth(row),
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

  const { dien: chiSoDienTruoc, nuoc: chiSoNuocTruoc } = pickFirstMeters(beforeCandidates);

  const afterCandidates = scopedRows
    .map((row) => ({
      row,
      effectiveMonth: getEffectiveMeterMonth(row),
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

  const { dien: chiSoDienSau, nuoc: chiSoNuocSau } = pickFirstMeters(afterCandidates);

  return { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau };
}

/** Tìm chỉ số chốt liền trước/sau kỳ `kyThang` trong đúng ranh giới hợp đồng của phòng. */
export async function resolvePreviousAndNextReadingsInTx(
  tx: DbClient,
  maPhong: number,
  kyThang: string,
  options: PrevNextMeterOptions = {},
): Promise<{
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  chiSoDienSau: number | null;
  chiSoNuocSau: number | null;
}> {
  const allRows = await tx.chiSoDienNuoc.findMany({
    where: { maPhong },
    orderBy: [{ ngayGhi: 'desc' }, { maChiSo: 'desc' }],
  });

  return computePrevNextFromRows(allRows, kyThang, options);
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

  const roomIds = sortedRooms.map((r) => r.maPhong);
  const recordIds = sortedRooms
    .map((r) => r.chiSoDienNuoc[0]?.maChiSo)
    .filter((id): id is number => id !== undefined);

  const [allMeterRows, lockedRecordRows] = await Promise.all([
    roomIds.length > 0
      ? prisma.chiSoDienNuoc.findMany({
          where: { maPhong: { in: roomIds } },
          orderBy: [{ ngayGhi: 'desc' }, { maChiSo: 'desc' }],
        })
      : Promise.resolve([]),
    recordIds.length > 0
      ? prisma.chiTietPhieu.findMany({
          where: {
            maChiSo: { in: recordIds },
            phieuBaoPhi: {
              trangThai: {
                in: [
                  TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
                  TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
                ],
              },
            },
          },
          select: { maChiSo: true },
          distinct: ['maChiSo'],
        })
      : Promise.resolve([]),
  ]);

  const rowsByRoom = new Map<number, ChiSoDienNuoc[]>();
  for (const row of allMeterRows) {
    const list = rowsByRoom.get(row.maPhong) ?? [];
    list.push(row);
    rowsByRoom.set(row.maPhong, list);
  }
  const lockedRecordSet = new Set(
    lockedRecordRows.map((r) => r.maChiSo).filter((id): id is number => id !== null),
  );

  const danhSach = [];
  for (const room of sortedRooms) {
    const hd = room.hopDong[0] ?? null;
    const record = room.chiSoDienNuoc[0] ?? null;

    const { canDien, canNuoc } = hd
      ? resolveServiceMeterCapabilities(hd.dichVuHopDong)
      : { canDien: false, canNuoc: false };

    if (!canDien && !canNuoc && !record) {
      continue;
    }

    if (!record) {
      if (!hd || kyThang > currentMonthVN || kyThang < getContractMinMeterMonth(hd)) {
        continue;
      }
    }

    const prevNext = computePrevNextFromRows(rowsByRoom.get(room.maPhong) ?? [], kyThang, {
      ...(record ? { targetMaChiSo: record.maChiSo, excludeMaChiSo: record.maChiSo } : {}),
      ...(hd ? { targetHopDongId: hd.maHopDong, minContractMonth: getContractMinMeterMonth(hd) } : {}),
    });
    const coTheSua = record ? !lockedRecordSet.has(record.maChiSo) : true;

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
      FOR UPDATE OF p`;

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
      await resolvePreviousAndNextReadingsInTx(tx, maPhong, input.kyThang, {
        targetHopDongId: activeContract.maHopDong,
        minContractMonth: minMonth,
      });

    const nextDien = canDien ? input.chiSoDien! : null;
    const nextNuoc = canNuoc ? input.chiSoNuoc! : null;

    assertMeterReadingsInBounds({
      nextDien,
      nextNuoc,
      chiSoDienTruoc,
      chiSoNuocTruoc,
      chiSoDienSau,
      chiSoNuocSau,
    });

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
  const prevNext = await resolvePreviousAndNextReadingsInTx(prisma, row.maPhong, kyThangRef, {
    targetMaChiSo: row.maChiSo,
    excludeMaChiSo: row.maChiSo,
  });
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
      loaiDoiTuong: log.loaiDoiTuong as LoaiDoiTuongNhatKy,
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
  const chiSoRef = await prisma.chiSoDienNuoc.findUnique({
    where: { maChiSo },
    select: { maPhong: true },
  });
  if (!chiSoRef) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
  }

  return prisma.$transaction(async (tx) => {
    // Khóa PHONG trước CHISODIENNUOC để đồng bộ thứ tự khóa với createChiSo
    const lockedRooms = await tx.$queryRaw<Array<{ maPhong: number; chuSoHuu: number }>>`
      SELECT p.maPhong, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${chiSoRef.maPhong}
      FOR UPDATE OF p
    `;
    const lockedRoom = lockedRooms[0];
    if (!lockedRoom) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (lockedRoom.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền sửa chỉ số này.');
    }

    await tx.$queryRaw`SELECT maChiSo FROM CHISODIENNUOC WHERE maChiSo = ${maChiSo} FOR UPDATE`;

    const current = await tx.chiSoDienNuoc.findUnique({
      where: { maChiSo },
    });
    if (!current || current.maPhong !== chiSoRef.maPhong) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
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
      await resolvePreviousAndNextReadingsInTx(tx, current.maPhong, current.kyThang, {
        targetMaChiSo: current.maChiSo,
        excludeMaChiSo: current.maChiSo,
      });

    const nextDien = input.chiSoDien !== undefined ? input.chiSoDien : current.chiSoDien;
    const nextNuoc = input.chiSoNuoc !== undefined ? input.chiSoNuoc : current.chiSoNuoc;
    const currImgDien = normalizeMeterImages(current.hinhAnhDien);
    const currImgNuoc = normalizeMeterImages(current.hinhAnhNuoc);
    const nextImgDien = input.hinhAnhDien !== undefined ? input.hinhAnhDien : currImgDien;
    const nextImgNuoc = input.hinhAnhNuoc !== undefined ? input.hinhAnhNuoc : currImgNuoc;

    assertMeterReadingsInBounds({
      nextDien,
      nextNuoc,
      chiSoDienTruoc,
      chiSoNuocTruoc,
      chiSoDienSau,
      chiSoNuocSau,
    });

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
