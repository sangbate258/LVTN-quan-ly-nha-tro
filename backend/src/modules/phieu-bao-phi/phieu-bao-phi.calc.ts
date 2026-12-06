import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  formatMaThamChieu,
} from '@lvtn/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import {
  addMonthsKyThang,
  dateToIsoDateOnly,
  dayOfMonthDateOnly,
  daysInMonthKyThang,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import type { DbClient } from '../../lib/prisma.js';

function formatVndPlain(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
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
    // Quy ước triển khai §6: chia theo số ngày thực tế của tháng (28/29/30/31), làm tròn đến 1.000đ và không vượt giá thuê tháng
    const raw = Math.round((soNgay * giaThue) / daysInMonth / 1000) * 1000;
    const amount = Math.min(giaThue, raw);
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

/** Chỉ coi là dòng công tơ khi sinh theo phương pháp công tơ (tránh đè phiếu nháp cũ khi đổi cách tính). */
export function isMeteredInvoiceLine(line: {
  loaiKhoan: string;
  maChiSo: number | null;
  chiSoCu: number | null;
  chiSoMoi: number | null;
  noiDung: string;
  dichVu: { cachTinh: string } | null;
}): boolean {
  if (
    line.loaiKhoan !== LoaiKhoan.DICH_VU ||
    !line.dichVu ||
    line.dichVu.cachTinh !== CachTinhDichVu.THEO_CHI_SO
  ) {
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
): Promise<number | null> {
  const candidateLines = await tx.chiTietPhieu.findMany({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoMoi: { not: null },
      phieuBaoPhi: {
        maHopDong,
        ...(excludeMaPhieu ? { maPhieu: { not: excludeMaPhieu } } : {}),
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

/** Tính lại các dòng điện/nước công tơ của phiếu NHAP theo chỉ số đã chốt hiện tại (giữ nguyên donGia đã lưu). */
export async function recalculateDraftMetersInTx(
  tx: DbClient,
  maPhieu: number,
): Promise<string[]> {
  const phieu = await tx.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: {
      hopDong: {
        select: { maHopDong: true, maPhong: true, ngayBatDau: true },
      },
      chiTietPhieu: {
        where: { loaiKhoan: LoaiKhoan.DICH_VU },
        include: { dichVu: true },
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
  const closedReading = await tx.chiSoDienNuoc.findFirst({
    where: {
      maPhong: phieu.hopDong.maPhong,
      loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
      kyThang: prevKy,
    },
  });

  const missingLabels: string[] = [];

  for (const line of phieu.chiTietPhieu) {
    if (!isMeteredInvoiceLine(line) || !line.dichVu) {
      continue;
    }

    const isDien = line.dichVu.loaiDichVu === LoaiDichVu.DIEN;
    const oldVal = await resolveContractOldMeterReadingInTx(
      tx,
      phieu.maHopDong,
      line.dichVu.loaiDichVu as LoaiDichVu,
      maPhieu,
    );
    const newVal = closedReading
      ? isDien
        ? closedReading.chiSoDien
        : closedReading.chiSoNuoc
      : null;

    if (oldVal === null || newVal === null || !closedReading || newVal < oldVal) {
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
      line.maChiSo === closedReading.maChiSo &&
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
        maChiSo: closedReading.maChiSo,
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
