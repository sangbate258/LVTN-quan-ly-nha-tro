import {
  HOP_DONG_CONFIG,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiHopDong,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import {
  addDaysDateOnly,
  dayOfMonthDateOnly,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { prisma } from '../../lib/prisma.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';

function formatDateVi(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Nhắc Chủ trọ khi còn đúng 30 ngày đến ngày kết thúc hợp đồng (2.3.1.30).
 * Bỏ qua nếu hợp đồng đã có ngayChamDut hoặc đã thanh lý; chống gửi trùng khi chạy lại.
 */
export async function notifyExpiringContracts(runDate = new Date()): Promise<number> {
  const today = todayVietnamDateOnly(runDate);
  const targetEnd = addDaysDateOnly(today, HOP_DONG_CONFIG.EXPIRING_REMINDER_DAYS);
  const targetEndDate = isoDateOnlyToDate(targetEnd);

  const contracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      ngayChamDut: null,
      ngayKetThuc: targetEndDate,
    },
    include: {
      phong: {
        select: {
          tenPhong: true,
          maNhaTro: true,
          nhaTro: {
            select: { maTaiKhoan: true, tenNhaTro: true },
          },
        },
      },
    },
  });

  let createdCount = 0;
  for (const hd of contracts) {
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    const tieuDe = `Hợp đồng ${phongLower} sắp hết hạn (${formatDateVi(targetEnd)})`;
    const exists = await prisma.thongBao.findFirst({
      where: {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        maDoiTuong: hd.maHopDong,
        tieuDe,
      },
      select: { maThongBao: true },
    });
    if (exists) {
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await createNotificationInTx(tx, {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe,
        noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) sẽ kết thúc vào ngày ${formatDateVi(targetEnd)}. Bạn nên liên hệ khách thuê để trao đổi gia hạn hoặc trả phòng.`,
        maDoiTuong: hd.maHopDong,
        recipientAccountIds: [hd.phong.nhaTro.maTaiKhoan],
      });
    });
    createdCount += 1;
  }

  return createdCount;
}

/**
 * Vào đúng ngayLapPhieu hằng tháng của nhà trọ, nhắc Chủ trọ các hợp đồng quá ngày kết thúc
 * nhưng chưa gia hạn và chưa ghi ngày chấm dứt (2.3.1.30).
 */
export async function notifyOverdueContractsMonthly(runDate = new Date()): Promise<number> {
  const today = todayVietnamDateOnly(runDate);
  const day = dayOfMonthDateOnly(today);
  const todayDate = isoDateOnlyToDate(today);
  const kyThang = today.slice(0, 7);

  const contracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      ngayChamDut: null,
      ngayKetThuc: { lt: todayDate },
      phong: {
        nhaTro: { ngayLapPhieu: day },
      },
    },
    include: {
      phong: {
        select: {
          tenPhong: true,
          maNhaTro: true,
          nhaTro: {
            select: { maTaiKhoan: true, tenNhaTro: true },
          },
        },
      },
    },
  });

  let createdCount = 0;
  for (const hd of contracts) {
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    const tieuDe = `Hợp đồng ${phongLower} đã quá hạn (${formatKyThangVi(kyThang)})`;
    const exists = await prisma.thongBao.findFirst({
      where: {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        maDoiTuong: hd.maHopDong,
        tieuDe,
      },
      select: { maThongBao: true },
    });
    if (exists) {
      continue;
    }

    const endIso = hd.ngayKetThuc.toISOString().slice(0, 10);
    await prisma.$transaction(async (tx) => {
      await createNotificationInTx(tx, {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe,
        noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) đã quá ngày kết thúc ${formatDateVi(endIso)} nhưng chưa gia hạn hoặc ghi ngày chấm dứt.`,
        maDoiTuong: hd.maHopDong,
        recipientAccountIds: [hd.phong.nhaTro.maTaiKhoan],
      });
    });
    createdCount += 1;
  }

  return createdCount;
}

/**
 * Nhắc Chủ trọ vào đúng ngayChamDut nếu hợp đồng vẫn đang hiệu lực và chưa lập phiếu thanh lý (2.3.1.31).
 */
export async function notifyCheckoutDueContracts(runDate = new Date()): Promise<number> {
  const today = todayVietnamDateOnly(runDate);
  const todayDate = isoDateOnlyToDate(today);

  const contracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      ngayChamDut: todayDate,
      phieuBaoPhi: {
        none: { loaiPhieu: LoaiPhieu.THANH_LY },
      },
    },
    include: {
      phong: {
        select: {
          tenPhong: true,
          maNhaTro: true,
          nhaTro: {
            select: { maTaiKhoan: true, tenNhaTro: true },
          },
        },
      },
    },
  });

  let createdCount = 0;
  for (const hd of contracts) {
    const phongUpper = formatTenPhongDisplay(hd.phong.tenPhong, true);
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    const tieuDe = `${phongUpper} đến ngày trả phòng (${formatDateVi(today)})`;
    const exists = await prisma.thongBao.findFirst({
      where: {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        maDoiTuong: hd.maHopDong,
        tieuDe,
      },
      select: { maThongBao: true },
    });
    if (exists) {
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await createNotificationInTx(tx, {
        maNhaTro: hd.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe,
        noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) có ngày chấm dứt ${formatDateVi(today)}. Vui lòng kiểm tra bàn giao trả phòng, chốt chỉ số cuối kỳ và lập phiếu thanh lý.`,
        maDoiTuong: hd.maHopDong,
        recipientAccountIds: [hd.phong.nhaTro.maTaiKhoan],
      });
    });
    createdCount += 1;
  }

  return createdCount;
}
