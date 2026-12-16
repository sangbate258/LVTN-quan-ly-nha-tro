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
  formatDateVi,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { prisma } from '../../lib/prisma.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';

interface ReminderContractItem {
  maHopDong: number;
  ngayKetThuc: Date | null;
  phong: {
    tenPhong: string;
    maNhaTro: number;
    nhaTro: {
      maTaiKhoan: number;
      tenNhaTro: string;
    };
  };
}

async function dispatchContractReminders<T extends ReminderContractItem>(
  contracts: T[],
  buildContent: (hd: T) => { tieuDe: string; noiDung: string },
): Promise<number> {
  if (contracts.length === 0) return 0;

  const contractIds = Array.from(new Set(contracts.map((c) => c.maHopDong)));
  const items = contracts.map((hd) => ({ hd, ...buildContent(hd) }));
  const titles = Array.from(new Set(items.map((item) => item.tieuDe)));

  const existingNotifications = await prisma.thongBao.findMany({
    where: {
      loaiThongBao: LoaiThongBao.HOP_DONG,
      maDoiTuong: { in: contractIds },
      tieuDe: { in: titles },
    },
    select: {
      maNhaTro: true,
      maDoiTuong: true,
      tieuDe: true,
    },
  });

  const existingKeys = new Set(
    existingNotifications.map((n) => `${n.maNhaTro}::${n.maDoiTuong ?? ''}::${n.tieuDe}`),
  );

  let createdCount = 0;
  for (const { hd, tieuDe, noiDung } of items) {
    const key = `${hd.phong.maNhaTro}::${hd.maHopDong}::${tieuDe}`;
    if (existingKeys.has(key)) {
      continue;
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT maHopDong FROM HOPDONG WHERE maHopDong = ${hd.maHopDong} FOR UPDATE
        `;
        const dup = await tx.thongBao.findFirst({
          where: {
            maNhaTro: hd.phong.maNhaTro,
            loaiThongBao: LoaiThongBao.HOP_DONG,
            maDoiTuong: hd.maHopDong,
            tieuDe,
          },
          select: { maThongBao: true },
        });
        if (dup) {
          return false;
        }
        await createNotificationInTx(tx, {
          maNhaTro: hd.phong.maNhaTro,
          loaiThongBao: LoaiThongBao.HOP_DONG,
          tieuDe,
          noiDung,
          maDoiTuong: hd.maHopDong,
          recipientAccountIds: [hd.phong.nhaTro.maTaiKhoan],
        });
        return true;
      });
      existingKeys.add(key);
      if (created) {
        createdCount += 1;
      }
    } catch (err) {
      console.error(
        `[REMINDER_ERROR] hopDong=${hd.maHopDong}:`,
        err instanceof Error ? err.message : 'Unknown error',
      );
    }
  }

  return createdCount;
}

const REMINDER_INCLUDE = {
  phong: {
    select: {
      tenPhong: true,
      maNhaTro: true,
      nhaTro: {
        select: { maTaiKhoan: true, tenNhaTro: true },
      },
    },
  },
} as const;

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
    include: REMINDER_INCLUDE,
  });

  return dispatchContractReminders(contracts, (hd) => {
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    return {
      tieuDe: `Hợp đồng ${phongLower} sắp hết hạn (${formatDateVi(targetEnd)})`,
      noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) sẽ kết thúc vào ngày ${formatDateVi(targetEnd)}. Bạn nên liên hệ khách thuê để trao đổi gia hạn hoặc trả phòng.`,
    };
  });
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
      ngayKetThuc: { not: null, lt: todayDate },
      phong: {
        nhaTro: { ngayLapPhieu: day },
      },
    },
    include: REMINDER_INCLUDE,
  });

  return dispatchContractReminders(contracts, (hd) => {
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    const endIso = hd.ngayKetThuc ? hd.ngayKetThuc.toISOString().slice(0, 10) : today;
    return {
      tieuDe: `Hợp đồng ${phongLower} đã quá hạn (${formatKyThangVi(kyThang)})`,
      noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) đã quá ngày kết thúc ${formatDateVi(endIso)} nhưng chưa gia hạn hoặc ghi ngày chấm dứt.`,
    };
  });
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
    include: REMINDER_INCLUDE,
  });

  return dispatchContractReminders(contracts, (hd) => {
    const phongUpper = formatTenPhongDisplay(hd.phong.tenPhong, true);
    const phongLower = formatTenPhongDisplay(hd.phong.tenPhong, false);
    return {
      tieuDe: `${phongUpper} đến ngày trả phòng (${formatDateVi(today)})`,
      noiDung: `Hợp đồng ${phongLower} (${hd.phong.nhaTro.tenNhaTro}) có ngày chấm dứt ${formatDateVi(today)}. Vui lòng kiểm tra bàn giao trả phòng, chốt chỉ số cuối kỳ và lập phiếu thanh lý.`,
    };
  });
}
