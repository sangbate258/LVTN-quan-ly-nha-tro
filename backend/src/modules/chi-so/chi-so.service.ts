import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  compareKhuDayNatural,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma, type ChiSoDienNuoc } from '../../../generated/prisma/client.js';
import {
  addMonthsKyThang,
  dateToIsoDateOnly,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import { normalizeMeterImages, safeUnlinkUploadFiles, toDbMeterImages } from '../../lib/upload.js';
import { compareNatural } from '../../lib/validation.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type {
  ApproveChiSoInput,
  BatchUpsertChiSoInput,
  RejectChiSoInput,
  SubmitTenantChiSoInput,
} from './chi-so.validation.js';

export function getContractMinMeterMonth(hd: { ngayBatDau: Date; ngayTao: Date }): string {
  const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
  const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
  if (startMonth >= entryMonth) {
    return startMonth;
  }
  const prevEntryMonth = addMonthsKyThang(entryMonth, -1);
  return startMonth > prevEntryMonth ? startMonth : prevEntryMonth;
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
      phieuBaoPhi: {
        where: { loaiPhieu: LoaiPhieu.THANH_LY },
        select: { maPhieu: true },
        take: 1,
      },
    },
  });

  if (!hd) {
    return {
      activeContract: null,
      hasLiquidationInvoice: false,
      canDien: false,
      canNuoc: false,
    };
  }

  return {
    activeContract: hd,
    hasLiquidationInvoice: hd.phieuBaoPhi.length > 0,
    ...resolveServiceMeterCapabilities(hd.dichVuHopDong),
  };
}

export interface PrevNextMeterOptions {
  excludeMaChiSo?: number;
  targetMaChiSo?: number;
  targetHopDongId?: number;
  minContractMonth?: string;
}

