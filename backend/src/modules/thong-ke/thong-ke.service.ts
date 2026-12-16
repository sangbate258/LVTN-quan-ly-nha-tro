import {
  BenChiuChiPhi,
  LoaiDichVu,
  LoaiKhoan,
  LoaiKhoanThuChi,
  LoaiPhieu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  TrangThaiSuCo,
  TrangThaiThanhToan,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  addMonthsKyThang,
  dateToIsoDateOnly,
  daysInMonthKyThang,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { inferLineLoaiDichVu } from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import type { DongTienQuery, ThongKeQuery } from './thong-ke.validation.js';

export interface ThongKePhongDto {
  tongSoPhong: number;
  trong: number;
  daGiuCho: number;
  dangThue: number;
  tamNgung: number;
  tyLeLapDay: number;
}

export interface ThongKeHouseBreakdownDto {
  maNhaTro: number;
  tenNhaTro: string;
  thucThuPhieu: number;
  tienCocDaDung: number;
  hoanTienThanhLy: number;
  thuKhac: number;
  chiKhac: number;
  chiPhiSuCo: number;
  tongThu: number;
  tongChi: number;
  chenhLech: number;
  tongCongNo: number;
  tienCocDangGiu: number;
  soPhong: number;
  soPhongDangThue: number;
}

export interface ThongKeMonthlyTrendDto {
  kyThang: string;
  tongThu: number;
  tongChi: number;
  chenhLech: number;
}

export interface ThongKeRevenueMixDto {
  tienPhong: number;
  dien: number;
  nuoc: number;
  dichVuKhac: number;
  suCoVaKhac: number;
  tienCocDaDung: number;
  thuKhac: number;
}

export interface ThongKeResponseDto {
  boLoc: {
    maNhaTro: number | null;
    tenNhaTro: string | null;
    tuNgay: string | null;
    denNgay: string | null;
  };
  trongKy: {
    thucThuPhieu: number;
    thucThuTienMat: number;
    thucThuChuyenKhoan: number;
    tienCocDaDung: number;
    hoanTienThanhLy: number;
    thuKhac: number;
    chiKhac: number;
    chiPhiSuCo: number;
    tongThu: number;
    tongChi: number;
    chenhLech: number;
  };
  hienTai: {
    tongCongNo: number;
    soPhieuConNo: number;
    soPhieuQuaHan: number;
    tienCocDangGiu: number;
    soSuCoDangMo: number;
    thongKePhong: ThongKePhongDto;
  };
  coCauThu: ThongKeRevenueMixDto;
  xuHuong6Thang: ThongKeMonthlyTrendDto[];
  theoNhaTro: ThongKeHouseBreakdownDto[];
}

export type DongTienNguon = 'THANH_TOAN' | 'THANH_LY_COC' | 'THU_CHI_KHAC' | 'SU_CO';

export interface DongTienItemDto {
  id: string;
  loai: LoaiKhoanThuChi;
  nguon: DongTienNguon;
  ngay: string;
  thoiDiem: string;
  soTien: number;
  tieuDe: string;
  phuDe: string;
  maNhaTro: number;
  tenNhaTro: string;
  maDoiTuong: number;
}

export interface DongTienResponseDto {
  boLoc: {
    maNhaTro: number | null;
    tenNhaTro: string | null;
    tuNgay: string | null;
    denNgay: string | null;
    loai: LoaiKhoanThuChi | null;
  };
  tongThu: number;
  tongChi: number;
  chenhLech: number;
  tongGiaoDich: number;
  biCatGioiHan: boolean;
  danhSach: DongTienItemDto[];
}

function emptyBreakdown(maNhaTro: number, tenNhaTro: string): ThongKeHouseBreakdownDto {
  return {
    maNhaTro,
    tenNhaTro,
    thucThuPhieu: 0,
    tienCocDaDung: 0,
    hoanTienThanhLy: 0,
    thuKhac: 0,
    chiKhac: 0,
    chiPhiSuCo: 0,
    tongThu: 0,
    tongChi: 0,
    chenhLech: 0,
    tongCongNo: 0,
    tienCocDangGiu: 0,
    soPhong: 0,
    soPhongDangThue: 0,
  };
}

function emptyRevenueMix(): ThongKeRevenueMixDto {
  return {
    tienPhong: 0,
    dien: 0,
    nuoc: 0,
    dichVuKhac: 0,
    suCoVaKhac: 0,
    tienCocDaDung: 0,
    thuKhac: 0,
  };
}

async function resolveOwnedHousesScope(maTaiKhoan: number, query: ThongKeQuery) {
  if (query.tuNgay && query.denNgay && query.tuNgay > query.denNgay) {
    throw new AppError(400, 'NGAY_KHONG_HOP_LE', 'Từ ngày không được sau đến ngày.');
  }

  let selectedHouseName: string | null = null;
  let houses: Array<{ maNhaTro: number; tenNhaTro: string }>;

  if (query.maNhaTro !== undefined) {
    const owned = await assertNhaTroOwnership(query.maNhaTro, maTaiKhoan);
    selectedHouseName = owned.tenNhaTro;
    houses = [{ maNhaTro: owned.maNhaTro, tenNhaTro: owned.tenNhaTro }];
  } else {
    houses = await prisma.nhaTro.findMany({
      where: { maTaiKhoan },
      select: { maNhaTro: true, tenNhaTro: true },
      orderBy: { maNhaTro: 'asc' },
    });
  }

  return { selectedHouseName, houses };
}

function buildDateWindowFilters(tuNgay: string | null, denNgay: string | null) {
  const startUtc = tuNgay ? new Date(`${tuNgay}T00:00:00.000+07:00`) : null;
  const endUtc = denNgay ? new Date(`${denNgay}T23:59:59.999+07:00`) : null;

  const confirmedTimeRange = {
    ...(startUtc ? { gte: startUtc } : {}),
    ...(endUtc ? { lte: endUtc } : {}),
  };
  const confirmedPaymentFilter =
    startUtc || endUtc
      ? {
          trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
          OR: [
            { thoiDiemXacNhan: confirmedTimeRange },
            { thoiDiemXacNhan: null, thoiDiemTao: confirmedTimeRange },
          ],
        }
      : { trangThai: TrangThaiThanhToan.DA_XAC_NHAN };

  const issuedDateFilter =
    tuNgay || denNgay
      ? {
          not: null,
          ...(tuNgay ? { gte: isoDateOnlyToDate(tuNgay) } : {}),
          ...(denNgay ? { lte: isoDateOnlyToDate(denNgay) } : {}),
        }
      : { not: null };

  return { startUtc, endUtc, confirmedPaymentFilter, issuedDateFilter };
}

type RevenueMixBucketKey = 'tienPhong' | 'dien' | 'nuoc' | 'dichVuKhac' | 'suCoVaKhac';

function allocateInvoicePaymentToMix(
  lines: Array<{
    loaiKhoan: string;
    noiDung: string;
    chiSoMoi: number | null;
    soTien: Prisma.Decimal | number;
    dichVu: { loaiDichVu: string } | null;
    chiSoDienNuoc: { chiSoDien: number | null; chiSoNuoc: number | null } | null;
  }>,
  amount: number,
  target: ThongKeRevenueMixDto,
): void {
  if (amount <= 0) return;

  const rawBuckets: Record<RevenueMixBucketKey, number> = {
    tienPhong: 0,
    dien: 0,
    nuoc: 0,
    dichVuKhac: 0,
    suCoVaKhac: 0,
  };

  for (const line of lines) {
    const val = toVnd(line.soTien);
    if (val <= 0) continue;

    if (line.loaiKhoan === LoaiKhoan.TIEN_PHONG) {
      rawBuckets.tienPhong += val;
    } else if (line.loaiKhoan === LoaiKhoan.DICH_VU) {
      const inferred = inferLineLoaiDichVu(line);
      if (inferred === LoaiDichVu.DIEN) {
        rawBuckets.dien += val;
      } else if (inferred === LoaiDichVu.NUOC) {
        rawBuckets.nuoc += val;
      } else {
        rawBuckets.dichVuKhac += val;
      }
    } else {
      rawBuckets.suCoVaKhac += val;
    }
  }

  const keys: RevenueMixBucketKey[] = ['tienPhong', 'dien', 'nuoc', 'dichVuKhac', 'suCoVaKhac'];
  let positiveTotal = 0;
  let largestKey: RevenueMixBucketKey = 'suCoVaKhac';
  let largestRaw = -1;

  for (const k of keys) {
    const v = rawBuckets[k];
    positiveTotal += v;
    if (v > largestRaw) {
      largestRaw = v;
      largestKey = k;
    }
  }

  if (positiveTotal <= 0) {
    target.suCoVaKhac += amount;
    return;
  }

  let distributed = 0;
  for (const k of keys) {
    const share = Math.floor((amount * rawBuckets[k]) / positiveTotal);
    target[k] += share;
    distributed += share;
  }
  target[largestKey] += amount - distributed;
}

function sumInvoiceRawTotal(lines: Array<{ soTien: Prisma.Decimal }>): number {
  let rawInvoiceTotal = 0;
  for (const line of lines) {
    rawInvoiceTotal += toVnd(line.soTien);
  }
  return rawInvoiceTotal;
}

function computeRecognizedInvoicePayments<T extends { soTien: Prisma.Decimal }>(
  payments: T[],
  rawInvoiceTotal: number,
): Array<{ payment: T; paymentAmount: number; recognized: number }> {
  const invoiceCap = Math.max(0, rawInvoiceTotal);
  let cumulativePaid = 0;
  const result: Array<{ payment: T; paymentAmount: number; recognized: number }> = [];
  for (const payment of payments) {
    const paymentAmount = toVnd(payment.soTien);
    const remainingCap = Math.max(0, invoiceCap - cumulativePaid);
    const recognized = Math.min(paymentAmount, remainingCap);
    cumulativePaid += paymentAmount;
    if (recognized > 0) {
      result.push({ payment, paymentAmount, recognized });
    }
  }
  return result;
}

function computeUsedLiquidationDeposit(tienCoc: Prisma.Decimal, rawInvoiceTotal: number): number {
  const deposit = toVnd(tienCoc);
  const phanHoanKhach = rawInvoiceTotal < 0 ? -rawInvoiceTotal : 0;
  return deposit - phanHoanKhach;
}

export async function getThongKe(
  maTaiKhoan: number,
  query: ThongKeQuery,
): Promise<ThongKeResponseDto> {
  const { selectedHouseName, houses } = await resolveOwnedHousesScope(maTaiKhoan, query);
  const tuNgay = query.tuNgay ?? null;
  const denNgay = query.denNgay ?? null;

  const todayVN = todayVietnamDateOnly();
  const currentMonth = todayVN.slice(0, 7);
  const anchorMonth = denNgay && denNgay.slice(0, 7) < currentMonth ? denNgay.slice(0, 7) : currentMonth;
  const trendMonths = [-5, -4, -3, -2, -1, 0].map((d) => addMonthsKyThang(anchorMonth, d));
  const trendStartIso = `${trendMonths[0]!}-01`;
  const trendEndIso = `${anchorMonth}-${String(daysInMonthKyThang(anchorMonth)).padStart(2, '0')}`;

  const xuHuong6Thang: ThongKeMonthlyTrendDto[] = trendMonths.map((kyThang) => ({
    kyThang,
    tongThu: 0,
    tongChi: 0,
    chenhLech: 0,
  }));
  const trendByKy = new Map<string, ThongKeMonthlyTrendDto>(
    xuHuong6Thang.map((m) => [m.kyThang, m]),
  );

  if (houses.length === 0) {
    return {
      boLoc: {
        maNhaTro: query.maNhaTro ?? null,
        tenNhaTro: selectedHouseName,
        tuNgay,
        denNgay,
      },
      trongKy: {
        thucThuPhieu: 0,
        thucThuTienMat: 0,
        thucThuChuyenKhoan: 0,
        tienCocDaDung: 0,
        hoanTienThanhLy: 0,
        thuKhac: 0,
        chiKhac: 0,
        chiPhiSuCo: 0,
        tongThu: 0,
        tongChi: 0,
        chenhLech: 0,
      },
      hienTai: {
        tongCongNo: 0,
        soPhieuConNo: 0,
        soPhieuQuaHan: 0,
        tienCocDangGiu: 0,
        soSuCoDangMo: 0,
        thongKePhong: {
          tongSoPhong: 0,
          trong: 0,
          daGiuCho: 0,
          dangThue: 0,
          tamNgung: 0,
          tyLeLapDay: 0,
        },
      },
      coCauThu: emptyRevenueMix(),
      xuHuong6Thang,
      theoNhaTro: [],
    };
  }

  const houseIds = houses.map((h) => h.maNhaTro);
  const byHouse = new Map<number, ThongKeHouseBreakdownDto>(
    houses.map((h) => [h.maNhaTro, emptyBreakdown(h.maNhaTro, h.tenNhaTro)]),
  );
  const thuTuCocByHouse = new Map<number, number>();

  const periodStartUtc = tuNgay ? new Date(`${tuNgay}T00:00:00.000+07:00`) : null;
  const periodEndUtc = denNgay ? new Date(`${denNgay}T23:59:59.999+07:00`) : null;

  const inPeriodInstant = (dt: Date) =>
    (!periodStartUtc || dt >= periodStartUtc) && (!periodEndUtc || dt <= periodEndUtc);
  const inPeriodDateOnly = (iso: string) =>
    (!tuNgay || iso >= tuNgay) && (!denNgay || iso <= denNgay);
  const inTrendWindow = (iso: string) => iso >= trendStartIso && iso <= trendEndIso;

  // Gộp khoảng lọc kỳ và cửa sổ 6 tháng gần nhất để chỉ truy vấn DB 1 lượt
  const queryTuNgay = tuNgay ? (tuNgay < trendStartIso ? tuNgay : trendStartIso) : null;
  const queryDenNgay = denNgay ? (denNgay > trendEndIso ? denNgay : trendEndIso) : null;
  const { startUtc: qStartUtc, endUtc: qEndUtc, confirmedPaymentFilter, issuedDateFilter } =
    buildDateWindowFilters(queryTuNgay, queryDenNgay);

  const [
    invoices,
    debtRows,
    khoanThuChiRows,
    landlordIncidentRows,
    activeContracts,
    rooms,
    openIncidentCount,
  ] = await Promise.all([
    prisma.phieuBaoPhi.findMany({
      where: {
        hopDong: { phong: { maNhaTro: { in: houseIds } } },
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
        OR: [
          { thanhToan: { some: confirmedPaymentFilter } },
          {
            loaiPhieu: LoaiPhieu.THANH_LY,
            trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            ngayPhatHanh: issuedDateFilter,
          },
        ],
      },
      select: {
        maPhieu: true,
        loaiPhieu: true,
        trangThai: true,
        ngayPhatHanh: true,
        hopDong: {
          select: {
            tienCoc: true,
            phong: { select: { maNhaTro: true } },
          },
        },
        chiTietPhieu: {
          select: {
            loaiKhoan: true,
            noiDung: true,
            chiSoMoi: true,
            soTien: true,
            dichVu: { select: { loaiDichVu: true } },
            chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
          },
        },
        thanhToan: {
          where: { trangThai: TrangThaiThanhToan.DA_XAC_NHAN },
          orderBy: [{ thoiDiemXacNhan: 'asc' }, { maThanhToan: 'asc' }],
          select: {
            maThanhToan: true,
            hinhThuc: true,
            soTien: true,
            trangThai: true,
            thoiDiemTao: true,
            thoiDiemXacNhan: true,
          },
        },
      },
    }),
    prisma.$queryRaw<
      Array<{
        maNhaTro: number;
        hanThanhToan: Date | string | null;
        tongTien: Prisma.Decimal | number | string | bigint;
        soDaTra: Prisma.Decimal | number | string | bigint;
      }>
    >`
      SELECT
        p.maNhaTro,
        pbp.hanThanhToan,
        COALESCE(ct.tongTien, 0) AS tongTien,
        COALESCE(tt.soDaTra, 0) AS soDaTra
      FROM PHIEUBAOPHI pbp
      INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      LEFT JOIN (
        SELECT maPhieu, SUM(soTien) AS tongTien
        FROM CHITIETPHIEU
        GROUP BY maPhieu
      ) ct ON ct.maPhieu = pbp.maPhieu
      LEFT JOIN (
        SELECT maPhieu, SUM(soTien) AS soDaTra
        FROM THANHTOAN
        WHERE trangThai = ${TrangThaiThanhToan.DA_XAC_NHAN}
        GROUP BY maPhieu
      ) tt ON tt.maPhieu = pbp.maPhieu
      WHERE p.maNhaTro IN (${Prisma.join(houseIds)})
        AND pbp.trangThai = ${TrangThaiPhieuBaoPhi.DA_PHAT_HANH}
        AND COALESCE(ct.tongTien, 0) > 0
        AND COALESCE(ct.tongTien, 0) > COALESCE(tt.soDaTra, 0)
    `,
    prisma.khoanThuChi.findMany({
      where: {
        maNhaTro: { in: houseIds },
        ...(queryTuNgay || queryDenNgay
          ? {
              ngayPhatSinh: {
                ...(queryTuNgay ? { gte: isoDateOnlyToDate(queryTuNgay) } : {}),
                ...(queryDenNgay ? { lte: isoDateOnlyToDate(queryDenNgay) } : {}),
              },
            }
          : {}),
      },
      select: {
        maNhaTro: true,
        loai: true,
        soTien: true,
        ngayPhatSinh: true,
      },
    }),
    prisma.suCo.findMany({
      where: {
        phong: { maNhaTro: { in: houseIds } },
        trangThai: TrangThaiSuCo.HOAN_TAT,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
        chiPhi: { not: null },
        ngayHoanTat: {
          not: null,
          ...(qStartUtc || qEndUtc
            ? {
                ...(qStartUtc ? { gte: qStartUtc } : {}),
                ...(qEndUtc ? { lte: qEndUtc } : {}),
              }
            : {}),
        },
      },
      select: {
        chiPhi: true,
        ngayHoanTat: true,
        phong: { select: { maNhaTro: true } },
      },
    }),
    prisma.hopDong.findMany({
      where: {
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        phong: { maNhaTro: { in: houseIds } },
      },
      select: {
        tienCoc: true,
        phong: { select: { maNhaTro: true } },
      },
    }),
    prisma.phong.findMany({
      where: { maNhaTro: { in: houseIds } },
      select: { maNhaTro: true, trangThai: true },
    }),
    prisma.suCo.count({
      where: {
        phong: { maNhaTro: { in: houseIds } },
        trangThai: { in: [TrangThaiSuCo.MOI, TrangThaiSuCo.DANG_XU_LY] },
      },
    }),
  ]);

  let thucThuPhieu = 0;
  let thucThuTienMat = 0;
  let thucThuChuyenKhoan = 0;
  let tienCocDaDung = 0;
  let thuTuCocThanhLy = 0;
  let hoanTienThanhLy = 0;
  let tongCongNo = 0;
  let soPhieuConNo = 0;
  let soPhieuQuaHan = 0;
  const coCauThu = emptyRevenueMix();

  for (const phieu of invoices) {
    const houseBucket = byHouse.get(phieu.hopDong.phong.maNhaTro);
    const rawInvoiceTotal = sumInvoiceRawTotal(phieu.chiTietPhieu);

    // Thực thu: lũy kế theo (thoiDiemXacNhan ASC, maThanhToan ASC); phần vượt tổng phiếu không tính vào thực thu.
    let invoicePeriodRecognized = 0;
    for (const { payment: tt, recognized } of computeRecognizedInvoicePayments(
      phieu.thanhToan,
      rawInvoiceTotal,
    )) {
      const confirmedAt = tt.thoiDiemXacNhan ?? tt.thoiDiemTao;
      const confirmedIso = todayVietnamDateOnly(confirmedAt);

      if (inTrendWindow(confirmedIso)) {
        const trendBucket = trendByKy.get(confirmedIso.slice(0, 7));
        if (trendBucket) trendBucket.tongThu += recognized;
      }

      if (inPeriodInstant(confirmedAt)) {
        thucThuPhieu += recognized;
        invoicePeriodRecognized += recognized;
        if (tt.hinhThuc === 'TIEN_MAT') {
          thucThuTienMat += recognized;
        } else {
          thucThuChuyenKhoan += recognized;
        }
        if (houseBucket) {
          houseBucket.thucThuPhieu += recognized;
        }
      }
    }

    if (invoicePeriodRecognized > 0) {
      allocateInvoicePaymentToMix(phieu.chiTietPhieu, invoicePeriodRecognized, coCauThu);
    }

    // Tiền cọc đã dùng giữ nguyên số có dấu để tham khảo, nhưng phân bổ vào Tổng thu / Tổng chi giống Dòng tiền:
    // dương (>= 0) -> Thu (khấu trừ cọc), âm (< 0) -> Chi (hoàn tiền thanh lý vượt cọc).
    if (
      phieu.loaiPhieu === LoaiPhieu.THANH_LY &&
      phieu.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
      phieu.ngayPhatHanh !== null
    ) {
      const issuedIso = dateToIsoDateOnly(phieu.ngayPhatHanh);
      const usedDeposit = computeUsedLiquidationDeposit(phieu.hopDong.tienCoc, rawInvoiceTotal);
      const thuTuCoc = Math.max(0, usedDeposit);
      const chiHoanThanhLy = Math.max(0, -usedDeposit);

      if (inTrendWindow(issuedIso)) {
        const trendBucket = trendByKy.get(issuedIso.slice(0, 7));
        if (trendBucket) {
          trendBucket.tongThu += thuTuCoc;
          trendBucket.tongChi += chiHoanThanhLy;
        }
      }

      if (inPeriodDateOnly(issuedIso)) {
        tienCocDaDung += usedDeposit;
        thuTuCocThanhLy += thuTuCoc;
        hoanTienThanhLy += chiHoanThanhLy;
        if (houseBucket) {
          houseBucket.tienCocDaDung += usedDeposit;
          houseBucket.hoanTienThanhLy += chiHoanThanhLy;
          thuTuCocByHouse.set(
            houseBucket.maNhaTro,
            (thuTuCocByHouse.get(houseBucket.maNhaTro) ?? 0) + thuTuCoc,
          );
        }
      }
    }
  }

  // Công nợ hiện tại tổng hợp trực tiếp từ DB, không phụ thuộc bộ lọc thời gian.
  for (const debt of debtRows) {
    const soConThieu = toVnd(debt.tongTien) - toVnd(debt.soDaTra);
    if (soConThieu <= 0) continue;
    tongCongNo += soConThieu;
    soPhieuConNo += 1;
    const dueStr =
      debt.hanThanhToan instanceof Date
        ? dateToIsoDateOnly(debt.hanThanhToan)
        : debt.hanThanhToan
          ? String(debt.hanThanhToan).slice(0, 10)
          : null;
    if (dueStr !== null && todayVN > dueStr) {
      soPhieuQuaHan += 1;
    }
    const houseBucket = byHouse.get(debt.maNhaTro);
    if (houseBucket) {
      houseBucket.tongCongNo += soConThieu;
    }
  }

  let thuKhac = 0;
  let chiKhac = 0;
  for (const row of khoanThuChiRows) {
    const amount = toVnd(row.soTien);
    const ngayIso = dateToIsoDateOnly(row.ngayPhatSinh);
    const houseBucket = byHouse.get(row.maNhaTro);

    if (inTrendWindow(ngayIso)) {
      const trendBucket = trendByKy.get(ngayIso.slice(0, 7));
      if (trendBucket) {
        if (row.loai === LoaiKhoanThuChi.THU) {
          trendBucket.tongThu += amount;
        } else {
          trendBucket.tongChi += amount;
        }
      }
    }

    if (inPeriodDateOnly(ngayIso)) {
      if (row.loai === LoaiKhoanThuChi.THU) {
        thuKhac += amount;
        if (houseBucket) houseBucket.thuKhac += amount;
      } else {
        chiKhac += amount;
        if (houseBucket) houseBucket.chiKhac += amount;
      }
    }
  }

  let chiPhiSuCo = 0;
  for (const sc of landlordIncidentRows) {
    if (sc.chiPhi === null || sc.ngayHoanTat === null) continue;
    const cost = toVnd(sc.chiPhi);
    const doneIso = todayVietnamDateOnly(sc.ngayHoanTat);
    const houseBucket = byHouse.get(sc.phong.maNhaTro);

    if (inTrendWindow(doneIso)) {
      const trendBucket = trendByKy.get(doneIso.slice(0, 7));
      if (trendBucket) trendBucket.tongChi += cost;
    }

    if (inPeriodInstant(sc.ngayHoanTat)) {
      chiPhiSuCo += cost;
      if (houseBucket) {
        houseBucket.chiPhiSuCo += cost;
      }
    }
  }

  for (const m of xuHuong6Thang) {
    m.chenhLech = m.tongThu - m.tongChi;
  }

  let tienCocDangGiu = 0;
  for (const hd of activeContracts) {
    const deposit = toVnd(hd.tienCoc);
    tienCocDangGiu += deposit;
    const houseBucket = byHouse.get(hd.phong.maNhaTro);
    if (houseBucket) {
      houseBucket.tienCocDangGiu += deposit;
    }
  }

  const thongKePhong: ThongKePhongDto = {
    tongSoPhong: rooms.length,
    trong: 0,
    daGiuCho: 0,
    dangThue: 0,
    tamNgung: 0,
    tyLeLapDay: 0,
  };

  for (const room of rooms) {
    const houseBucket = byHouse.get(room.maNhaTro);
    if (houseBucket) {
      houseBucket.soPhong += 1;
    }
    switch (room.trangThai) {
      case TrangThaiPhong.TRONG:
        thongKePhong.trong += 1;
        break;
      case TrangThaiPhong.DA_GIU_CHO:
        thongKePhong.daGiuCho += 1;
        break;
      case TrangThaiPhong.DANG_THUE:
        thongKePhong.dangThue += 1;
        if (houseBucket) {
          houseBucket.soPhongDangThue += 1;
        }
        break;
      case TrangThaiPhong.TAM_NGUNG:
        thongKePhong.tamNgung += 1;
        break;
    }
  }

  thongKePhong.tyLeLapDay =
    thongKePhong.tongSoPhong > 0
      ? Math.round((thongKePhong.dangThue / thongKePhong.tongSoPhong) * 1000) / 10
      : 0;

  const theoNhaTro: ThongKeHouseBreakdownDto[] = [];
  for (const h of houses) {
    const item = byHouse.get(h.maNhaTro);
    if (!item) continue;
    const houseThuCoc = thuTuCocByHouse.get(h.maNhaTro) ?? 0;
    item.tongThu = item.thucThuPhieu + houseThuCoc + item.thuKhac;
    item.tongChi = item.chiKhac + item.chiPhiSuCo + item.hoanTienThanhLy;
    item.chenhLech = item.tongThu - item.tongChi;
    theoNhaTro.push(item);
  }

  coCauThu.tienCocDaDung = thuTuCocThanhLy;
  coCauThu.thuKhac = thuKhac;

  const tongThu = thucThuPhieu + thuTuCocThanhLy + thuKhac;
  const tongChi = chiKhac + chiPhiSuCo + hoanTienThanhLy;

  return {
    boLoc: {
      maNhaTro: query.maNhaTro ?? null,
      tenNhaTro: selectedHouseName,
      tuNgay,
      denNgay,
    },
    trongKy: {
      thucThuPhieu,
      thucThuTienMat,
      thucThuChuyenKhoan,
      tienCocDaDung,
      hoanTienThanhLy,
      thuKhac,
      chiKhac,
      chiPhiSuCo,
      tongThu,
      tongChi,
      chenhLech: tongThu - tongChi,
    },
    hienTai: {
      tongCongNo,
      soPhieuConNo,
      soPhieuQuaHan,
      tienCocDangGiu,
      soSuCoDangMo: openIncidentCount,
      thongKePhong,
    },
    coCauThu,
    xuHuong6Thang,
    theoNhaTro,
  };
}

export async function getDongTien(
  maTaiKhoan: number,
  query: DongTienQuery,
): Promise<DongTienResponseDto> {
  const { selectedHouseName, houses } = await resolveOwnedHousesScope(maTaiKhoan, query);
  const tuNgay = query.tuNgay ?? null;
  const denNgay = query.denNgay ?? null;
  const filterLoai = query.loai ?? null;
  const limit = query.limit ?? 200;

  if (houses.length === 0) {
    return {
      boLoc: {
        maNhaTro: query.maNhaTro ?? null,
        tenNhaTro: selectedHouseName,
        tuNgay,
        denNgay,
        loai: filterLoai,
      },
      tongThu: 0,
      tongChi: 0,
      chenhLech: 0,
      tongGiaoDich: 0,
      biCatGioiHan: false,
      danhSach: [],
    };
  }

  const houseIds = houses.map((h) => h.maNhaTro);
  const { startUtc, endUtc, confirmedPaymentFilter, issuedDateFilter } =
    buildDateWindowFilters(tuNgay, denNgay);

  const inPeriodInstant = (dt: Date) =>
    (!startUtc || dt >= startUtc) && (!endUtc || dt <= endUtc);
  const inPeriodDateOnly = (iso: string) =>
    (!tuNgay || iso >= tuNgay) && (!denNgay || iso <= denNgay);

  const [invoices, khoanThuChiRows, landlordIncidentRows] = await Promise.all([
    prisma.phieuBaoPhi.findMany({
      where: {
        hopDong: { phong: { maNhaTro: { in: houseIds } } },
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
        OR: [
          { thanhToan: { some: confirmedPaymentFilter } },
          {
            loaiPhieu: LoaiPhieu.THANH_LY,
            trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            ngayPhatHanh: issuedDateFilter,
          },
        ],
      },
      select: {
        maPhieu: true,
        kyThang: true,
        loaiPhieu: true,
        trangThai: true,
        ngayPhatHanh: true,
        hopDong: {
          select: {
            tienCoc: true,
            phong: {
              select: {
                tenPhong: true,
                maNhaTro: true,
                nhaTro: { select: { tenNhaTro: true } },
              },
            },
          },
        },
        chiTietPhieu: { select: { soTien: true } },
        thanhToan: {
          where: { trangThai: TrangThaiThanhToan.DA_XAC_NHAN },
          orderBy: [{ thoiDiemXacNhan: 'asc' }, { maThanhToan: 'asc' }],
          select: {
            maThanhToan: true,
            hinhThuc: true,
            soTien: true,
            tenNguoiTra: true,
            thoiDiemTao: true,
            thoiDiemXacNhan: true,
          },
        },
      },
    }),
    prisma.khoanThuChi.findMany({
      where: {
        maNhaTro: { in: houseIds },
        ...(tuNgay || denNgay
          ? {
              ngayPhatSinh: {
                ...(tuNgay ? { gte: isoDateOnlyToDate(tuNgay) } : {}),
                ...(denNgay ? { lte: isoDateOnlyToDate(denNgay) } : {}),
              },
            }
          : {}),
      },
      select: {
        maKhoanThuChi: true,
        maNhaTro: true,
        loai: true,
        noiDung: true,
        soTien: true,
        ngayPhatSinh: true,
        ghiChu: true,
        ngayTao: true,
        nhaTro: { select: { tenNhaTro: true } },
      },
    }),
    prisma.suCo.findMany({
      where: {
        phong: { maNhaTro: { in: houseIds } },
        trangThai: TrangThaiSuCo.HOAN_TAT,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
        chiPhi: { not: null },
        ngayHoanTat: {
          not: null,
          ...(startUtc || endUtc
            ? {
                ...(startUtc ? { gte: startUtc } : {}),
                ...(endUtc ? { lte: endUtc } : {}),
              }
            : {}),
        },
      },
      select: {
        maSuCo: true,
        moTa: true,
        chiPhi: true,
        ngayHoanTat: true,
        phong: {
          select: {
            tenPhong: true,
            maNhaTro: true,
            nhaTro: { select: { tenNhaTro: true } },
          },
        },
      },
    }),
  ]);

  const ledger: DongTienItemDto[] = [];

  for (const phieu of invoices) {
    const rawInvoiceTotal = sumInvoiceRawTotal(phieu.chiTietPhieu);

    const roomLabel = formatTenPhongDisplay(phieu.hopDong.phong.tenPhong, false);
    const maNhaTro = phieu.hopDong.phong.maNhaTro;
    const tenNhaTro = phieu.hopDong.phong.nhaTro.tenNhaTro;
    const kyVi = formatKyThangVi(phieu.kyThang);

    for (const { payment: tt, paymentAmount, recognized } of computeRecognizedInvoicePayments(
      phieu.thanhToan,
      rawInvoiceTotal,
    )) {
      const confirmedAt = tt.thoiDiemXacNhan ?? tt.thoiDiemTao;
      if (!inPeriodInstant(confirmedAt)) continue;

      const methodLabel = tt.hinhThuc === 'TIEN_MAT' ? 'Tiền mặt' : 'Chuyển khoản';
      const payerPart = tt.tenNguoiTra ? ` · ${tt.tenNguoiTra}` : '';
      const capPart = paymentAmount > recognized ? ' · tính theo thực thu' : '';

      ledger.push({
        id: `TT-${tt.maThanhToan}`,
        loai: LoaiKhoanThuChi.THU,
        nguon: 'THANH_TOAN',
        ngay: todayVietnamDateOnly(confirmedAt),
        thoiDiem: confirmedAt.toISOString(),
        soTien: recognized,
        tieuDe: `Thu phiếu ${roomLabel} (${kyVi})`,
        phuDe: `${methodLabel}${payerPart}${capPart}`,
        maNhaTro,
        tenNhaTro,
        maDoiTuong: phieu.maPhieu,
      });
    }

    if (
      phieu.loaiPhieu === LoaiPhieu.THANH_LY &&
      phieu.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
      phieu.ngayPhatHanh !== null
    ) {
      const issuedIso = dateToIsoDateOnly(phieu.ngayPhatHanh);
      if (inPeriodDateOnly(issuedIso)) {
        const usedDeposit = computeUsedLiquidationDeposit(phieu.hopDong.tienCoc, rawInvoiceTotal);

        if (usedDeposit !== 0) {
          ledger.push({
            id: `TL-${phieu.maPhieu}`,
            loai: usedDeposit > 0 ? LoaiKhoanThuChi.THU : LoaiKhoanThuChi.CHI,
            nguon: 'THANH_LY_COC',
            ngay: issuedIso,
            thoiDiem: new Date(`${issuedIso}T12:00:00.000+07:00`).toISOString(),
            soTien: Math.abs(usedDeposit),
            tieuDe:
              usedDeposit > 0
                ? `Khấu trừ cọc thanh lý ${roomLabel}`
                : `Hoàn tiền thanh lý ${roomLabel}`,
            phuDe: `Phiếu thanh lý ${kyVi}`,
            maNhaTro,
            tenNhaTro,
            maDoiTuong: phieu.maPhieu,
          });
        }
      }
    }
  }

  for (const row of khoanThuChiRows) {
    const amount = toVnd(row.soTien);
    const ngayIso = dateToIsoDateOnly(row.ngayPhatSinh);
    if (!inPeriodDateOnly(ngayIso)) continue;
    ledger.push({
      id: `TC-${row.maKhoanThuChi}`,
      loai: row.loai as LoaiKhoanThuChi,
      nguon: 'THU_CHI_KHAC',
      ngay: ngayIso,
      thoiDiem: row.ngayTao.toISOString(),
      soTien: amount,
      tieuDe: row.noiDung,
      phuDe:
        row.ghiChu ?? (row.loai === LoaiKhoanThuChi.THU ? 'Thu khác' : 'Chi khác'),
      maNhaTro: row.maNhaTro,
      tenNhaTro: row.nhaTro.tenNhaTro,
      maDoiTuong: row.maKhoanThuChi,
    });
  }

  for (const sc of landlordIncidentRows) {
    if (sc.chiPhi === null || sc.ngayHoanTat === null) continue;
    const cost = toVnd(sc.chiPhi);
    if (cost <= 0 || !inPeriodInstant(sc.ngayHoanTat)) continue;
    const roomLabel = formatTenPhongDisplay(sc.phong.tenPhong, false);
    ledger.push({
      id: `SC-${sc.maSuCo}`,
      loai: LoaiKhoanThuChi.CHI,
      nguon: 'SU_CO',
      ngay: todayVietnamDateOnly(sc.ngayHoanTat),
      thoiDiem: sc.ngayHoanTat.toISOString(),
      soTien: cost,
      tieuDe: `Sự cố ${roomLabel}: ${sc.moTa}`,
      phuDe: 'Chủ trọ chịu chi phí',
      maNhaTro: sc.phong.maNhaTro,
      tenNhaTro: sc.phong.nhaTro.tenNhaTro,
      maDoiTuong: sc.maSuCo,
    });
  }

  const filtered = filterLoai ? ledger.filter((item) => item.loai === filterLoai) : ledger;
  filtered.sort((a, b) => {
    if (a.ngay !== b.ngay) return b.ngay.localeCompare(a.ngay);
    if (a.thoiDiem !== b.thoiDiem) return b.thoiDiem.localeCompare(a.thoiDiem);
    return b.id.localeCompare(a.id);
  });

  let tongThu = 0;
  let tongChi = 0;
  for (const item of filtered) {
    if (item.loai === LoaiKhoanThuChi.THU) {
      tongThu += item.soTien;
    } else {
      tongChi += item.soTien;
    }
  }

  return {
    boLoc: {
      maNhaTro: query.maNhaTro ?? null,
      tenNhaTro: selectedHouseName,
      tuNgay,
      denNgay,
      loai: filterLoai,
    },
    tongThu,
    tongChi,
    chenhLech: tongThu - tongChi,
    tongGiaoDich: filtered.length,
    biCatGioiHan: filtered.length > limit,
    danhSach: filtered.slice(0, limit),
  };
}
