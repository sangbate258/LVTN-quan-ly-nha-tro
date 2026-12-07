import {
  BenChiuChiPhi,
  LoaiKhoanThuChi,
  LoaiPhieu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  TrangThaiSuCo,
  TrangThaiThanhToan,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import type { ThongKeQuery } from './thong-ke.validation.js';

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
  theoNhaTro: ThongKeHouseBreakdownDto[];
}

function emptyBreakdown(maNhaTro: number, tenNhaTro: string): ThongKeHouseBreakdownDto {
  return {
    maNhaTro,
    tenNhaTro,
    thucThuPhieu: 0,
    tienCocDaDung: 0,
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

export async function getThongKe(
  maTaiKhoan: number,
  query: ThongKeQuery,
): Promise<ThongKeResponseDto> {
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

  const tuNgay = query.tuNgay ?? null;
  const denNgay = query.denNgay ?? null;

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
      theoNhaTro: [],
    };
  }

  const houseIds = houses.map((h) => h.maNhaTro);
  const byHouse = new Map<number, ThongKeHouseBreakdownDto>(
    houses.map((h) => [h.maNhaTro, emptyBreakdown(h.maNhaTro, h.tenNhaTro)]),
  );

  const startUtc = tuNgay ? new Date(`${tuNgay}T00:00:00.000+07:00`) : null;
  const endUtc = denNgay ? new Date(`${denNgay}T23:59:59.999+07:00`) : null;

  const inPeriodInstant = (dt: Date) =>
    (!startUtc || dt >= startUtc) && (!endUtc || dt <= endUtc);
  const inPeriodDateOnly = (iso: string) =>
    (!tuNgay || iso >= tuNgay) && (!denNgay || iso <= denNgay);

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
          select: { soTien: true },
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
          maNhaTro: true,
          loai: true,
          soTien: true,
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
          chiPhi: true,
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
  let tongCongNo = 0;
  let soPhieuConNo = 0;
  let soPhieuQuaHan = 0;

  const todayVN = todayVietnamDateOnly();

  for (const phieu of invoices) {
    const houseBucket = byHouse.get(phieu.hopDong.phong.maNhaTro);
    let rawInvoiceTotal = 0;
    for (const line of phieu.chiTietPhieu) {
      rawInvoiceTotal += toVnd(line.soTien);
    }

    // Thực thu: lũy kế theo (thoiDiemXacNhan ASC, maThanhToan ASC); phần vượt tổng phiếu không tính vào thực thu.
    const invoiceCap = Math.max(0, rawInvoiceTotal);
    let cumulativePaid = 0;
    for (const tt of phieu.thanhToan) {
      const paymentAmount = toVnd(tt.soTien);
      const remainingCap = Math.max(0, invoiceCap - cumulativePaid);
      const recognized = Math.min(paymentAmount, remainingCap);
      cumulativePaid += paymentAmount;

      const confirmedAt = tt.thoiDiemXacNhan ?? tt.thoiDiemTao;
      if (recognized > 0 && inPeriodInstant(confirmedAt)) {
        thucThuPhieu += recognized;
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

    // Tiền cọc đã dùng trên phiếu thanh lý = tienCoc - phần hoàn lại cho khách (giữ nguyên số âm).
    if (
      phieu.loaiPhieu === LoaiPhieu.THANH_LY &&
      phieu.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
      phieu.ngayPhatHanh !== null
    ) {
      const issuedIso = dateToIsoDateOnly(phieu.ngayPhatHanh);
      if (inPeriodDateOnly(issuedIso)) {
        const tienCoc = toVnd(phieu.hopDong.tienCoc);
        const phanHoanKhach = rawInvoiceTotal < 0 ? -rawInvoiceTotal : 0;
        const usedDeposit = tienCoc - phanHoanKhach;
        tienCocDaDung += usedDeposit;
        if (houseBucket) {
          houseBucket.tienCocDaDung += usedDeposit;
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
    const houseBucket = byHouse.get(row.maNhaTro);
    if (row.loai === LoaiKhoanThuChi.THU) {
      thuKhac += amount;
      if (houseBucket) houseBucket.thuKhac += amount;
    } else {
      chiKhac += amount;
      if (houseBucket) houseBucket.chiKhac += amount;
    }
  }

  let chiPhiSuCo = 0;
  for (const sc of landlordIncidentRows) {
    if (sc.chiPhi === null) continue;
    const cost = toVnd(sc.chiPhi);
    chiPhiSuCo += cost;
    const houseBucket = byHouse.get(sc.phong.maNhaTro);
    if (houseBucket) {
      houseBucket.chiPhiSuCo += cost;
    }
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
    item.tongThu = item.thucThuPhieu + item.tienCocDaDung + item.thuKhac;
    item.tongChi = item.chiKhac + item.chiPhiSuCo;
    item.chenhLech = item.tongThu - item.tongChi;
    theoNhaTro.push(item);
  }

  const tongThu = thucThuPhieu + tienCocDaDung + thuKhac;
  const tongChi = chiKhac + chiPhiSuCo;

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
    theoNhaTro,
  };
}