/** Tách toàn bộ bản ghi công tơ của một phòng thành từng phân đoạn hợp đồng theo trình tự ghi. */
function splitRoomMeterSegments(allRows: ChiSoDienNuoc[]): ChiSoDienNuoc[][] {
  const chronological = [...allRows].sort((a, b) => a.maChiSo - b.maChiSo);

  const segments: ChiSoDienNuoc[][] = [];
  let current: ChiSoDienNuoc[] = [];

  for (const row of chronological) {
    if (current.length > 0) {
      const hasDifferentContract = current.some(
        (r) =>
          r.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU ||
          r.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG ||
          (r.maHopDong !== null && row.maHopDong !== null && r.maHopDong !== row.maHopDong),
      );
      if (
        (row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU && hasDifferentContract) ||
        (row.maHopDong !== null &&
          current.some((r) => r.maHopDong !== null && r.maHopDong !== row.maHopDong))
      ) {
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
  return segments;
}

/** Tách chuỗi bản ghi công tơ của một phòng thành từng phân đoạn hợp đồng độc lập. */
export function selectContractMeterSegment(
  allRows: ChiSoDienNuoc[],
  options: PrevNextMeterOptions = {},
): ChiSoDienNuoc[] {
  const chronological = [...allRows].sort((a, b) => a.maChiSo - b.maChiSo);
  const segments = splitRoomMeterSegments(allRows);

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
      const firstNewerIdx = chronological.findIndex(
        (r, idx) => idx > lastOlderIdx && r.maHopDong !== null && r.maHopDong > options.targetHopDongId!,
      );
      const afterOlder = chronological.slice(
        lastOlderIdx + 1,
        firstNewerIdx >= 0 ? firstNewerIdx : undefined,
      );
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
      options.targetHopDongId !== undefined &&
      row.maHopDong !== null &&
      row.maHopDong !== options.targetHopDongId
    ) {
      return false;
    }
    if (
      options.minContractMonth &&
      (!options.targetHopDongId || row.maHopDong !== options.targetHopDongId) &&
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
        ? true
        : row.loaiGhiNhan !== LoaiGhiNhanChiSo.TRA_PHONG && effectiveMonth < kyThang,
    )
    .sort((a, b) => {
      // Đứng sau kỳ nhập, luôn ưu tiên DINH_KY trước BAN_DAU (vì BAN_DAU của khách ở sẵn có ngayGhi = hôm nay).
      if (a.typeRank !== b.typeRank) {
        return b.typeRank - a.typeRank;
      }
      if (a.effectiveMonth !== b.effectiveMonth) {
        return b.effectiveMonth.localeCompare(a.effectiveMonth);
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
    .filter(({ row, effectiveMonth }) =>
      row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU
        ? false
        : row.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG
          ? effectiveMonth >= kyThang
          : effectiveMonth > kyThang,
    )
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
    where: {
      maPhong,
      trangThai: TrangThaiDuyet.DA_DUYET,
    },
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

type ChiSoWithSender = ChiSoDienNuoc & {
  nguoiGui?: { hoTen: string } | null;
};

function serializeChiSoRow(row: ChiSoWithSender, coTheSua: boolean) {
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
    trangThai: row.trangThai as TrangThaiDuyet,
    maNguoiGui: row.maNguoiGui,
    tenNguoiGui: row.nguoiGui?.hoTen ?? null,
    lyDoTuChoi: row.lyDoTuChoi,
    thoiDiemDuyet: row.thoiDiemDuyet ? row.thoiDiemDuyet.toISOString() : null,
    coTheSua,
  };
}

export interface ChiSoHistoryItemDto {
  maChiSo: number;
  maPhong: number;
  maHopDong: number | null;
  loaiGhiNhan: LoaiGhiNhanChiSo;
  kyThang: string | null;
  ngayGhi: string;
  chiSoDien: number | null;
  chiSoNuoc: number | null;
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  tieuThuDien: number | null;
  tieuThuNuoc: number | null;
  hinhAnhDien: string[];
  hinhAnhNuoc: string[];
  trangThai: TrangThaiDuyet;
  maNguoiGui: number | null;
  tenNguoiGui: string | null;
  lyDoTuChoi: string | null;
  thoiDiemDuyet: string | null;
  coTheSua: boolean;
}

function getMeterHistoryOrderRank(loaiGhiNhan: string): number {
  if (loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) return 0;
  if (loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG) return 2;
  return 1;
}

function computeSegmentHistory(
  segmentRows: ChiSoWithSender[],
  lockedIds: ReadonlySet<number>,
  allowEdit: boolean,
): ChiSoHistoryItemDto[] {
  const ordered = [...segmentRows].sort((a, b) => {
    const rankDiff =
      getMeterHistoryOrderRank(a.loaiGhiNhan) - getMeterHistoryOrderRank(b.loaiGhiNhan);
    if (rankDiff !== 0) return rankDiff;
    const monthA = getEffectiveMeterMonth(a);
    const monthB = getEffectiveMeterMonth(b);
    if (monthA !== monthB) return monthA.localeCompare(monthB);
    const dateDiff = a.ngayGhi.getTime() - b.ngayGhi.getTime();
    if (dateDiff !== 0) return dateDiff;
    return a.maChiSo - b.maChiSo;
  });

  let prevDien: number | null = null;
  let prevNuoc: number | null = null;

  return ordered.map((row) => {
    const isInitial = row.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU;
    const isApproved = row.trangThai === TrangThaiDuyet.DA_DUYET;
    const chiSoDienTruoc = isInitial || row.chiSoDien === null ? null : prevDien;
    const chiSoNuocTruoc = isInitial || row.chiSoNuoc === null ? null : prevNuoc;
    const tieuThuDien =
      isApproved && chiSoDienTruoc !== null && row.chiSoDien !== null
        ? row.chiSoDien - chiSoDienTruoc
        : null;
    const tieuThuNuoc =
      isApproved && chiSoNuocTruoc !== null && row.chiSoNuoc !== null
        ? row.chiSoNuoc - chiSoNuocTruoc
        : null;

    if (isApproved) {
      if (row.chiSoDien !== null) prevDien = row.chiSoDien;
      if (row.chiSoNuoc !== null) prevNuoc = row.chiSoNuoc;
    }

    const editable =
      allowEdit &&
      row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY &&
      !lockedIds.has(row.maChiSo);

    return {
      ...serializeChiSoRow(row, editable),
      chiSoDienTruoc,
      chiSoNuocTruoc,
      tieuThuDien,
      tieuThuNuoc,
    };
  });
}

async function loadLockedChiSoIdSet(recordIds: number[]): Promise<Set<number>> {
  if (recordIds.length === 0) return new Set();
  const rows = await prisma.chiTietPhieu.findMany({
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
  });
  return new Set(rows.map((r) => r.maChiSo).filter((id): id is number => id !== null));
}

export async function listChiSoByPhong(maPhong: number, maTaiKhoan: number) {
  const phong = await prisma.phong.findUnique({
    where: { maPhong },
    include: { nhaTro: { select: { maTaiKhoan: true } } },
  });
  if (!phong) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
  }
  if (phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xem chỉ số phòng này.');
  }

  const allRows = await prisma.chiSoDienNuoc.findMany({
    where: { maPhong },
    include: { nguoiGui: { select: { hoTen: true } } },
    orderBy: [{ maChiSo: 'asc' }],
  });
  if (allRows.length === 0) {
    return { danhSach: [] as ChiSoHistoryItemDto[] };
  }

  const lockedIds = await loadLockedChiSoIdSet(allRows.map((r) => r.maChiSo));
  const items = [...splitRoomMeterSegments(allRows)]
    .reverse()
    .flatMap((seg) => computeSegmentHistory(seg, lockedIds, true).reverse());

  return {
    danhSach: items,
  };
}

export async function listChiSoByHopDong(maHopDong: number, maTaiKhoan: number) {
  const contract = await prisma.hopDong.findUnique({
    where: { maHopDong },
    include: {
      phong: { include: { nhaTro: { select: { maTaiKhoan: true } } } },
      thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
      phieuBaoPhi: {
        where: { loaiPhieu: LoaiPhieu.THANH_LY },
        select: { trangThai: true },
        orderBy: [{ maPhieu: 'desc' }],
        take: 1,
      },
    },
  });
  if (!contract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }

  const isLandlord = contract.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveTenant = contract.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);
  if (!isLandlord && !isActiveTenant) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xem chỉ số của hợp đồng này.');
  }

  const allRows = await prisma.chiSoDienNuoc.findMany({
    where: { maPhong: contract.maPhong },
    include: { nguoiGui: { select: { hoTen: true } } },
    orderBy: [{ maChiSo: 'asc' }],
  });
  const scopedRows = selectContractMeterSegment(allRows, {
    targetHopDongId: maHopDong,
    minContractMonth: getContractMinMeterMonth(contract),
  });

  const hasDraftLiquidation =
    contract.phieuBaoPhi[0]?.trangThai === TrangThaiPhieuBaoPhi.NHAP;
  const visibleRows =
    !isLandlord && hasDraftLiquidation
      ? scopedRows.filter((row) => row.loaiGhiNhan !== LoaiGhiNhanChiSo.TRA_PHONG)
      : scopedRows;

  const lockedIds = isLandlord
    ? await loadLockedChiSoIdSet(visibleRows.map((r) => r.maChiSo))
    : new Set<number>();

  return {
    danhSach: computeSegmentHistory(visibleRows, lockedIds, isLandlord).reverse(),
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
        include: { nguoiGui: { select: { hoTen: true } } },
        orderBy: [{ maChiSo: 'desc' }],
      },
    },
  });

  const sortedRooms = [...rooms].sort((a, b) => {
    if (a.khuDay && !b.khuDay) return -1;
    if (!a.khuDay && b.khuDay) return 1;
    if (a.khuDay && b.khuDay) {
      const cmp = compareKhuDayNatural(a.khuDay, b.khuDay);
      if (cmp !== 0) return cmp;
    }
    return compareNatural(a.tenPhong, b.tenPhong);
  });

  const roomIds = sortedRooms.map((r) => r.maPhong);
  const recordIds = sortedRooms.flatMap((r) => r.chiSoDienNuoc.map((c) => c.maChiSo));

  const [allMeterRows, lockedRecordRows] = await Promise.all([
    roomIds.length > 0
      ? prisma.chiSoDienNuoc.findMany({
          where: { maPhong: { in: roomIds }, trangThai: TrangThaiDuyet.DA_DUYET },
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
    const roomAllRows = rowsByRoom.get(room.maPhong) ?? [];
    let record: (typeof room.chiSoDienNuoc)[number] | null = room.chiSoDienNuoc[0] ?? null;
    if (hd) {
      const scopedIds = new Set(
        selectContractMeterSegment(roomAllRows, {
          targetHopDongId: hd.maHopDong,
          minContractMonth: getContractMinMeterMonth(hd),
        }).map((r) => r.maChiSo),
      );
      record =
        room.chiSoDienNuoc.find((r) => r.maHopDong === hd.maHopDong) ??
        room.chiSoDienNuoc.find((r) => r.maHopDong === null && scopedIds.has(r.maChiSo)) ??
        null;
    }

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

    const prevNext = computePrevNextFromRows(roomAllRows, kyThang, {
      ...(record ? { targetMaChiSo: record.maChiSo, excludeMaChiSo: record.maChiSo } : {}),
      ...(hd
        ? { targetHopDongId: hd.maHopDong, minContractMonth: getContractMinMeterMonth(hd) }
        : record?.maHopDong
          ? { targetHopDongId: record.maHopDong }
          : {}),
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
      daChot: record !== null && record.trangThai === TrangThaiDuyet.DA_DUYET,
      banGhi: record ? serializeChiSoRow(record, coTheSua) : null,
    });
  }

  const soChoDuyet = danhSach.filter(
    (item) => item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET,
  ).length;

  return {
    kyThang,
    soChoDuyet,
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

    const { activeContract, hasLiquidationInvoice, canDien, canNuoc } =
      await resolveRoomMeterCapabilities(tx, maPhong);
    if (!activeContract) {
      throw new AppError(
        409,
        'PHONG_KHONG_CO_HOP_DONG',
        'Phòng chưa có hợp đồng đang hiệu lực để chốt chỉ số định kỳ.',
      );
    }
    if (hasLiquidationInvoice) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng hiện tại đã có phiếu thanh lý, không thể chốt chỉ số định kỳ.',
      );
    }
    if (!canDien && !canNuoc) {
      throw new AppError(
        400,
        'KHONG_CO_DICH_VU_CONG_TO',
        'Hợp đồng hiện tại của phòng không sử dụng dịch vụ điện hoặc nước tính theo công tơ.',
      );
    }

    const existing = await tx.chiSoDienNuoc.findFirst({
      where: {
        maPhong,
        maHopDong: activeContract.maHopDong,
        kyThang: input.kyThang,
      },
      select: {
        maChiSo: true,
        loaiGhiNhan: true,
        trangThai: true,
        hinhAnhDien: true,
        hinhAnhNuoc: true,
      },
    });
    if (
      existing &&
      (existing.trangThai === TrangThaiDuyet.DA_DUYET ||
        existing.loaiGhiNhan !== LoaiGhiNhanChiSo.DINH_KY)
    ) {
      throw new AppError(
        409,
        'CHI_SO_KY_DA_CHOT',
        `${formatTenPhongDisplay(room.tenPhong, true)} đã chốt chỉ số cho ${formatKyThangVi(input.kyThang)}. Vui lòng dùng chức năng sửa chỉ số.`,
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
        ...(existing ? { excludeMaChiSo: existing.maChiSo } : {}),
        targetHopDongId: activeContract.maHopDong,
        minContractMonth: minMonth,
      });

    const nextDien = canDien ? input.chiSoDien! : null;
    const nextNuoc = canNuoc ? input.chiSoNuoc! : null;
    const nextImgDien = canDien ? (input.hinhAnhDien ?? []) : [];
    const nextImgNuoc = canNuoc ? (input.hinhAnhNuoc ?? []) : [];

    assertMeterReadingsInBounds({
      nextDien,
      nextNuoc,
      chiSoDienTruoc,
      chiSoNuocTruoc,
      chiSoDienSau,
      chiSoNuocSau,
    });

    if (existing) {
      const removedImgs = [
        ...normalizeMeterImages(existing.hinhAnhDien),
        ...normalizeMeterImages(existing.hinhAnhNuoc),
      ].filter((p) => !nextImgDien.includes(p) && !nextImgNuoc.includes(p));

      const updated = await tx.chiSoDienNuoc.update({
        where: { maChiSo: existing.maChiSo },
        data: {
          ngayGhi: isoDateOnlyToDate(ngayGhiStr),
          chiSoDien: nextDien,
          chiSoNuoc: nextNuoc,
          hinhAnhDien: toDbMeterImages(nextImgDien),
          hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
          trangThai: TrangThaiDuyet.DA_DUYET,
          maNguoiGui: null,
          lyDoTuChoi: null,
          thoiDiemDuyet: new Date(),
        },
        include: { nguoiGui: { select: { hoTen: true } } },
      });

      if (removedImgs.length > 0) {
        registerPostCommitHook(() => safeUnlinkUploadFiles(removedImgs));
      }
      return serializeChiSoRow(updated, true);
    }

    const created = await tx.chiSoDienNuoc.create({
      data: {
        maPhong,
        maHopDong: activeContract.maHopDong,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: input.kyThang,
        ngayGhi: isoDateOnlyToDate(ngayGhiStr),
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        hinhAnhDien: toDbMeterImages(nextImgDien),
        hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
        trangThai: TrangThaiDuyet.DA_DUYET,
        thoiDiemDuyet: new Date(),
      },
      include: { nguoiGui: { select: { hoTen: true } } },
    });

    return serializeChiSoRow(created, true);
  });
}

