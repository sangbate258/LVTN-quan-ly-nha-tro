import {
  BenChiuChiPhi,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiDuyet,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  TrangThaiThanhToan,
  formatMaThamChieu,
} from '@lvtn/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import {
  addMonthsKyThang,
  dateToIsoDateOnly,
  dayOfMonthDateOnly,
  daysInMonthKyThang,
  formatKyThangVi,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd, formatVndPlain } from '../../lib/money.js';
import type { DbClient } from '../../lib/prisma.js';
import {
  getContractMinMeterMonth,
  selectContractMeterSegment,
} from '../chi-so/chi-so.service.js';

export function isExistingTenantInitialSkipMonth(
  startMonth: string,
  entryMonth: string,
  kyThang: string,
): boolean {
  return startMonth < entryMonth && kyThang <= entryMonth;
}

export function checkContractBillingPeriodEligibility(
  hd: { ngayBatDau: Date; ngayTao: Date; ngayChamDut: Date | null },
  kyThang: string,
  options?: { skipOnboardingMonth?: boolean },
): null | {
  statusCode: 400 | 409;
  code:
    | 'KY_PHIEU_TRUOC_BAT_DAU'
    | 'KY_PHIEU_TRUOC_THANG_NHAP'
    | 'KY_PHIEU_SAU_NGAY_CHAM_DUT';
  message: string;
} {
  const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
  if (kyThang < startMonth) {
    return {
      statusCode: 400,
      code: 'KY_PHIEU_TRUOC_BAT_DAU',
      message: `Không thể lập phiếu cho ${formatKyThangVi(kyThang)} vì hợp đồng bắt đầu từ ${formatKyThangVi(startMonth)}.`,
    };
  }
  const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
  if (
    options?.skipOnboardingMonth
      ? isExistingTenantInitialSkipMonth(startMonth, entryMonth, kyThang)
      : startMonth < entryMonth && kyThang < entryMonth
  ) {
    return {
      statusCode: 400,
      code: 'KY_PHIEU_TRUOC_THANG_NHAP',
      message: options?.skipOnboardingMonth
        ? `Hợp đồng bắt đầu trước khi dùng ứng dụng (${formatKyThangVi(startMonth)}), phiếu đầu tiên bắt đầu từ tháng sau tháng nhập.`
        : `Hợp đồng bắt đầu trước khi dùng ứng dụng (${formatKyThangVi(startMonth)}), chỉ được lập phiếu từ tháng nhập liệu (${formatKyThangVi(entryMonth)}) trở đi.`,
    };
  }
  if (hd.ngayChamDut !== null) {
    const checkoutMonth = dateToIsoDateOnly(hd.ngayChamDut).slice(0, 7);
    if (kyThang > checkoutMonth) {
      return {
        statusCode: 409,
        code: 'KY_PHIEU_SAU_NGAY_CHAM_DUT',
        message: `Hợp đồng đã ghi nhận ngày chấm dứt đến ${formatKyThangVi(checkoutMonth)}, không thể lập phiếu định kỳ cho kỳ sau đó.`,
      };
    }
  }
  return null;
}

/** Quy ước triển khai §6: chia theo số ngày thực tế của tháng (28/29/30/31), làm tròn đến 1.000đ và không vượt giá thuê tháng. */
export function computeProratedRentAmount(
  soNgay: number,
  giaThue: number,
  daysInMonth: number,
): number {
  const raw = Math.round((soNgay * giaThue) / daysInMonth / 1000) * 1000;
  return Math.min(giaThue, raw);
}

