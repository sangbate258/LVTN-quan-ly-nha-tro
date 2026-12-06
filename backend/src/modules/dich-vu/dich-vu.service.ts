import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma, type DichVu } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { inferLineLoaiDichVu } from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type { UpdateDichVuInput } from './dich-vu.validation.js';

export interface DichVuRoomRefDto {
  maPhong: number;
  maHopDong: number;
  tenPhong: string;
  khuDay: string;
}

export interface DichVuDto {
  maDichVu: number;
  maNhaTro: number;
  tenDichVu: string;
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
  donViTinh: string;
  donGia: number;
  trangThai: TrangThaiDichVu;
  coTheXoa: boolean;
  soHopDongDangApDung: number;
  danhSachPhongDangApDung: DichVuRoomRefDto[];
  soPhieuNhapLienQuan: number;
  phongThieuChiSoBanDau?: string[];
}

export interface ActiveRoomOptionDto {
  maPhong: number;
  maHopDong: number;
  tenPhong: string;
  khuDay: string;
  nguoiDungTen: string | null;
  soThanhVien: number;
  dangLapThanhLy: boolean;
  coChiSoDienBanDau: boolean;
  coChiSoNuocBanDau: boolean;
}

const LOAI_SORT_ORDER: Record<LoaiDichVu, number> = {
  [LoaiDichVu.DIEN]: 0,
  [LoaiDichVu.NUOC]: 1,
  [LoaiDichVu.KHAC]: 2,
};

function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

function normalizeUnitForDb(
  loaiDichVu: LoaiDichVu,
  cachTinh: CachTinhDichVu,
  donViTinh: string,
): string {
  if (
    loaiDichVu === LoaiDichVu.NUOC &&
    cachTinh === CachTinhDichVu.THEO_CHI_SO &&
    donViTinh.trim().toLowerCase() === 'm3'
  ) {
    return 'm³';
  }
  return donViTinh.trim();
}

function serializeDichVu(
  dv: DichVu,
  meta: {
    danhSachPhongDangApDung: DichVuRoomRefDto[];
    soPhieuNhapLienQuan: number;
  },
  phongThieuChiSoBanDau?: string[],
): DichVuDto {
  return {
    maDichVu: dv.maDichVu,
    maNhaTro: dv.maNhaTro,
    tenDichVu: dv.tenDichVu,
    loaiDichVu: dv.loaiDichVu as LoaiDichVu,
    cachTinh: dv.cachTinh as CachTinhDichVu,
    donViTinh: dv.donViTinh,
    donGia: toVnd(dv.donGia),
    trangThai: dv.trangThai as TrangThaiDichVu,
    coTheXoa: true,
    soHopDongDangApDung: meta.danhSachPhongDangApDung.length,
    danhSachPhongDangApDung: meta.danhSachPhongDangApDung,
    soPhieuNhapLienQuan: meta.soPhieuNhapLienQuan,
    ...(phongThieuChiSoBanDau && phongThieuChiSoBanDau.length > 0
      ? { phongThieuChiSoBanDau }
      : {}),
  };
}

async function loadDichVuMetaMap(
  maDichVuList: number[],
  db: DbClient = prisma,
): Promise<
  Map<number, { danhSachPhongDangApDung: DichVuRoomRefDto[]; soPhieuNhapLienQuan: number }>