export async function getChiSoDetail(maChiSo: number, maTaiKhoan: number) {
  const row = await prisma.chiSoDienNuoc.findUnique({
    where: { maChiSo },
    include: {
      nguoiGui: { select: { hoTen: true } },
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
  const activeCap = await resolveRoomMeterCapabilities(prisma, row.maPhong);
  const targetHopDongId = row.maHopDong ?? activeCap.activeContract?.maHopDong;
  const prevNext = await resolvePreviousAndNextReadingsInTx(prisma, row.maPhong, kyThangRef, {
    targetMaChiSo: row.maChiSo,
    excludeMaChiSo: row.maChiSo,
    ...(targetHopDongId !== undefined
      ? {
          targetHopDongId,
          ...(activeCap.activeContract?.maHopDong === targetHopDongId
            ? { minContractMonth: getContractMinMeterMonth(activeCap.activeContract) }
            : {}),
        }
      : {}),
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
    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; chuSoHuu: number; maNhaTro: number; tenPhong: string }>
    >`
      SELECT p.maPhong, nt.maTaiKhoan AS chuSoHuu, p.maNhaTro, p.tenPhong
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
    if (current.trangThai !== TrangThaiDuyet.DA_DUYET) {
      throw new AppError(
        409,
        'CHI_SO_CHUA_DUOC_DUYET',
        'Chỉ số khách gửi chưa được chốt chính thức. Vui lòng dùng thao tác Duyệt hoặc Từ chối.',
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
        ...(current.maHopDong !== null ? { targetHopDongId: current.maHopDong } : {}),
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
      include: { nguoiGui: { select: { hoTen: true } } },
    });

    const removedImgs = [...currImgDien, ...currImgNuoc].filter(
      (p) => !nextImgDien.includes(p) && !nextImgNuoc.includes(p),
    );
    if (removedImgs.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(removedImgs));
    }

    if (JSON.stringify(beforeSnap) !== JSON.stringify(afterSnap)) {
      await tx.nhatKyThayDoi.create({
        data: {
          maTaiKhoan,
          loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
          maDoiTuong: maChiSo,
          duLieuTruoc: beforeSnap,
          duLieuSau: afterSnap,
          lyDo: input.lyDo?.trim() || null,
        },
      });
    }

    return serializeChiSoRow(updated, true);
  });
}

export async function upsertChiSoBatch(
  maNhaTro: number,
  maTaiKhoan: number,
  input: BatchUpsertChiSoInput,
) {
  const ngayGhiStr = input.ngayGhi ?? todayVietnamDateOnly();
  const todayVN = todayVietnamDateOnly();
  if (ngayGhiStr > todayVN) {
    throw new AppError(400, 'NGAY_GHI_O_TUONG_LAI', 'Ngày ghi chỉ số không được sau ngày hiện tại.');
  }
  const currentMonthVN = todayVN.slice(0, 7);
  if (input.kyThang > currentMonthVN) {
    throw new AppError(
      400,
      'KY_CHI_SO_TUONG_LAI',
      `Không thể chốt chỉ số cho kỳ tương lai (${formatKyThangVi(input.kyThang)}). Kỳ mới nhất được chốt là ${formatKyThangVi(currentMonthVN)}.`,
    );
  }

  const itemByPhong = new Map<number, BatchUpsertChiSoInput['danhSach'][number]>();
  for (const row of input.danhSach) {
    if (itemByPhong.has(row.maPhong)) {
      throw new AppError(
        400,
        'TRUNG_PHONG_TRONG_DANH_SACH',
        'Danh sách gửi lên có phòng bị trùng lặp.',
      );
    }
    itemByPhong.set(row.maPhong, row);
  }
  const uniqueIds = Array.from(itemByPhong.keys()).sort((a, b) => a - b);

  return prisma.$transaction(
    async (tx) => {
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

    const lockedRooms = await tx.$queryRaw<Array<{ maPhong: number; tenPhong: string }>>`
      SELECT maPhong, tenPhong
      FROM PHONG
      WHERE maNhaTro = ${maNhaTro} AND maPhong IN (${Prisma.join(uniqueIds)})
      ORDER BY maPhong ASC
      FOR UPDATE
    `;
    if (lockedRooms.length !== uniqueIds.length) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_PHONG',
        'Một hoặc nhiều phòng không tồn tại trong nhà trọ này.',
      );
    }
    const roomById = new Map(lockedRooms.map((r) => [r.maPhong, r]));

    const existingSummaries = await tx.chiSoDienNuoc.findMany({
      where: {
        maPhong: { in: uniqueIds },
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: input.kyThang,
      },
      orderBy: [{ maChiSo: 'asc' }],
      select: { maChiSo: true },
    });
    const existingIds = existingSummaries.map((e) => e.maChiSo);
    if (existingIds.length > 0) {
      await tx.$queryRaw`
        SELECT maChiSo
        FROM CHISODIENNUOC
        WHERE maChiSo IN (${Prisma.join(existingIds)})
        ORDER BY maChiSo ASC
        FOR UPDATE
      `;
    }
    const existingRows =
      existingIds.length > 0
        ? await tx.chiSoDienNuoc.findMany({ where: { maChiSo: { in: existingIds } } })
        : [];
    const existingListByPhong = new Map<number, ChiSoDienNuoc[]>();
    for (const r of existingRows) {
      const bucket = existingListByPhong.get(r.maPhong) ?? [];
      bucket.push(r);
      existingListByPhong.set(r.maPhong, bucket);
    }

    let soTaoMoi = 0;
    let soCapNhat = 0;

    for (const maPhong of uniqueIds) {
      const item = itemByPhong.get(maPhong)!;
      const room = roomById.get(maPhong)!;
      const roomLabel = formatTenPhongDisplay(room.tenPhong, true);
      const { activeContract, hasLiquidationInvoice, canDien, canNuoc } =
        await resolveRoomMeterCapabilities(tx, maPhong);
      const candidates = existingListByPhong.get(maPhong) ?? [];
      const existing = activeContract
        ? (candidates.find((r) => r.maHopDong === activeContract.maHopDong) ??
            candidates.find((r) => r.maHopDong === null) ??
            null)
        : (candidates[0] ?? null);
      if (hasLiquidationInvoice) {
        throw new AppError(
          409,
          'DA_CO_PHIEU_THANH_LY',
          `${roomLabel}: Hợp đồng hiện tại đã có phiếu thanh lý, không thể chốt chỉ số định kỳ.`,
        );
      }

      if (existing) {
        if (await isChiSoLockedByIssuedInvoice(tx, existing.maChiSo)) {
          throw new AppError(
            409,
            'CHI_SO_DA_PHAT_HANH',
            `${roomLabel}: Không thể sửa chỉ số vì đã có phiếu báo phí đã phát hành sử dụng lần ghi chỉ số này.`,
          );
        }

        const needDien = canDien || existing.chiSoDien !== null;
        const needNuoc = canNuoc || existing.chiSoNuoc !== null;
        const nextDien = item.chiSoDien !== undefined ? item.chiSoDien : existing.chiSoDien;
        const nextNuoc = item.chiSoNuoc !== undefined ? item.chiSoNuoc : existing.chiSoNuoc;

        if (needDien && nextDien === null) {
          throw new AppError(
            400,
            'THIEU_CHI_SO_DIEN',
            `${roomLabel}: Vui lòng nhập chỉ số điện cho phòng đang dùng công tơ điện.`,
          );
        }
        if (needNuoc && nextNuoc === null) {
          throw new AppError(
            400,
            'THIEU_CHI_SO_NUOC',
            `${roomLabel}: Vui lòng nhập chỉ số nước cho phòng đang dùng công tơ nước.`,
          );
        }

        const targetHopDongId = activeContract?.maHopDong ?? existing.maHopDong ?? undefined;
        const prevNext = await resolvePreviousAndNextReadingsInTx(tx, maPhong, input.kyThang, {
          targetMaChiSo: existing.maChiSo,
          excludeMaChiSo: existing.maChiSo,
          ...(targetHopDongId !== undefined
            ? {
                targetHopDongId,
                ...(activeContract && activeContract.maHopDong === targetHopDongId
                  ? { minContractMonth: getContractMinMeterMonth(activeContract) }
                  : {}),
              }
            : {}),
        });
        try {
          assertMeterReadingsInBounds({
            nextDien,
            nextNuoc,
            chiSoDienTruoc: prevNext.chiSoDienTruoc,
            chiSoNuocTruoc: prevNext.chiSoNuocTruoc,
            chiSoDienSau: prevNext.chiSoDienSau,
            chiSoNuocSau: prevNext.chiSoNuocSau,
          });
        } catch (err) {
          if (err instanceof AppError) {
            throw new AppError(err.statusCode, err.code, `${roomLabel}: ${err.message}`, err.details);
          }
          throw err;
        }

        const currImgDien = normalizeMeterImages(existing.hinhAnhDien);
        const currImgNuoc = normalizeMeterImages(existing.hinhAnhNuoc);
        const beforeSnap = {
          chiSoDien: existing.chiSoDien,
          chiSoNuoc: existing.chiSoNuoc,
          hinhAnhDien: currImgDien,
          hinhAnhNuoc: currImgNuoc,
        };
        const afterSnap = {
          chiSoDien: nextDien,
          chiSoNuoc: nextNuoc,
          hinhAnhDien: currImgDien,
          hinhAnhNuoc: currImgNuoc,
        };

        if (JSON.stringify(beforeSnap) !== JSON.stringify(afterSnap) || existing.trangThai !== TrangThaiDuyet.DA_DUYET) {
          await tx.chiSoDienNuoc.update({
            where: { maChiSo: existing.maChiSo },
            data: {
              ...(existing.maHopDong === null && activeContract
                ? { maHopDong: activeContract.maHopDong }
                : {}),
              chiSoDien: nextDien,
              chiSoNuoc: nextNuoc,
              ...(existing.trangThai !== TrangThaiDuyet.DA_DUYET
                ? {
                    ngayGhi: isoDateOnlyToDate(ngayGhiStr),
                    trangThai: TrangThaiDuyet.DA_DUYET,
                    maNguoiGui: null,
                    lyDoTuChoi: null,
                    thoiDiemDuyet: new Date(),
                  }
                : {}),
            },
          });
          if (existing.trangThai === TrangThaiDuyet.DA_DUYET) {
            await tx.nhatKyThayDoi.create({
              data: {
                maTaiKhoan,
                loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
                maDoiTuong: existing.maChiSo,
                duLieuTruoc: beforeSnap,
                duLieuSau: afterSnap,
                lyDo: input.lyDo?.trim() || null,
              },
            });
          }
          soCapNhat += 1;
        }
        continue;
      }

      if (!activeContract) {
        throw new AppError(
          409,
          'PHONG_KHONG_CO_HOP_DONG',
          `${roomLabel}: Phòng chưa có hợp đồng đang hiệu lực để chốt chỉ số định kỳ.`,
        );
      }
      if (!canDien && !canNuoc) {
        throw new AppError(
          400,
          'KHONG_CO_DICH_VU_CONG_TO',
          `${roomLabel}: Hợp đồng hiện tại không sử dụng dịch vụ điện hoặc nước theo công tơ.`,
        );
      }
      const minMonth = getContractMinMeterMonth(activeContract);
      if (input.kyThang < minMonth) {
        throw new AppError(
          400,
          'KY_CHI_SO_TRUOC_HOP_DONG',
          `${roomLabel}: Hợp đồng chỉ áp dụng chốt chỉ số từ ${formatKyThangVi(minMonth)}.`,
        );
      }
      if (canDien && item.chiSoDien == null) {
        throw new AppError(400, 'THIEU_CHI_SO_DIEN', `${roomLabel}: Vui lòng nhập chỉ số điện mới.`);
      }
      if (canNuoc && item.chiSoNuoc == null) {
        throw new AppError(400, 'THIEU_CHI_SO_NUOC', `${roomLabel}: Vui lòng nhập chỉ số nước mới.`);
      }

      const prevNext = await resolvePreviousAndNextReadingsInTx(tx, maPhong, input.kyThang, {
        targetHopDongId: activeContract.maHopDong,
        minContractMonth: minMonth,
      });
      const nextDien = canDien ? item.chiSoDien! : null;
      const nextNuoc = canNuoc ? item.chiSoNuoc! : null;
      try {
        assertMeterReadingsInBounds({
          nextDien,
          nextNuoc,
          chiSoDienTruoc: prevNext.chiSoDienTruoc,
          chiSoNuocTruoc: prevNext.chiSoNuocTruoc,
          chiSoDienSau: prevNext.chiSoDienSau,
          chiSoNuocSau: prevNext.chiSoNuocSau,
        });
      } catch (err) {
        if (err instanceof AppError) {
          throw new AppError(err.statusCode, err.code, `${roomLabel}: ${err.message}`, err.details);
        }
        throw err;
      }

      await tx.chiSoDienNuoc.create({
        data: {
          maPhong,
          maHopDong: activeContract.maHopDong,
          loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
          kyThang: input.kyThang,
          ngayGhi: isoDateOnlyToDate(ngayGhiStr),
          chiSoDien: nextDien,
          chiSoNuoc: nextNuoc,
          hinhAnhDien: toDbMeterImages([]),
          hinhAnhNuoc: toDbMeterImages([]),
          trangThai: TrangThaiDuyet.DA_DUYET,
          thoiDiemDuyet: new Date(),
        },
      });
      soTaoMoi += 1;
    }

    return {
      ok: true as const,
      kyThang: input.kyThang,
      soTaoMoi,
      soCapNhat,
      tongDaLuu: soTaoMoi + soCapNhat,
    };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

export async function submitTenantChiSo(
  maHopDong: number,
  maTaiKhoan: number,
  input: SubmitTenantChiSoInput,
) {
  const preContract = await prisma.hopDong.findUnique({
    where: { maHopDong },
    select: {
      maHopDong: true,
      maPhong: true,
      thanhVien: {
        where: { maTaiKhoan, ngayRoi: null },
        select: { maTaiKhoan: true },
      },
    },
  });
  if (!preContract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (preContract.thanhVien.length === 0) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền gửi chỉ số cho hợp đồng này.');
  }

  const todayVN = todayVietnamDateOnly();
  const currentMonthVN = todayVN.slice(0, 7);
  const kyThang = input.kyThang ?? currentMonthVN;
  const ngayGhiStr = input.ngayGhi ?? todayVN;
  if (ngayGhiStr > todayVN) {
    throw new AppError(400, 'NGAY_GHI_O_TUONG_LAI', 'Ngày ghi chỉ số không được sau ngày hiện tại.');
  }
  if (kyThang > currentMonthVN) {
    throw new AppError(
      400,
      'KY_CHI_SO_TUONG_LAI',
      `Không thể gửi chỉ số cho kỳ tương lai (${formatKyThangVi(kyThang)}). Kỳ mới nhất là ${formatKyThangVi(currentMonthVN)}.`,
    );
  }
  const prevMonthVN = addMonthsKyThang(currentMonthVN, -1);
  if (kyThang < prevMonthVN) {
    throw new AppError(
      400,
      'KY_CHI_SO_QUA_CU',
      `Chỉ được gửi chỉ số cho kỳ hiện tại (${formatKyThangVi(currentMonthVN)}) hoặc kỳ tháng trước (${formatKyThangVi(prevMonthVN)}).`,
    );
  }

  return prisma.$transaction(async (tx) => {
    // Khóa PHONG trước để giữ đúng thứ tự khóa với các hàm chốt/duyệt chỉ số.
    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; maNhaTro: number; chuSoHuu: number }>
    >`
      SELECT p.maPhong, p.tenPhong, p.maNhaTro, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${preContract.maPhong}
      FOR UPDATE OF p
    `;
    const room = lockedRooms[0];
    if (!room) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
    }

    const contract = await tx.hopDong.findUnique({
      where: { maHopDong },
      include: {
        dichVuHopDong: { include: { dichVu: true } },
        thanhVien: {
          where: { maTaiKhoan, ngayRoi: null },
          include: { taiKhoan: { select: { hoTen: true } } },
        },
        phieuBaoPhi: {
          where: { loaiPhieu: LoaiPhieu.THANH_LY },
          select: { maPhieu: true },
          take: 1,
        },
      },
    });
    if (!contract || contract.maPhong !== preContract.maPhong) {
      throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
    }
    const senderMember = contract.thanhVien[0];
    if (!senderMember) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền gửi chỉ số cho hợp đồng này.');
    }
    if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng đã thanh lý nên không thể gửi chỉ số.',
      );
    }
    if (contract.phieuBaoPhi.length > 0) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng đã có phiếu thanh lý, không thể gửi chỉ số định kỳ.',
      );
    }

    const { canDien, canNuoc } = resolveServiceMeterCapabilities(contract.dichVuHopDong);
    if (!canDien && !canNuoc) {
      throw new AppError(
        400,
        'KHONG_CO_DICH_VU_CONG_TO',
        'Hợp đồng hiện tại không sử dụng dịch vụ điện hoặc nước tính theo công tơ.',
      );
    }

    const minMonth = getContractMinMeterMonth(contract);
    if (kyThang < minMonth) {
      throw new AppError(
        400,
        'KY_CHI_SO_TRUOC_HOP_DONG',
        `Hợp đồng chỉ ghi nhận chỉ số định kỳ từ ${formatKyThangVi(minMonth)}.`,
      );
    }

    if (canDien && input.chiSoDien == null) {
      throw new AppError(400, 'THIEU_CHI_SO_DIEN', 'Vui lòng nhập chỉ số điện hiện tại.');
    }
    if (canNuoc && input.chiSoNuoc == null) {
      throw new AppError(400, 'THIEU_CHI_SO_NUOC', 'Vui lòng nhập chỉ số nước hiện tại.');
    }

    const existing = await tx.chiSoDienNuoc.findFirst({
      where: { maPhong: room.maPhong, maHopDong, kyThang },
      select: {
        maChiSo: true,
        loaiGhiNhan: true,
        trangThai: true,
        hinhAnhDien: true,
        hinhAnhNuoc: true,
      },
    });
    if (
      existing &&
      (existing.trangThai === TrangThaiDuyet.DA_DUYET ||
        existing.loaiGhiNhan !== LoaiGhiNhanChiSo.DINH_KY)
    ) {
      throw new AppError(
        409,
        'CHI_SO_KY_DA_CHOT',
        `Chỉ số ${formatKyThangVi(kyThang)} đã được Chủ trọ chốt chính thức, không thể gửi lại.`,
      );
    }

    const { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau } =
      await resolvePreviousAndNextReadingsInTx(tx, room.maPhong, kyThang, {
        ...(existing ? { excludeMaChiSo: existing.maChiSo } : {}),
        targetHopDongId: maHopDong,
        minContractMonth: minMonth,
      });

    const nextDien = canDien ? input.chiSoDien! : null;
    const nextNuoc = canNuoc ? input.chiSoNuoc! : null;
    const nextImgDien = canDien ? (input.hinhAnhDien ?? []) : [];
    const nextImgNuoc = canNuoc ? (input.hinhAnhNuoc ?? []) : [];

    assertMeterReadingsInBounds({
      nextDien,
      nextNuoc,
      chiSoDienTruoc,
      chiSoNuocTruoc,
      chiSoDienSau,
      chiSoNuocSau,
    });

    const saved = existing
      ? await (async () => {
          const removedImgs = [
            ...normalizeMeterImages(existing.hinhAnhDien),
            ...normalizeMeterImages(existing.hinhAnhNuoc),
          ].filter((p) => !nextImgDien.includes(p) && !nextImgNuoc.includes(p));
          const updated = await tx.chiSoDienNuoc.update({
            where: { maChiSo: existing.maChiSo },
            data: {
              ngayGhi: isoDateOnlyToDate(ngayGhiStr),
              chiSoDien: nextDien,
              chiSoNuoc: nextNuoc,
              hinhAnhDien: toDbMeterImages(nextImgDien),
              hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
              trangThai: TrangThaiDuyet.CHO_DUYET,
              maNguoiGui: maTaiKhoan,
              lyDoTuChoi: null,
              thoiDiemDuyet: null,
            },
            include: { nguoiGui: { select: { hoTen: true } } },
          });
          if (removedImgs.length > 0) {
            registerPostCommitHook(() => safeUnlinkUploadFiles(removedImgs));
          }
          return updated;
        })()
      : await tx.chiSoDienNuoc.create({
          data: {
            maPhong: room.maPhong,
            maHopDong,
            loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
            kyThang,
            ngayGhi: isoDateOnlyToDate(ngayGhiStr),
            chiSoDien: nextDien,
            chiSoNuoc: nextNuoc,
            hinhAnhDien: toDbMeterImages(nextImgDien),
            hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
            trangThai: TrangThaiDuyet.CHO_DUYET,
            maNguoiGui: maTaiKhoan,
          },
          include: { nguoiGui: { select: { hoTen: true } } },
        });

    const senderName = senderMember.taiKhoan?.hoTen ?? senderMember.hoTen;
    const parts: string[] = [];
    if (nextDien !== null) parts.push(`điện ${nextDien}`);
    if (nextNuoc !== null) parts.push(`nước ${nextNuoc}`);
    const phongLower = formatTenPhongDisplay(room.tenPhong, false);

    await createNotificationInTx(tx, {
      maNhaTro: room.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Khách gửi chỉ số ${phongLower} (${formatKyThangVi(kyThang)})`,
      noiDung: `${senderName} vừa gửi chỉ số ${parts.join(', ')} cho ${phongLower} (${formatKyThangVi(kyThang)}), đang chờ bạn duyệt.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: [room.chuSoHuu],
    });

    return {
      created: !existing,
      chiSo: serializeChiSoRow(saved, false),
    };
  });
}

export async function approveChiSo(
  maChiSo: number,
  maTaiKhoan: number,
  input: ApproveChiSoInput,
) {
  const chiSoRef = await prisma.chiSoDienNuoc.findUnique({
    where: { maChiSo },
    select: { maPhong: true },
  });
  if (!chiSoRef) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
  }

  return prisma.$transaction(async (tx) => {
    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; maNhaTro: number; chuSoHuu: number }>
    >`
      SELECT p.maPhong, p.tenPhong, p.maNhaTro, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${chiSoRef.maPhong}
      FOR UPDATE OF p
    `;
    const room = lockedRooms[0];
    if (!room) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (room.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền duyệt chỉ số này.');
    }

    await tx.$queryRaw`SELECT maChiSo FROM CHISODIENNUOC WHERE maChiSo = ${maChiSo} FOR UPDATE`;

    const current = await tx.chiSoDienNuoc.findUnique({ where: { maChiSo } });
    if (!current || current.maPhong !== chiSoRef.maPhong) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (current.loaiGhiNhan !== LoaiGhiNhanChiSo.DINH_KY || !current.kyThang) {
      throw new AppError(409, 'CHI_SO_KHONG_THE_DUYET', 'Chỉ được duyệt bản ghi chỉ số định kỳ.');
    }
    if (current.trangThai !== TrangThaiDuyet.CHO_DUYET) {
      throw new AppError(
        409,
        'CHI_SO_KHONG_CHO_DUYET',
        'Bản ghi chỉ số này không còn ở trạng thái chờ duyệt.',
      );
    }

    const { activeContract, hasLiquidationInvoice, canDien, canNuoc } =
      await resolveRoomMeterCapabilities(tx, current.maPhong);
    if (hasLiquidationInvoice) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng hiện tại đã có phiếu thanh lý, không thể duyệt chỉ số định kỳ.',
      );
    }
    if (
      current.maHopDong !== null &&
      (!activeContract || current.maHopDong !== activeContract.maHopDong)
    ) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THAY_DOI',
        'Hợp đồng của phòng đã thay đổi, không thể duyệt chỉ số thuộc hợp đồng cũ.',
      );
    }
    const needDien = canDien || current.chiSoDien !== null;
    const needNuoc = canNuoc || current.chiSoNuoc !== null;

    const nextDien = input.chiSoDien !== undefined ? input.chiSoDien : current.chiSoDien;
    const nextNuoc = input.chiSoNuoc !== undefined ? input.chiSoNuoc : current.chiSoNuoc;
    if (needDien && nextDien === null) {
      throw new AppError(400, 'THIEU_CHI_SO_DIEN', 'Vui lòng nhập chỉ số điện hợp lệ trước khi duyệt.');
    }
    if (needNuoc && nextNuoc === null) {
      throw new AppError(400, 'THIEU_CHI_SO_NUOC', 'Vui lòng nhập chỉ số nước hợp lệ trước khi duyệt.');
    }

    const currImgDien = normalizeMeterImages(current.hinhAnhDien);
    const currImgNuoc = normalizeMeterImages(current.hinhAnhNuoc);
    const nextImgDien = input.hinhAnhDien !== undefined ? input.hinhAnhDien : currImgDien;
    const nextImgNuoc = input.hinhAnhNuoc !== undefined ? input.hinhAnhNuoc : currImgNuoc;

    const targetHopDongId = current.maHopDong ?? activeContract?.maHopDong;
    const { chiSoDienTruoc, chiSoNuocTruoc, chiSoDienSau, chiSoNuocSau } =
      await resolvePreviousAndNextReadingsInTx(tx, current.maPhong, current.kyThang, {
        targetMaChiSo: current.maChiSo,
        excludeMaChiSo: current.maChiSo,
        ...(targetHopDongId !== undefined
          ? {
              targetHopDongId,
              ...(activeContract?.maHopDong === targetHopDongId
                ? { minContractMonth: getContractMinMeterMonth(activeContract) }
                : {}),
            }
          : {}),
      });

    assertMeterReadingsInBounds({
      nextDien,
      nextNuoc,
      chiSoDienTruoc,
      chiSoNuocTruoc,
      chiSoDienSau,
      chiSoNuocSau,
    });

    const updated = await tx.chiSoDienNuoc.update({
      where: { maChiSo },
      data: {
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        hinhAnhDien: toDbMeterImages(nextImgDien),
        hinhAnhNuoc: toDbMeterImages(nextImgNuoc),
        trangThai: TrangThaiDuyet.DA_DUYET,
        lyDoTuChoi: null,
        thoiDiemDuyet: new Date(),
      },
      include: { nguoiGui: { select: { hoTen: true } } },
    });

    const removedImgs = [...currImgDien, ...currImgNuoc].filter(
      (p) => !nextImgDien.includes(p) && !nextImgNuoc.includes(p),
    );
    if (removedImgs.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(removedImgs));
    }

    if (activeContract) {
      const members = await tx.thanhVienHopDong.findMany({
        where: { maHopDong: activeContract.maHopDong, ngayRoi: null, maTaiKhoan: { not: null } },
        select: { maTaiKhoan: true },
      });
      const recipientIds = members.map((m) => m.maTaiKhoan as number);
      if (recipientIds.length > 0) {
        const phongLower = formatTenPhongDisplay(room.tenPhong, false);
        const parts: string[] = [];
        if (nextDien !== null) parts.push(`điện ${nextDien}`);
        if (nextNuoc !== null) parts.push(`nước ${nextNuoc}`);
        await createNotificationInTx(tx, {
          maNhaTro: room.maNhaTro,
          loaiThongBao: LoaiThongBao.HOP_DONG,
          tieuDe: `Đã duyệt chỉ số ${phongLower} (${formatKyThangVi(current.kyThang)})`,
          noiDung: `Chủ trọ đã duyệt và chốt chỉ số ${parts.join(', ')} cho ${phongLower} (${formatKyThangVi(current.kyThang)}).`,
          maDoiTuong: activeContract.maHopDong,
          recipientAccountIds: recipientIds,
        });
      }
    }

    return serializeChiSoRow(updated, true);
  });
}

export async function rejectChiSo(
  maChiSo: number,
  maTaiKhoan: number,
  input: RejectChiSoInput,
) {
  const chiSoRef = await prisma.chiSoDienNuoc.findUnique({
    where: { maChiSo },
    select: { maPhong: true },
  });
  if (!chiSoRef) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
  }

  return prisma.$transaction(async (tx) => {
    const lockedRooms = await tx.$queryRaw<
      Array<{ maPhong: number; tenPhong: string; maNhaTro: number; chuSoHuu: number }>
    >`
      SELECT p.maPhong, p.tenPhong, p.maNhaTro, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${chiSoRef.maPhong}
      FOR UPDATE OF p
    `;
    const room = lockedRooms[0];
    if (!room) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (room.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền từ chối chỉ số này.');
    }

    await tx.$queryRaw`SELECT maChiSo FROM CHISODIENNUOC WHERE maChiSo = ${maChiSo} FOR UPDATE`;

    const current = await tx.chiSoDienNuoc.findUnique({ where: { maChiSo } });
    if (!current || current.maPhong !== chiSoRef.maPhong) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHI_SO', 'Không tìm thấy bản ghi chỉ số.');
    }
    if (current.loaiGhiNhan !== LoaiGhiNhanChiSo.DINH_KY || !current.kyThang) {
      throw new AppError(409, 'CHI_SO_KHONG_THE_TU_CHOI', 'Chỉ được từ chối bản ghi chỉ số định kỳ.');
    }
    if (current.trangThai !== TrangThaiDuyet.CHO_DUYET) {
      throw new AppError(
        409,
        'CHI_SO_KHONG_CHO_DUYET',
        'Bản ghi chỉ số này không còn ở trạng thái chờ duyệt.',
      );
    }

    const updated = await tx.chiSoDienNuoc.update({
      where: { maChiSo },
      data: {
        trangThai: TrangThaiDuyet.TU_CHOI,
        lyDoTuChoi: input.lyDoTuChoi,
        thoiDiemDuyet: new Date(),
      },
      include: { nguoiGui: { select: { hoTen: true } } },
    });

    const activeContract = await tx.hopDong.findFirst({
      where: { maPhong: current.maPhong, trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
      orderBy: [{ maHopDong: 'desc' }],
      select: { maHopDong: true },
    });
    if (activeContract) {
      const members = await tx.thanhVienHopDong.findMany({
        where: { maHopDong: activeContract.maHopDong, ngayRoi: null, maTaiKhoan: { not: null } },
        select: { maTaiKhoan: true },
      });
      const recipientIds = members.map((m) => m.maTaiKhoan as number);
      if (recipientIds.length > 0) {
        const phongLower = formatTenPhongDisplay(room.tenPhong, false);
        await createNotificationInTx(tx, {
          maNhaTro: room.maNhaTro,
          loaiThongBao: LoaiThongBao.HOP_DONG,
          tieuDe: `Từ chối chỉ số ${phongLower} (${formatKyThangVi(current.kyThang)})`,
          noiDung: `Chủ trọ đã từ chối chỉ số ${formatKyThangVi(current.kyThang)} bạn gửi cho ${phongLower}. Lý do: ${input.lyDoTuChoi}. Bạn có thể kiểm tra và gửi lại.`,
          maDoiTuong: activeContract.maHopDong,
          recipientAccountIds: recipientIds,
        });
      }
    }

    return serializeChiSoRow(updated, false);
  });
}