export function computeRoomRentLine(
  ngayBatDauIso: string,
  kyThang: string,
  giaThue: number,
): { noiDung: string; donGia: number; soTien: number } {
  const startMonth = ngayBatDauIso.slice(0, 7);
  const startDay = dayOfMonthDateOnly(ngayBatDauIso);

  if (startMonth === kyThang && startDay > 1) {
    const daysInMonth = daysInMonthKyThang(kyThang);
    const soNgay = daysInMonth - startDay + 1;
    const amount = computeProratedRentAmount(soNgay, giaThue, daysInMonth);
    return {
      noiDung: `Tiền phòng kỳ lẻ (${soNgay} ngày × ${formatVndPlain(giaThue)} / ${daysInMonth})`,
      donGia: amount,
      soTien: amount,
    };
  }

  return {
    noiDung: `Tiền phòng tháng ${kyThang.slice(5, 7)}/${kyThang.slice(0, 4)}`,
    donGia: giaThue,
    soTien: giaThue,
  };
}

/** Suy luận loại dịch vụ công tơ kể cả khi bản ghi DichVu đã bị xóa (maDichVu = null). */
export function inferLineLoaiDichVu(line: {
  noiDung: string;
  chiSoMoi: number | null;
  dichVu: { loaiDichVu: string } | null;
  chiSoDienNuoc?: { chiSoDien: number | null; chiSoNuoc: number | null } | null;
}): LoaiDichVu | null {
  if (line.dichVu?.loaiDichVu) {
    return line.dichVu.loaiDichVu as LoaiDichVu;
  }

  const cs = line.chiSoDienNuoc;
  if (cs && line.chiSoMoi !== null) {
    const dienMatch = cs.chiSoDien === line.chiSoMoi;
    const nuocMatch = cs.chiSoNuoc === line.chiSoMoi;
    if (dienMatch && !nuocMatch) return LoaiDichVu.DIEN;
    if (nuocMatch && !dienMatch) return LoaiDichVu.NUOC;
  }

  const trimmed = line.noiDung.trim();
  if (/^điện(?:\s|-|\(|$)/i.test(trimmed) || /\btiền điện\b/i.test(trimmed)) {
    return LoaiDichVu.DIEN;
  }
  if (/^nước(?:\s|-|\(|$)/i.test(trimmed) || /\btiền nước\b/i.test(trimmed)) {
    return LoaiDichVu.NUOC;
  }

  if (cs) {
    if (cs.chiSoDien !== null && cs.chiSoNuoc === null) return LoaiDichVu.DIEN;
    if (cs.chiSoNuoc !== null && cs.chiSoDien === null) return LoaiDichVu.NUOC;
  }

  return null;
}

/** Chỉ coi là dòng công tơ khi có dấu hiệu công tơ (giữ nguyên phiếu nháp cũ khi dịch vụ đổi cách tính). */
export function isMeteredInvoiceLine(line: {
  loaiKhoan: string;
  maChiSo: number | null;
  chiSoCu: number | null;
  chiSoMoi: number | null;
  noiDung: string;
  dichVu: { cachTinh: string } | null;
}): boolean {
  if (line.loaiKhoan !== LoaiKhoan.DICH_VU || !line.dichVu) {
    return false;
  }
  return (
    line.maChiSo !== null ||
    line.chiSoCu !== null ||
    line.chiSoMoi !== null ||
    / - Tháng \d{2}\/\d{4}$/.test(line.noiDung)
  );
}

/** Tìm chỉ số cũ cho chính hợp đồng hiện tại theo QUY_UOC_TRIEN_KHAI §3. */
export async function resolveContractOldMeterReadingInTx(
  tx: DbClient,
  maHopDong: number,
  loaiDichVu: LoaiDichVu,
  excludeMaPhieu?: number,
  beforeKyThang?: string,
): Promise<number | null> {
  const candidateLines = await tx.chiTietPhieu.findMany({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoMoi: { not: null },
      phieuBaoPhi: {
        maHopDong,
        ...(excludeMaPhieu ? { maPhieu: { not: excludeMaPhieu } } : {}),
        ...(beforeKyThang ? { kyThang: { lt: beforeKyThang } } : {}),
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
    },
    include: {
      dichVu: { select: { loaiDichVu: true } },
      chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
      phieuBaoPhi: { select: { kyThang: true } },
    },
    orderBy: [{ phieuBaoPhi: { kyThang: 'desc' } }, { maChiTiet: 'desc' }],
  });

  const lastLine = candidateLines.find((line) => inferLineLoaiDichVu(line) === loaiDichVu);

  if (lastLine && lastLine.chiSoMoi !== null) {
    return lastLine.chiSoMoi;
  }

  const banDau = await tx.chiSoDienNuoc.findFirst({
    where: { maHopDong, loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU },
    orderBy: [{ maChiSo: 'desc' }],
  });
  if (!banDau) {
    return null;
  }

  return loaiDichVu === LoaiDichVu.DIEN ? banDau.chiSoDien : banDau.chiSoNuoc;
}

async function hasNewerIssuedMeterCoverageInTx(
  tx: DbClient,
  maHopDong: number,
  loaiDichVu: LoaiDichVu,
  afterKyThang: string,
  coveredReadingValue: number | null,
): Promise<boolean> {
  const newerLines = await tx.chiTietPhieu.findMany({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoMoi: { not: null },
      phieuBaoPhi: {
        maHopDong,
        kyThang: { gt: afterKyThang },
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
    },
    include: {
      dichVu: { select: { loaiDichVu: true } },
      chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
    },
    orderBy: [{ phieuBaoPhi: { kyThang: 'desc' } }, { maChiTiet: 'desc' }],
  });

  return newerLines.some((line) => {
    if (inferLineLoaiDichVu(line) !== loaiDichVu || line.chiSoMoi === null) {
      return false;
    }
    return coveredReadingValue === null || line.chiSoMoi >= coveredReadingValue;
  });
}

/** Tính lại các dòng điện/nước công tơ của phiếu NHAP theo chỉ số đã chốt hiện tại (giữ nguyên donGia đã lưu). */
export async function recalculateDraftMetersInTx(
  tx: DbClient,
  maPhieu: number,
): Promise<string[]> {
  const lockedRows = await tx.$queryRaw<Array<{ trangThai: string; loaiPhieu: string }>>`
    SELECT trangThai, loaiPhieu
    FROM PHIEUBAOPHI
    WHERE maPhieu = ${maPhieu}
    FOR UPDATE
  `;
  const locked = lockedRows[0];
  if (
    !locked ||
    locked.trangThai !== TrangThaiPhieuBaoPhi.NHAP ||
    locked.loaiPhieu !== LoaiPhieu.DINH_KY
  ) {
    return [];
  }

  const phieu = await tx.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: {
      hopDong: {
        select: { maHopDong: true, maPhong: true, ngayBatDau: true, ngayTao: true },
      },
      chiTietPhieu: {
        where: { loaiKhoan: LoaiKhoan.DICH_VU },
        include: {
          dichVu: true,
          chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
        },
      },
    },
  });

  if (!phieu || phieu.trangThai !== TrangThaiPhieuBaoPhi.NHAP || phieu.loaiPhieu !== LoaiPhieu.DINH_KY) {
    return [];
  }

  const startMonth = dateToIsoDateOnly(phieu.hopDong.ngayBatDau).slice(0, 7);
  if (phieu.kyThang <= startMonth) {
    return [];
  }

  const prevKy = addMonthsKyThang(phieu.kyThang, -1);
  const minContractMonth = getContractMinMeterMonth(phieu.hopDong);
  const allApprovedRows = await tx.chiSoDienNuoc.findMany({
    where: {
      maPhong: phieu.hopDong.maPhong,
      trangThai: TrangThaiDuyet.DA_DUYET,
    },
    orderBy: [{ ngayGhi: 'desc' }, { maChiSo: 'desc' }],
  });
  const scopedRows = selectContractMeterSegment(allApprovedRows, {
    targetHopDongId: phieu.maHopDong,
    minContractMonth,
  });
  const closedReading =
    scopedRows.find(
      (row) => row.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && row.kyThang === prevKy,
    ) ?? null;
  let verifiedClosed = closedReading;
  if (verifiedClosed) {
    const lockedReadings = await tx.$queryRaw<
      Array<{ maChiSo: number; chiSoDien: number | null; chiSoNuoc: number | null }>
    >`
      SELECT maChiSo, chiSoDien, chiSoNuoc
      FROM CHISODIENNUOC
      WHERE maChiSo = ${verifiedClosed.maChiSo}
        AND trangThai = ${TrangThaiDuyet.DA_DUYET}
      FOR SHARE
    `;
    const verifiedRow = lockedReadings[0];
    if (verifiedRow) {
      verifiedClosed.chiSoDien = verifiedRow.chiSoDien;
      verifiedClosed.chiSoNuoc = verifiedRow.chiSoNuoc;
    } else {
      verifiedClosed = null;
    }
  }

  const missingLabels: string[] = [];

  for (const line of phieu.chiTietPhieu) {
    if (!isMeteredInvoiceLine(line) || !line.dichVu) {
      continue;
    }

    const loaiDichVu = inferLineLoaiDichVu(line);
    if (!loaiDichVu) {
      continue;
    }
    const isDien = loaiDichVu === LoaiDichVu.DIEN;
    const oldVal = await resolveContractOldMeterReadingInTx(
      tx,
      phieu.maHopDong,
      loaiDichVu,
      maPhieu,
      phieu.kyThang,
    );
    const newVal = verifiedClosed
      ? isDien
        ? verifiedClosed.chiSoDien
        : verifiedClosed.chiSoNuoc
      : null;

    const coveredByNewer = await hasNewerIssuedMeterCoverageInTx(
      tx,
      phieu.maHopDong,
      loaiDichVu,
      phieu.kyThang,
      newVal,
    );

    if (coveredByNewer) {
      const refVal = newVal ?? oldVal ?? 0;
      const nextMaChiSo = verifiedClosed?.maChiSo ?? null;
      const baseNoiDung = line.noiDung.replace(/ \(đã tính ở kỳ sau\)$/, '');
      const nextNoiDung = `${baseNoiDung} (đã tính ở kỳ sau)`;
      if (
        line.maChiSo === nextMaChiSo &&
        line.chiSoCu === refVal &&
        line.chiSoMoi === refVal &&
        Number(line.soLuong) === 0 &&
        toVnd(line.soTien) === 0 &&
        line.noiDung === nextNoiDung
      ) {
        continue;
      }
      await tx.chiTietPhieu.update({
        where: { maChiTiet: line.maChiTiet },
        data: {
          maChiSo: nextMaChiSo,
          chiSoCu: refVal,
          chiSoMoi: refVal,
          noiDung: nextNoiDung,
          soLuong: 0,
          soTien: 0,
        },
      });
      continue;
    }

    if (oldVal === null) {
      missingLabels.push(`${line.dichVu.tenDichVu} (chưa có chỉ số ban đầu trên hợp đồng)`);
      await tx.chiTietPhieu.update({
        where: { maChiTiet: line.maChiTiet },
        data: {
          maChiSo: null,
          chiSoCu: null,
          chiSoMoi: null,
          soLuong: 0,
          soTien: 0,
        },
      });
      continue;
    }

    if (newVal === null || !verifiedClosed || newVal < oldVal) {
      missingLabels.push(line.dichVu.tenDichVu);
      await tx.chiTietPhieu.update({
        where: { maChiTiet: line.maChiTiet },
        data: {
          maChiSo: null,
          chiSoCu: oldVal,
          chiSoMoi: null,
          soLuong: 0,
          soTien: 0,
        },
      });
      continue;
    }

    if (
      line.maChiSo === verifiedClosed.maChiSo &&
      line.chiSoCu === oldVal &&
      line.chiSoMoi === newVal
    ) {
      continue;
    }

    const consumed = newVal - oldVal;
    const unitPrice = toVnd(line.donGia);
    const amount = consumed * unitPrice;
    if (amount > 999_999_999_999) {
      throw new AppError(
        400,
        'SO_TIEN_VUOT_GIOI_HAN',
        `Số tiền tính từ chỉ số công tơ của "${line.dichVu.tenDichVu}" vượt quá giới hạn tối đa.`,
      );
    }

    await tx.chiTietPhieu.update({
      where: { maChiTiet: line.maChiTiet },
      data: {
        maChiSo: verifiedClosed.maChiSo,
        chiSoCu: oldVal,
        chiSoMoi: newVal,
        soLuong: consumed,
        soTien: amount,
        lyDoDieuChinh: null,
      },
    });
  }

  return missingLabels;
}