> {
  const map = new Map<
    number,
    { danhSachPhongDangApDung: DichVuRoomRefDto[]; soPhieuNhapLienQuan: number }
  >();
  if (maDichVuList.length === 0) return map;

  for (const id of maDichVuList) {
    map.set(id, { danhSachPhongDangApDung: [], soPhieuNhapLienQuan: 0 });
  }

  const [activeLinks, draftInvoicePairs] = await Promise.all([
    db.dichVuHopDong.findMany({
      where: {
        maDichVu: { in: maDichVuList },
        hopDong: { trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
      },
      select: {
        maDichVu: true,
        maHopDong: true,
        hopDong: {
          select: {
            phong: { select: { maPhong: true, tenPhong: true, khuDay: true } },
          },
        },
      },
    }),
    db.chiTietPhieu.findMany({
      where: {
        maDichVu: { in: maDichVuList },
        phieuBaoPhi: { trangThai: TrangThaiPhieuBaoPhi.NHAP },
      },
      select: { maDichVu: true, maPhieu: true },
      distinct: ['maDichVu', 'maPhieu'],
    }),
  ]);

  for (const link of activeLinks) {
    const entry = map.get(link.maDichVu);
    if (entry) {
      entry.danhSachPhongDangApDung.push({
        maPhong: link.hopDong.phong.maPhong,
        maHopDong: link.maHopDong,
        tenPhong: link.hopDong.phong.tenPhong,
        khuDay: link.hopDong.phong.khuDay,
      });
    }
  }

  for (const entry of map.values()) {
    entry.danhSachPhongDangApDung.sort((a, b) => compareNatural(a.tenPhong, b.tenPhong));
  }

  for (const row of draftInvoicePairs) {
    if (row.maDichVu !== null) {
      const entry = map.get(row.maDichVu);
      if (entry) entry.soPhieuNhapLienQuan += 1;
    }
  }

  return map;
}

async function getSingleDichVuMeta(maDichVu: number, db: DbClient) {
  const map = await loadDichVuMetaMap([maDichVu], db);
  return map.get(maDichVu) ?? { danhSachPhongDangApDung: [], soPhieuNhapLienQuan: 0 };
}

async function loadActiveRoomOptions(
  maNhaTro: number,
  db: DbClient = prisma,
): Promise<ActiveRoomOptionDto[]> {
  const contracts = await db.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      phong: { maNhaTro },
    },
    select: {
      maHopDong: true,
      maPhong: true,
      phong: { select: { tenPhong: true, khuDay: true } },
      thanhVien: {
        where: { ngayRoi: null },
        select: { hoTen: true, laNguoiDungTen: true },
      },
      phieuBaoPhi: {
        where: { loaiPhieu: LoaiPhieu.THANH_LY },
        select: { maPhieu: true },
        take: 1,
      },
      chiSoDienNuoc: {
        where: { loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU },
        select: { chiSoDien: true, chiSoNuoc: true },
        orderBy: [{ maChiSo: 'desc' }],
        take: 1,
      },
    },
  });

  if (contracts.length === 0) return [];

  const contractIds = contracts.map((c) => c.maHopDong);
  const issuedMeterLines = await db.chiTietPhieu.findMany({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoMoi: { not: null },
      phieuBaoPhi: {
        maHopDong: { in: contractIds },
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
    },
    select: {
      noiDung: true,
      chiSoMoi: true,
      phieuBaoPhi: { select: { maHopDong: true } },
      dichVu: { select: { loaiDichVu: true } },
      chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
    },
  });

  const issuedDienContracts = new Set<number>();
  const issuedNuocContracts = new Set<number>();
  for (const line of issuedMeterLines) {
    const inferred = inferLineLoaiDichVu(line);
    if (inferred === LoaiDichVu.DIEN) issuedDienContracts.add(line.phieuBaoPhi.maHopDong);
    if (inferred === LoaiDichVu.NUOC) issuedNuocContracts.add(line.phieuBaoPhi.maHopDong);
  }

  return contracts
    .map((hd): ActiveRoomOptionDto => {
      const banDau = hd.chiSoDienNuoc[0];
      const signer = hd.thanhVien.find((tv) => tv.laNguoiDungTen) ?? hd.thanhVien[0];
      return {
        maPhong: hd.maPhong,
        maHopDong: hd.maHopDong,
        tenPhong: hd.phong.tenPhong,
        khuDay: hd.phong.khuDay,
        nguoiDungTen: signer?.hoTen ?? null,
        soThanhVien: hd.thanhVien.length,
        dangLapThanhLy: hd.phieuBaoPhi.length > 0,
        coChiSoDienBanDau:
          banDau?.chiSoDien !== null && banDau?.chiSoDien !== undefined
            ? true
            : issuedDienContracts.has(hd.maHopDong),
        coChiSoNuocBanDau:
          banDau?.chiSoNuoc !== null && banDau?.chiSoNuoc !== undefined
            ? true
            : issuedNuocContracts.has(hd.maHopDong),
      };
    })
    .sort((a, b) => compareNatural(a.tenPhong, b.tenPhong));
}

