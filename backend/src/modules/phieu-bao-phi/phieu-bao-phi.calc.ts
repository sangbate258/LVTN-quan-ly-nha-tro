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
    // Quy ước triển khai §6: Math.round((soNgay * giaThue) / 30 / 1000) * 1000
    const amount = Math.round((soNgay * giaThue) / 30 / 1000) * 1000;
    return {
      noiDung: `Tiền phòng kỳ lẻ (${soNgay} ngày × ${formatVndPlain(giaThue)} / 30)`,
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

/** Tìm chỉ số cũ cho chính hợp đồng hiện tại theo QUY_UOC_TRIEN_KHAI §3. */
export async function resolveContractOldMeterReadingInTx(
  tx: DbClient,
  maHopDong: number,
  loaiDichVu: LoaiDichVu,
  excludeMaPhieu?: number,
): Promise<number | null> {
  const lastLine = await tx.chiTietPhieu.findFirst({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoMoi: { not: null },
      dichVu: { loaiDichVu },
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
      phieuBaoPhi: { select: { kyThang: true } },
    },
    orderBy: [{ phieuBaoPhi: { kyThang: 'desc' } }, { maChiTiet: 'desc' }],
  });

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
    if (!line.dichVu || line.dichVu.cachTinh !== CachTinhDichVu.THEO_CHI_SO) {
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

    await tx.chiTietPhieu.update({
      where: { maChiTiet: line.maChiTiet },
      data: {
        maChiSo: closedReading.maChiSo,
        chiSoCu: oldVal,
        chiSoMoi: newVal,
        soLuong: consumed,
        soTien: amount,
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