export interface InvoiceAmounts {
  tongTien: number;
  soDaTra: number;
  soConThieu: number;
  soTienDu: number;
  daQuaHan: boolean;
  maThamChieu: string;
}

export function computeInvoiceAmounts(
  phieu: {
    maPhieu: number;
    loaiPhieu: string;
    trangThai: string;
    hanThanhToan: Date | null;
    chiTietPhieu: Array<{ soTien: Prisma.Decimal }>;
    thanhToan: Array<{ trangThai: string; soTien: Prisma.Decimal }>;
  },
  todayVN = todayVietnamDateOnly(),
): InvoiceAmounts {
  let tongTien = 0;
  for (const ct of phieu.chiTietPhieu) {
    tongTien += toVnd(ct.soTien);
  }

  let soDaTra = 0;
  for (const tt of phieu.thanhToan) {
    if (tt.trangThai === TrangThaiThanhToan.DA_XAC_NHAN) {
      soDaTra += toVnd(tt.soTien);
    }
  }

  const isIssued = phieu.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
  const isLiquidation = phieu.loaiPhieu === LoaiPhieu.THANH_LY;

  // Phiếu thanh lý tổng <= 0 coi là tất toán ngay (2.3.1.27, 2.3.1.32)
  const netDue = isLiquidation && tongTien <= 0 ? 0 : tongTien - soDaTra;
  const soConThieu = Math.max(0, netDue);
  const soTienDu =
    isLiquidation && tongTien <= 0
      ? soDaTra + Math.abs(tongTien)
      : Math.max(0, soDaTra - tongTien);

  const dueStr = phieu.hanThanhToan ? dateToIsoDateOnly(phieu.hanThanhToan) : null;
  const daQuaHan = isIssued && soConThieu > 0 && dueStr !== null && todayVN > dueStr;

  return {
    tongTien,
    soDaTra,
    soConThieu,
    soTienDu,
    daQuaHan,
    maThamChieu: formatMaThamChieu(phieu.maPhieu),
  };
}

/** Khóa và lấy các sự cố HOAN_TAT do Khách thuê chịu chưa gắn vào CHITIETPHIEU của hợp đồng. */
export async function lockUnbilledTenantIncidentsInTx(
  tx: DbClient,
  maHopDong: number,
): Promise<Array<{ maSuCo: number; moTa: string; chiPhi: Prisma.Decimal }>> {
  return tx.$queryRaw<Array<{ maSuCo: number; moTa: string; chiPhi: Prisma.Decimal }>>`
    SELECT sc.maSuCo, sc.moTa, sc.chiPhi
    FROM SUCO sc
    WHERE sc.maHopDong = ${maHopDong}
      AND sc.trangThai = ${TrangThaiSuCo.HOAN_TAT}
      AND sc.benChiuChiPhi = ${BenChiuChiPhi.KHACH_THUE}
      AND sc.chiPhi IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM CHITIETPHIEU ct WHERE ct.maSuCo = sc.maSuCo)
    ORDER BY sc.maSuCo ASC
    FOR UPDATE
  `;
}