async function assertUniqueDichVuNameInTx(
  tx: DbClient,
  maNhaTro: number,
  targetName: string,
  excludeMaDichVu?: number,
): Promise<void> {
  const dup = await tx.dichVu.findFirst({
    where: {
      maNhaTro,
      tenDichVu: targetName,
      ...(excludeMaDichVu !== undefined ? { maDichVu: { not: excludeMaDichVu } } : {}),
    },
    select: { maDichVu: true, tenDichVu: true, trangThai: true },
  });
  if (!dup) return;

  if (dup.trangThai === TrangThaiDichVu.NGUNG) {
    throw new AppError(
      409,
      'TEN_DICH_VU_DA_TON_TAI',
      `Dịch vụ "${dup.tenDichVu}" đang ở mục Ngừng sử dụng. Bạn có thể bấm "Dùng lại" hoặc "Xóa" dịch vụ cũ đó trước.`,
    );
  }

  throw new AppError(
    409,
    'TEN_DICH_VU_DA_TON_TAI',
    `Dịch vụ "${targetName}" đã tồn tại trong nhà trọ.`,
  );
}

async function assertSingleActiveUtilitiesInTx(
  tx: DbClient,
  maNhaTro: number,
  loaiDichVu: LoaiDichVu,
  excludeMaDichVu?: number,
): Promise<void> {
  if (loaiDichVu === LoaiDichVu.DIEN) {
    const activeDien = await tx.dichVu.findFirst({
      where: {
        maNhaTro,
        loaiDichVu: LoaiDichVu.DIEN,
        trangThai: TrangThaiDichVu.DANG_DUNG,
        ...(excludeMaDichVu !== undefined ? { maDichVu: { not: excludeMaDichVu } } : {}),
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
  } else if (loaiDichVu === LoaiDichVu.NUOC) {
    const activeNuoc = await tx.dichVu.findFirst({
      where: {
        maNhaTro,
        loaiDichVu: LoaiDichVu.NUOC,
        trangThai: TrangThaiDichVu.DANG_DUNG,
        ...(excludeMaDichVu !== undefined ? { maDichVu: { not: excludeMaDichVu } } : {}),
      },
      select: { maDichVu: true },
    });
    if (activeNuoc) {
      throw new AppError(
        409,
        'DA_CO_DICH_VU_NUOC',
        'Mỗi nhà trọ chỉ được có tối đa một dịch vụ nước đang dùng.',
      );
    }
  }
}

function formatAuditServiceList(
  items: Array<{ maDichVu: number; soSuat: number; dichVu: { tenDichVu: string } }>,
) {
  return [...items]
    .sort((a, b) => a.maDichVu - b.maDichVu)
    .map((item) => ({
      maDichVu: item.maDichVu,
      tenDichVu: item.dichVu.tenDichVu,
      soSuat: item.soSuat,
    }));
}

async function computeMissingInitialMeterRoomsInTx(
  tx: DbClient,
  service: DichVu,
  activeContractIds: number[],
): Promise<string[]> {
  if (service.cachTinh !== CachTinhDichVu.THEO_CHI_SO || activeContractIds.length === 0) {
    return [];
  }
  const loai = service.loaiDichVu as LoaiDichVu;
  if (loai !== LoaiDichVu.DIEN && loai !== LoaiDichVu.NUOC) {
    return [];
  }
  const options = await loadActiveRoomOptions(service.maNhaTro, tx);
  const selectedSet = new Set(activeContractIds);
  return options
    .filter(
      (opt) =>
        selectedSet.has(opt.maHopDong) &&
        (loai === LoaiDichVu.DIEN ? !opt.coChiSoDienBanDau : !opt.coChiSoNuocBanDau),
    )
    .map((opt) => formatTenPhongDisplay(opt.tenPhong, true));
}

async function syncServiceContractsInTx(
  tx: DbClient,
  service: DichVu,
  maTaiKhoan: number,
  requestedHopDongIds: number[],
  removedLabel?: string,
): Promise<string[]> {
  const uniqueTargetIds = Array.from(new Set(requestedHopDongIds));

  if (uniqueTargetIds.length > 0) {
    const validTargets = await tx.hopDong.findMany({
      where: {
        maHopDong: { in: uniqueTargetIds },
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        phong: { maNhaTro: service.maNhaTro },
      },
      select: { maHopDong: true },
    });
    if (validTargets.length !== uniqueTargetIds.length) {
      throw new AppError(
        400,
        'HOP_DONG_KHONG_HOP_LE',
        'Có hợp đồng không thuộc nhà trọ hoặc không còn hiệu lực.',
      );
    }
  }

  const currentLinks = await tx.dichVuHopDong.findMany({
    where: {
      maDichVu: service.maDichVu,
      hopDong: { trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
    },
    select: { maHopDong: true },
  });

  const currentIdSet = new Set(currentLinks.map((l) => l.maHopDong));
  const targetIdSet = new Set(uniqueTargetIds);

  const toAddIds = uniqueTargetIds.filter((id) => !currentIdSet.has(id));
  const toRemoveIds = Array.from(currentIdSet).filter((id) => !targetIdSet.has(id));
  const affectedIds = [...toAddIds, ...toRemoveIds];

  if (affectedIds.length > 0) {
    const contracts = await tx.hopDong.findMany({
      where: { maHopDong: { in: affectedIds } },
      include: {
        phong: { select: { maNhaTro: true, tenPhong: true } },
        thanhVien: {
          where: { ngayRoi: null },
          select: { maTaiKhoan: true },
        },
        phieuBaoPhi: {
          where: { loaiPhieu: LoaiPhieu.THANH_LY },
          select: { maPhieu: true },
          take: 1,
        },
        dichVuHopDong: {
          include: { dichVu: true },
          orderBy: { maDichVu: 'asc' },
        },
      },
    });

    const contractById = new Map(contracts.map((c) => [c.maHopDong, c]));
    const loai = service.loaiDichVu as LoaiDichVu;
    const isSingleUtility = loai === LoaiDichVu.DIEN || loai === LoaiDichVu.NUOC;

    for (const id of affectedIds) {
      const hd = contractById.get(id);
      if (!hd) continue;
      if (hd.phieuBaoPhi.length > 0) {
        throw new AppError(
          409,
          'DA_CO_PHIEU_THANH_LY',
          `Hợp đồng ${formatTenPhongDisplay(hd.phong.tenPhong, false)} đang có phiếu thanh lý, không thể thay đổi dịch vụ áp dụng.`,
        );
      }
    }

    for (const maHopDong of toAddIds) {
      const hd = contractById.get(maHopDong);
      if (!hd) continue;

      const beforeServices = formatAuditServiceList(hd.dichVuHopDong);
      const conflictIds = isSingleUtility
        ? hd.dichVuHopDong
            .filter(
              (item) =>
                item.maDichVu !== service.maDichVu &&
                item.dichVu.loaiDichVu === service.loaiDichVu,
            )
            .map((item) => item.maDichVu)
        : [];

      if (conflictIds.length > 0) {
        await tx.dichVuHopDong.deleteMany({
          where: { maHopDong, maDichVu: { in: conflictIds } },
        });
      }

      const defaultSoSuat =
        loai === LoaiDichVu.NUOC && service.cachTinh === CachTinhDichVu.THEO_SO_SUAT
          ? Math.max(1, hd.thanhVien.length)
          : 1;

      await tx.dichVuHopDong.create({
        data: {
          maHopDong,
          maDichVu: service.maDichVu,
          soSuat: defaultSoSuat,
        },
      });

      const afterRows = [
        ...hd.dichVuHopDong.filter((item) => !conflictIds.includes(item.maDichVu)),
        {
          maDichVu: service.maDichVu,
          soSuat: defaultSoSuat,
          dichVu: { tenDichVu: service.tenDichVu },
        },
      ];
      const afterServices = formatAuditServiceList(afterRows);

      const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
      await tx.nhatKyThayDoi.create({
        data: {
          maTaiKhoan,
          loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
          maDoiTuong: maHopDong,
          duLieuTruoc: { dichVu: beforeServices },
          duLieuSau: { dichVu: afterServices },
          lyDo: `Áp dụng dịch vụ "${service.tenDichVu}"`,
        },
      });

      const recipientIds = hd.thanhVien
        .filter((tv) => tv.maTaiKhoan !== null)
        .map((tv) => tv.maTaiKhoan as number);

      await createNotificationInTx(tx, {
        maNhaTro: service.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `Cập nhật dịch vụ ${phongLower}`,
        noiDung: `Chủ trọ vừa áp dụng dịch vụ "${service.tenDichVu}" cho ${phongLower}. Thay đổi áp dụng từ các phiếu báo phí lập sau.`,
        maDoiTuong: maHopDong,
        recipientAccountIds: recipientIds,
      });
    }

    for (const maHopDong of toRemoveIds) {
      const hd = contractById.get(maHopDong);
      if (!hd) continue;

      const beforeServices = formatAuditServiceList(hd.dichVuHopDong);
      await tx.dichVuHopDong.delete({
        where: { maHopDong_maDichVu: { maHopDong, maDichVu: service.maDichVu } },
      });

      const afterServices = formatAuditServiceList(
        hd.dichVuHopDong.filter((item) => item.maDichVu !== service.maDichVu),
      );

      const labelToDisplay = removedLabel ?? service.tenDichVu;
      const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
      await tx.nhatKyThayDoi.create({
        data: {
          maTaiKhoan,
          loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
          maDoiTuong: maHopDong,
          duLieuTruoc: { dichVu: beforeServices },
          duLieuSau: { dichVu: afterServices },
          lyDo: `Ngừng áp dụng dịch vụ "${labelToDisplay}"`,
        },
      });

      const recipientIds = hd.thanhVien
        .filter((tv) => tv.maTaiKhoan !== null)
        .map((tv) => tv.maTaiKhoan as number);

      await createNotificationInTx(tx, {
        maNhaTro: service.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `Cập nhật dịch vụ ${phongLower}`,
        noiDung: `Chủ trọ vừa ngừng áp dụng dịch vụ "${labelToDisplay}" trên hợp đồng ${phongLower}. Thay đổi áp dụng từ các phiếu báo phí lập sau.`,
        maDoiTuong: maHopDong,
        recipientAccountIds: recipientIds,
      });
    }
  }

  return computeMissingInitialMeterRoomsInTx(tx, service, uniqueTargetIds);
}

function replaceDraftLineNamePrefix(noiDung: string, oldTen: string, nextTen: string): string {
  if (noiDung === oldTen) {
    return nextTen.slice(0, 255);
  }
  if (
    noiDung.startsWith(`${oldTen} - `) ||
    noiDung.startsWith(`${oldTen} (`) ||
    noiDung.startsWith(`${oldTen}:`)
  ) {
    return `${nextTen}${noiDung.slice(oldTen.length)}`.slice(0, 255);
  }
  return noiDung;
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
  return compareNatural(a.tenDichVu, b.tenDichVu);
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

  const [rows, phongDangThue] = await Promise.all([
    prisma.dichVu.findMany({
      where: {
        maNhaTro,
        ...(query.trangThai ? { trangThai: query.trangThai } : {}),
      },
    }),
    loadActiveRoomOptions(maNhaTro),
  ]);

  const sorted = rows.sort(compareDichVu);
  const metaMap = await loadDichVuMetaMap(sorted.map((r) => r.maDichVu));

  return {
    danhSach: sorted.map((row) =>
      serializeDichVu(
        row,
        metaMap.get(row.maDichVu) ?? { danhSachPhongDangApDung: [], soPhieuNhapLienQuan: 0 },
      ),
    ),
    phongDangThue,
  };
}

export async function createDichVu(
  maNhaTro: number,
  maTaiKhoan: number,
  input: {
    tenDichVu?: string;
    loaiDichVu: LoaiDichVu;
    cachTinh: CachTinhDichVu;
    donViTinh: string;
    donGia: number;
    apDungMaHopDong?: number[];
  },
): Promise<DichVuDto> {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const tenDichVu =
    input.tenDichVu?.trim() ||
    (input.loaiDichVu === LoaiDichVu.DIEN ? 'Điện' : 'Nước');
  const donViTinh = normalizeUnitForDb(input.loaiDichVu, input.cachTinh, input.donViTinh);

  try {
    return await prisma.$transaction(async (tx) => {
      // Khóa dòng nhà trọ để bảo vệ ràng buộc tối đa 1 DIEN và 1 NUOC đang dùng (quy tắc 3A)
      await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${maNhaTro} FOR UPDATE`;

      await assertSingleActiveUtilitiesInTx(tx, maNhaTro, input.loaiDichVu);
      await assertUniqueDichVuNameInTx(tx, maNhaTro, tenDichVu);

      const created = await tx.dichVu.create({
        data: {
          maNhaTro,
          tenDichVu,
          loaiDichVu: input.loaiDichVu,
          cachTinh: input.cachTinh,
          donViTinh,
          donGia: input.donGia,
          trangThai: TrangThaiDichVu.DANG_DUNG,
        },
      });

      let missingInitialMeterRooms: string[] = [];
      if (input.apDungMaHopDong && input.apDungMaHopDong.length > 0) {
        missingInitialMeterRooms = await syncServiceContractsInTx(
          tx,
          created,
          maTaiKhoan,
          input.apDungMaHopDong,
        );
      }

      const meta = await getSingleDichVuMeta(created.maDichVu, tx);
      return serializeDichVu(created, meta, missingInitialMeterRooms);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TEN_DICH_VU_DA_TON_TAI',
        `Dịch vụ "${tenDichVu}" đã tồn tại trong nhà trọ.`,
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
        'Dịch vụ đã ngừng sử dụng, hãy bấm "Dùng lại" trước khi cập nhật đơn giá.',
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
        'Dịch vụ đã ngừng sử dụng, hãy bấm "Dùng lại" trước khi cập nhật đơn giá.',
      );
    }

    const updated = await tx.dichVu.findUniqueOrThrow({ where: { maDichVu } });
    const meta = await getSingleDichVuMeta(maDichVu, tx);
    return serializeDichVu(updated, meta);
  });
}

export async function updateDichVu(
  maDichVu: number,
  maTaiKhoan: number,
  input: UpdateDichVuInput,
): Promise<DichVuDto> {
  try {
    return await prisma.$transaction(async (tx) => {
      const current = await assertDichVuOwnership(maDichVu, maTaiKhoan, tx);
      await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${current.maNhaTro} FOR UPDATE`;

      if (current.trangThai === TrangThaiDichVu.NGUNG) {
        throw new AppError(
          409,
          'DICH_VU_DA_NGUNG',
          'Dịch vụ đang ngừng sử dụng. Hãy bấm "Dùng lại" trước khi chỉnh sửa.',
        );
      }

      const loaiDichVu = current.loaiDichVu as LoaiDichVu;
      const nextCachTinh = (input.cachTinh ?? current.cachTinh) as CachTinhDichVu;

      if (loaiDichVu === LoaiDichVu.DIEN && nextCachTinh !== CachTinhDichVu.THEO_CHI_SO) {
        throw new AppError(
          400,
          'CACH_TINH_KHONG_HOP_LE',
          'Dịch vụ điện chỉ áp dụng cách tính theo chỉ số công tơ.',
        );
      }
      if (loaiDichVu === LoaiDichVu.KHAC && nextCachTinh === CachTinhDichVu.THEO_CHI_SO) {
        throw new AppError(
          400,
          'CACH_TINH_KHONG_HOP_LE',
          'Cách tính theo chỉ số công tơ chỉ áp dụng cho điện và nước.',
        );
      }

      const nextTen = input.tenDichVu !== undefined ? input.tenDichVu : current.tenDichVu;

      if (nextTen !== current.tenDichVu) {
        await assertUniqueDichVuNameInTx(tx, current.maNhaTro, nextTen, maDichVu);
      }

      const nextDonVi =
        input.donViTinh !== undefined
          ? normalizeUnitForDb(loaiDichVu, nextCachTinh, input.donViTinh)
          : current.donViTinh;

      const updated = await tx.dichVu.update({
        where: { maDichVu },
        data: {
          tenDichVu: nextTen,
          cachTinh: nextCachTinh,
          donViTinh: nextDonVi,
          ...(input.donGia !== undefined ? { donGia: input.donGia } : {}),
        },
      });

      // Đồng bộ tên mới trên các phiếu báo phí Nháp; phiếu đã phát hành giữ nguyên lịch sử bất biến.
      if (nextTen !== current.tenDichVu) {
        const draftLines = await tx.chiTietPhieu.findMany({
          where: {
            maDichVu,
            phieuBaoPhi: { trangThai: TrangThaiPhieuBaoPhi.NHAP },
          },
          select: { maChiTiet: true, noiDung: true },
        });
        for (const line of draftLines) {
          const nextNoiDung = replaceDraftLineNamePrefix(line.noiDung, current.tenDichVu, nextTen);
          if (nextNoiDung !== line.noiDung) {
            await tx.chiTietPhieu.update({
              where: { maChiTiet: line.maChiTiet },
              data: { noiDung: nextNoiDung },
            });
          }
        }
      }

      let missingInitialMeterRooms: string[] = [];
      if (input.apDungMaHopDong !== undefined) {
        missingInitialMeterRooms = await syncServiceContractsInTx(
          tx,
          updated,
          maTaiKhoan,
          input.apDungMaHopDong,
          current.tenDichVu,
        );
      } else if (
        nextCachTinh === CachTinhDichVu.THEO_CHI_SO &&
        current.cachTinh !== CachTinhDichVu.THEO_CHI_SO
      ) {
        const currentMeta = await getSingleDichVuMeta(maDichVu, tx);
        missingInitialMeterRooms = await computeMissingInitialMeterRoomsInTx(
          tx,
          updated,
          currentMeta.danhSachPhongDangApDung.map((r) => r.maHopDong),
        );
      }

      const meta = await getSingleDichVuMeta(maDichVu, tx);
      return serializeDichVu(updated, meta, missingInitialMeterRooms);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'TEN_DICH_VU_DA_TON_TAI',
        'Tên dịch vụ đã tồn tại trong nhà trọ.',
      );
    }
    throw error;
  }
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
    const meta = await getSingleDichVuMeta(maDichVu, tx);
    return serializeDichVu(updated, meta);
  });
}

export async function moLaiDichVu(maDichVu: number, maTaiKhoan: number): Promise<DichVuDto> {
  return prisma.$transaction(async (tx) => {
    const current = await assertDichVuOwnership(maDichVu, maTaiKhoan, tx);
    await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${current.maNhaTro} FOR UPDATE`;

    if (current.trangThai === TrangThaiDichVu.DANG_DUNG) {
      throw new AppError(409, 'DICH_VU_DANG_DUNG', 'Dịch vụ này hiện đã ở trạng thái đang dùng.');
    }

    const loai = current.loaiDichVu as LoaiDichVu;
    if (loai === LoaiDichVu.DIEN) {
      const activeDien = await tx.dichVu.findFirst({
        where: {
          maNhaTro: current.maNhaTro,
          loaiDichVu: LoaiDichVu.DIEN,
          trangThai: TrangThaiDichVu.DANG_DUNG,
          maDichVu: { not: maDichVu },
        },
        select: { tenDichVu: true },
      });
      if (activeDien) {
        throw new AppError(
          409,
          'DA_CO_DICH_VU_DIEN',
          `Nhà trọ đang có dịch vụ Điện ("${activeDien.tenDichVu}") đang dùng. Bạn hãy sửa trực tiếp dịch vụ đó hoặc Tạm ngừng/Xóa trước khi bật lại bản này.`,
        );
      }
    } else if (loai === LoaiDichVu.NUOC) {
      const activeNuoc = await tx.dichVu.findFirst({
        where: {
          maNhaTro: current.maNhaTro,
          loaiDichVu: LoaiDichVu.NUOC,
          trangThai: TrangThaiDichVu.DANG_DUNG,
          maDichVu: { not: maDichVu },
        },
        select: { tenDichVu: true },
      });
      if (activeNuoc) {
        throw new AppError(
          409,
          'DA_CO_DICH_VU_NUOC',
          `Nhà trọ đang có dịch vụ Nước ("${activeNuoc.tenDichVu}") đang dùng. Bạn hãy sửa trực tiếp dịch vụ đó hoặc Tạm ngừng/Xóa trước khi bật lại bản này.`,
        );
      }
    }

    const updated = await tx.dichVu.update({
      where: { maDichVu },
      data: { trangThai: TrangThaiDichVu.DANG_DUNG },
    });
    const meta = await getSingleDichVuMeta(maDichVu, tx);
    return serializeDichVu(updated, meta);
  });
}

export async function deleteDichVu(
  maDichVu: number,
  maTaiKhoan: number,
): Promise<{ ok: true; maDichVu: number; soHopDongDaGo: number }> {
  return prisma.$transaction(async (tx) => {
    const current = await assertDichVuOwnership(maDichVu, maTaiKhoan, tx);
    await tx.$queryRaw`SELECT maNhaTro FROM NHATRO WHERE maNhaTro = ${current.maNhaTro} FOR UPDATE`;

    const activeLinks = await tx.dichVuHopDong.findMany({
      where: {
        maDichVu,
        hopDong: { trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
      },
      include: {
        hopDong: {
          include: {
            phong: { select: { maNhaTro: true, tenPhong: true } },
            thanhVien: {
              where: { ngayRoi: null },
              select: { maTaiKhoan: true },
            },
            dichVuHopDong: {
              include: { dichVu: true },
              orderBy: { maDichVu: 'asc' },
            },
          },
        },
      },
    });

    for (const link of activeLinks) {
      const hd = link.hopDong;
      const beforeServices = formatAuditServiceList(hd.dichVuHopDong);
      const afterServices = formatAuditServiceList(
        hd.dichVuHopDong.filter((item) => item.maDichVu !== maDichVu),
      );
      const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);

      await tx.nhatKyThayDoi.create({
        data: {
          maTaiKhoan,
          loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
          maDoiTuong: hd.maHopDong,
          duLieuTruoc: { dichVu: beforeServices },
          duLieuSau: { dichVu: afterServices },
          lyDo: `Xóa dịch vụ "${current.tenDichVu}"`,
        },
      });

      const recipientIds = hd.thanhVien
        .filter((tv) => tv.maTaiKhoan !== null)
        .map((tv) => tv.maTaiKhoan as number);

      await createNotificationInTx(tx, {
        maNhaTro: current.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `Ngừng dịch vụ "${current.tenDichVu}"`,
        noiDung: `Chủ trọ đã xóa dịch vụ "${current.tenDichVu}" khỏi ${phongLower}. Dịch vụ này sẽ không tính vào các phiếu báo phí lập sau.`,
        maDoiTuong: hd.maHopDong,
        recipientAccountIds: recipientIds,
      });
    }

    await tx.dichVuHopDong.deleteMany({ where: { maDichVu } });
    // Giữ nguyên noiDung, donGia, soTien, chỉ số trên CHITIETPHIEU cũ để bảo toàn lịch sử hóa đơn.
    await tx.chiTietPhieu.updateMany({
      where: { maDichVu },
      data: { maDichVu: null },
    });
    await tx.dichVu.delete({ where: { maDichVu } });

    return { ok: true as const, maDichVu, soHopDongDaGo: activeLinks.length };
  });
}
