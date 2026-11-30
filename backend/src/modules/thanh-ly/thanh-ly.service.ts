import {
  BenChiuChiPhi,
  CachTinhDichVu,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiHinhAnhHopDong,
  LoaiKhoan,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  TrangThaiThanhToan,
} from '@lvtn/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  dayOfMonthDateOnly,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import {
  fetchFullContractInTx,
  fetchLandlordAuditLogs,
  serializeContractDetail,
} from '../hop-dong/hop-dong.service.js';
import { resolveContractOldMeterReadingInTx } from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import {
  fetchInvoiceWithRelations,
  serializeFullInvoiceDetail,
  sumRemainingOldDebtInTx,
  syncLiquidationOldDebtInTx,
} from '../phieu-bao-phi/phieu-bao-phi.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type { CreateThanhLyInput } from './thanh-ly.validation.js';

function formatVndPlain(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
}

function formatDateVi(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Tính tiền phòng tháng cuối khi thanh lý hợp đồng (2.3.1.32):
 * từ đầu tháng (hoặc ngày bắt đầu nếu cùng tháng) đến ngayChamDut tính cả hai đầu,
 * làm tròn một lần đến 1.000đ gần nhất và không vượt quá giá thuê tháng.
 */
export function computeLiquidationRoomRentLine(
  ngayBatDauIso: string,
  ngayChamDutIso: string,
  giaThue: number,
): { noiDung: string; donGia: number; soTien: number } {
  const startMonth = ngayBatDauIso.slice(0, 7);
  const endMonth = ngayChamDutIso.slice(0, 7);
  const fromDay = startMonth === endMonth ? dayOfMonthDateOnly(ngayBatDauIso) : 1;
  const toDay = dayOfMonthDateOnly(ngayChamDutIso);
  const soNgay = Math.max(1, toDay - fromDay + 1);
  const raw = Math.round((soNgay * giaThue) / 30 / 1000) * 1000;
  const amount = Math.min(giaThue, raw);

  const noiDung =
    fromDay === 1 && amount === giaThue && toDay >= 30
      ? `Tiền phòng tháng ${endMonth.slice(5, 7)}/${endMonth.slice(0, 4)}`
      : `Tiền phòng kỳ trả phòng (${soNgay} ngày × ${formatVndPlain(giaThue)} / 30)`;

  return {
    noiDung,
    donGia: amount,
    soTien: amount,
  };
}

interface LockedContractMeta {
  maHopDong: number;
  maPhong: number;
  maNhaTro: number;
  tenPhong: string;
  chuSoHuu: number;
  trangThai: string;
  ngayBatDau: Date;
  ngayDuKienTra: Date | null;
  ngayChamDut: Date | null;
}

async function lockContractRowInTx(
  tx: DbClient,
  maHopDong: number,
): Promise<LockedContractMeta> {
  const rows = await tx.$queryRaw<LockedContractMeta[]>`
    SELECT hd.maHopDong, hd.maPhong, p.maNhaTro, p.tenPhong, nt.maTaiKhoan AS chuSoHuu,
           hd.trangThai, hd.ngayBatDau, hd.ngayDuKienTra, hd.ngayChamDut
    FROM HOPDONG hd
    INNER JOIN PHONG p ON p.maPhong = hd.maPhong
    INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
    WHERE hd.maHopDong = ${maHopDong}
    FOR UPDATE`;

  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  return row;
}

async function resolveLatestRoomMetersInTx(
  tx: DbClient,
  maPhong: number,
): Promise<{ maxDien: number | null; maxNuoc: number | null }> {
  const agg = await tx.chiSoDienNuoc.aggregate({
    where: { maPhong },
    _max: { chiSoDien: true, chiSoNuoc: true },
  });
  return {
    maxDien: agg._max.chiSoDien ?? null,
    maxNuoc: agg._max.chiSoNuoc ?? null,
  };
}

async function getActiveTenantAccountIdsInTx(
  tx: DbClient,
  maHopDong: number,
): Promise<number[]> {
  const rows = await tx.thanhVienHopDong.findMany({
    where: {
      maHopDong,
      ngayRoi: null,
      maTaiKhoan: { not: null },
    },
    select: { maTaiKhoan: true },
  });
  return rows.map((r) => r.maTaiKhoan as number);
}

async function loadBillableContextInTx(
  tx: DbClient,
  maHopDong: number,
  ngayBatDauIso: string,
  ngayChamDutIso: string | null,
  giaThue: number,
  dichVuHopDong: Array<{
    soSuat: number;
    dichVu: {
      maDichVu: number;
      tenDichVu: string;
      loaiDichVu: string;
      cachTinh: string;
      donGia: Prisma.Decimal;
      trangThai: string;
    };
  }>,
) {
  const kyThangThanhLy = ngayChamDutIso ? ngayChamDutIso.slice(0, 7) : null;
  let thangChamDutDaCoPhieuThuong = false;

  if (kyThangThanhLy) {
    const existingIssued = await tx.phieuBaoPhi.findFirst({
      where: {
        maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: kyThangThanhLy,
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
      select: { maPhieu: true },
    });
    thangChamDutDaCoPhieuThuong = existingIssued !== null;
  }

  let dienDv: (typeof dichVuHopDong)[number]['dichVu'] | null = null;
  let nuocDv: (typeof dichVuHopDong)[number]['dichVu'] | null = null;
  const fixedServices: Array<{
    maDichVu: number;
    noiDung: string;
    soLuong: number;
    donGia: number;
    soTien: number;
  }> = [];

  for (const item of dichVuHopDong) {
    const dv = item.dichVu;
    if (dv.trangThai !== TrangThaiDichVu.DANG_DUNG) {
      continue;
    }
    if (dv.cachTinh === CachTinhDichVu.THEO_CHI_SO) {
      if (dv.loaiDichVu === LoaiDichVu.DIEN) dienDv = dv;
      if (dv.loaiDichVu === LoaiDichVu.NUOC) nuocDv = dv;
      continue;
    }

    const unitPrice = toVnd(dv.donGia);
    const qty = dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT ? item.soSuat : 1;
    fixedServices.push({
      maDichVu: dv.maDichVu,
      noiDung: dv.tenDichVu,
      soLuong: qty,
      donGia: unitPrice,
      soTien: qty * unitPrice,
    });
  }

  const tienPhongDuKien =
    ngayChamDutIso && !thangChamDutDaCoPhieuThuong
      ? computeLiquidationRoomRentLine(ngayBatDauIso, ngayChamDutIso, giaThue)
      : null;

  const dichVuCoDinhDuKien = thangChamDutDaCoPhieuThuong ? [] : fixedServices;

  const incidents = await tx.suCo.findMany({
    where: {
      maHopDong,
      trangThai: TrangThaiSuCo.HOAN_TAT,
      benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      chiPhi: { not: null },
      chiTietPhieu: null,
    },
    orderBy: [{ maSuCo: 'asc' }],
  });

  return {
    kyThangThanhLy,
    thangChamDutDaCoPhieuThuong,
    dienDv,
    nuocDv,
    tienPhongDuKien,
    dichVuCoDinhDuKien,
    incidents,
  };
}

/** Khách thuê đang ở gửi hoặc cập nhật ngày dự kiến trả phòng (2.3.1.31). */
export async function submitTenantCheckoutRequest(
  maHopDong: number,
  maTaiKhoan: number,
  ngayDuKienTra: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const locked = await lockContractRowInTx(tx, maHopDong);
    if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng đã thanh lý, không thể gửi yêu cầu trả phòng.',
      );
    }

    const membership = await tx.thanhVienHopDong.findFirst({
      where: { maHopDong, maTaiKhoan, ngayRoi: null },
      select: { maThanhVien: true, hoTen: true },
    });
    if (!membership) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Chỉ thành viên đang cư trú trong hợp đồng mới được báo trả phòng.',
      );
    }

    const existingThanhLy = await tx.phieuBaoPhi.findFirst({
      where: { maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
      select: { maPhieu: true },
    });
    if (existingThanhLy) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng đã có phiếu thanh lý nên không thể thay đổi ngày báo trả.',
      );
    }

    const todayVN = todayVietnamDateOnly(now);
    if (ngayDuKienTra < todayVN) {
      throw new AppError(
        400,
        'NGAY_TRA_PHONG_KHONG_HOP_LE',
        'Ngày dự kiến trả phòng không được sớm hơn ngày hiện tại.',
      );
    }

    await tx.hopDong.update({
      where: { maHopDong },
      data: { ngayDuKienTra: isoDateOnlyToDate(ngayDuKienTra) },
    });

    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Phòng ${locked.tenPhong} báo dự kiến trả phòng`,
      noiDung: `${membership.hoTen} (phòng ${locked.tenPhong}) đã gửi yêu cầu dự kiến trả phòng vào ngày ${formatDateVi(ngayDuKienTra)}. Vui lòng kiểm tra và xác nhận ngày chấm dứt hợp đồng.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: [locked.chuSoHuu],
    });

    const full = await fetchFullContractInTx(tx, maHopDong);
    return serializeContractDetail(full!, maTaiKhoan, 'KHACH_THUE', []);
  });
}

/** Chủ trọ xác nhận / ghi nhận / đổi ngày chấm dứt hợp đồng (2.3.1.31). */
export async function setLandlordTerminationDate(
  maHopDong: number,
  maTaiKhoan: number,
  ngayChamDut: string,
) {
  return prisma.$transaction(async (tx) => {
    const locked = await lockContractRowInTx(tx, maHopDong);
    if (locked.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác hợp đồng này.');
    }
    if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng đã thanh lý, không thể cập nhật ngày chấm dứt.',
      );
    }

    const existingThanhLy = await tx.phieuBaoPhi.findFirst({
      where: { maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
      select: { maPhieu: true },
    });
    if (existingThanhLy) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Đã lập phiếu thanh lý nên không thể đổi ngày chấm dứt. Nếu phiếu còn ở trạng thái Nháp, hãy xóa phiếu nháp trước.',
      );
    }

    const startIso = dateToIsoDateOnly(locked.ngayBatDau);
    if (ngayChamDut < startIso) {
      throw new AppError(
        400,
        'NGAY_CHAM_DUT_KHONG_HOP_LE',
        `Ngày chấm dứt hợp đồng phải từ ngày bắt đầu hợp đồng (${formatDateVi(startIso)}) trở đi.`,
      );
    }

    await tx.hopDong.update({
      where: { maHopDong },
      data: { ngayChamDut: isoDateOnlyToDate(ngayChamDut) },
    });

    const tenantAccountIds = await getActiveTenantAccountIdsInTx(tx, maHopDong);
    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Xác nhận ngày trả phòng ${locked.tenPhong}`,
      noiDung: `Chủ trọ đã ghi nhận ngày chấm dứt hợp đồng phòng ${locked.tenPhong} là ${formatDateVi(ngayChamDut)}. Hợp đồng vẫn hiệu lực cho tới khi phát hành phiếu thanh lý.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: tenantAccountIds,
    });

    const full = await fetchFullContractInTx(tx, maHopDong);
    const logs = await fetchLandlordAuditLogs(tx, maHopDong);
    return serializeContractDetail(full!, maTaiKhoan, 'CHU_TRO', logs);
  });
}

/** Chủ trọ hủy báo trả phòng, xóa ngayDuKienTra và ngayChamDut (2.3.1.31). */
export async function cancelCheckoutNotice(maHopDong: number, maTaiKhoan: number) {
  return prisma.$transaction(async (tx) => {
    const locked = await lockContractRowInTx(tx, maHopDong);
    if (locked.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác hợp đồng này.');
    }
    if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng đã thanh lý, không thể hủy báo trả.',
      );
    }

    const existingThanhLy = await tx.phieuBaoPhi.findFirst({
      where: { maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
      select: { maPhieu: true },
    });
    if (existingThanhLy) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng đã có phiếu thanh lý nên không thể hủy báo trả. Nếu phiếu thanh lý còn ở trạng thái Nháp, hãy xóa phiếu nháp trước.',
      );
    }

    if (!locked.ngayDuKienTra && !locked.ngayChamDut) {
      throw new AppError(
        409,
        'CHUA_BAO_TRA_PHONG',
        'Hợp đồng chưa có yêu cầu hoặc lịch trả phòng nào để hủy.',
      );
    }

    await tx.hopDong.update({
      where: { maHopDong },
      data: {
        ngayDuKienTra: null,
        ngayChamDut: null,
      },
    });

    const tenantAccountIds = await getActiveTenantAccountIdsInTx(tx, maHopDong);
    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Đã hủy lịch trả phòng ${locked.tenPhong}`,
      noiDung: `Chủ trọ đã hủy thông báo trả phòng của phòng ${locked.tenPhong}. Hợp đồng tiếp tục hiệu lực bình thường.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: tenantAccountIds,
    });

    const full = await fetchFullContractInTx(tx, maHopDong);
    const logs = await fetchLandlordAuditLogs(tx, maHopDong);
    return serializeContractDetail(full!, maTaiKhoan, 'CHU_TRO', logs);
  });
}

/** Lấy dữ liệu chuẩn bị cho màn Trả phòng & Thanh lý SCR-43 (2.3.1.32). */
export async function getThanhLyChuanBi(
  maHopDong: number,
  maTaiKhoan: number,
  now = new Date(),
) {
  const contract = await fetchFullContractInTx(prisma, maHopDong);
  if (!contract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (contract.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập hợp đồng này.');
  }

  const todayVN = todayVietnamDateOnly(now);
  const ngayBatDauIso = dateToIsoDateOnly(contract.ngayBatDau);
  const ngayKetThucIso = dateToIsoDateOnly(contract.ngayKetThuc);
  const ngayDuKienTraIso = contract.ngayDuKienTra ? dateToIsoDateOnly(contract.ngayDuKienTra) : null;
  const ngayChamDutIso = contract.ngayChamDut ? dateToIsoDateOnly(contract.ngayChamDut) : null;
  const giaThue = toVnd(contract.giaThue);
  const tienCoc = toVnd(contract.tienCoc);

  const rawThanhLy = contract.phieuBaoPhi[0] ?? null;
  const coPhieuThanhLy = rawThanhLy
    ? {
        maPhieu: rawThanhLy.maPhieu,
        kyThang: rawThanhLy.kyThang,
        trangThai: rawThanhLy.trangThai as TrangThaiPhieuBaoPhi,
        ngayPhatHanh: rawThanhLy.ngayPhatHanh
          ? dateToIsoDateOnly(rawThanhLy.ngayPhatHanh)
          : null,
      }
    : null;

  let lyDoChuaTheLap: string | null = null;
  if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    lyDoChuaTheLap = 'Hợp đồng này đã được thanh lý.';
  } else if (coPhieuThanhLy) {
    lyDoChuaTheLap = 'Hợp đồng đã có phiếu thanh lý.';
  } else if (!ngayChamDutIso) {
    lyDoChuaTheLap = 'Cần ghi nhận ngày chấm dứt hợp đồng trước khi lập phiếu thanh lý.';
  } else if (ngayChamDutIso > todayVN) {
    lyDoChuaTheLap = `Chỉ được lập phiếu thanh lý từ ngày chấm dứt (${formatDateVi(ngayChamDutIso)}) trở đi.`;
  }

  const billable = await loadBillableContextInTx(
    prisma,
    maHopDong,
    ngayBatDauIso,
    ngayChamDutIso,
    giaThue,
    contract.dichVuHopDong,
  );

  const oldDien = billable.dienDv
    ? await resolveContractOldMeterReadingInTx(prisma, maHopDong, LoaiDichVu.DIEN)
    : null;
  const oldNuoc = billable.nuocDv
    ? await resolveContractOldMeterReadingInTx(prisma, maHopDong, LoaiDichVu.NUOC)
    : null;
  const latestRoomMeters = await resolveLatestRoomMetersInTx(prisma, contract.maPhong);

  const minDien =
    billable.dienDv === null
      ? null
      : oldDien === null && latestRoomMeters.maxDien === null
        ? 0
        : Math.max(oldDien ?? 0, latestRoomMeters.maxDien ?? 0);
  const minNuoc =
    billable.nuocDv === null
      ? null
      : oldNuoc === null && latestRoomMeters.maxNuoc === null
        ? 0
        : Math.max(oldNuoc ?? 0, latestRoomMeters.maxNuoc ?? 0);

  const congNoCu = await sumRemainingOldDebtInTx(prisma, maHopDong);

  const [soPhieuNhapSeBiXoa, soBaoChuyenKhoanChoDuyet] = await Promise.all([
    prisma.phieuBaoPhi.count({
      where: {
        maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        trangThai: TrangThaiPhieuBaoPhi.NHAP,
      },
    }),
    prisma.thanhToan.count({
      where: {
        trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
        phieuBaoPhi: {
          maHopDong,
          trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
        },
      },
    }),
  ]);

  const banDau =
    contract.chiSoDienNuoc.find((cs) => cs.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) ?? null;

  return {
    maHopDong: contract.maHopDong,
    tenPhong: contract.phong.tenPhong,
    khuDay: contract.phong.khuDay,
    tenNhaTro: contract.phong.nhaTro.tenNhaTro,
    ngayBatDau: ngayBatDauIso,
    ngayKetThuc: ngayKetThucIso,
    ngayDuKienTra: ngayDuKienTraIso,
    ngayChamDut: ngayChamDutIso,
    giaThue,
    tienCoc,
    trangThai: contract.trangThai as TrangThaiHopDong,
    todayVN,
    coPhieuThanhLy,
    coTheLapThanhLy: lyDoChuaTheLap === null,
    lyDoChuaTheLap,
    banGiaoNhan: {
      ghiChuBanGiaoNhan: contract.ghiChuBanGiaoNhan,
      hinhAnhBanGiaoNhan: contract.hinhAnh
        .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_NHAN)
        .map((img) => ({ maHinhAnh: img.maHinhAnh, duongDan: img.duongDan })),
      chiSoBanDau: banDau
        ? {
            maChiSo: banDau.maChiSo,
            ngayGhi: dateToIsoDateOnly(banDau.ngayGhi),
            chiSoDien: banDau.chiSoDien,
            chiSoNuoc: banDau.chiSoNuoc,
            hinhAnhDien: banDau.hinhAnhDien,
            hinhAnhNuoc: banDau.hinhAnhNuoc,
          }
        : null,
    },
    congTo: {
      coDienCongTo: billable.dienDv !== null,
      coNuocCongTo: billable.nuocDv !== null,
      tenDichVuDien: billable.dienDv?.tenDichVu ?? null,
      tenDichVuNuoc: billable.nuocDv?.tenDichVu ?? null,
      donGiaDien: billable.dienDv ? toVnd(billable.dienDv.donGia) : null,
      donGiaNuoc: billable.nuocDv ? toVnd(billable.nuocDv.donGia) : null,
      chiSoDienCuHopDong: oldDien,
      chiSoNuocCuHopDong: oldNuoc,
      chiSoDienToiThieu: minDien,
      chiSoNuocToiThieu: minNuoc,
    },
    kyThangThanhLy: billable.kyThangThanhLy,
    thangChamDutDaCoPhieuThuong: billable.thangChamDutDaCoPhieuThuong,
    tienPhongDuKien: billable.tienPhongDuKien,
    dichVuCoDinhDuKien: billable.dichVuCoDinhDuKien,
    suCoChuaTinh: billable.incidents.map((sc) => ({
      maSuCo: sc.maSuCo,
      moTa: sc.moTa,
      chiPhi: toVnd(sc.chiPhi!),
      ngayHoanTat: sc.ngayHoanTat ? dateToIsoDateOnly(sc.ngayHoanTat) : null,
    })),
    congNoCu,
    soPhieuNhapSeBiXoa,
    soBaoChuyenKhoanChoDuyet,
  };
}

/** Ghi nhận bàn giao trả phòng, chốt chỉ số cuối kỳ và lập phiếu thanh lý NHAP (2.3.1.32). */
export async function createThanhLyDraft(
  maHopDong: number,
  maTaiKhoan: number,
  input: CreateThanhLyInput,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const locked = await lockContractRowInTx(tx, maHopDong);
    if (locked.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác hợp đồng này.');
    }
    if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng này đã được thanh lý.',
      );
    }

    const hd = await tx.hopDong.findUnique({
      where: { maHopDong },
      include: {
        dichVuHopDong: {
          include: { dichVu: true },
          orderBy: { maDichVu: 'asc' },
        },
      },
    });
    if (!hd) {
      throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
    }

    const todayVN = todayVietnamDateOnly(now);
    const ngayBatDauIso = dateToIsoDateOnly(hd.ngayBatDau);
    if (!hd.ngayChamDut) {
      throw new AppError(
        400,
        'CHUA_CO_NGAY_CHAM_DUT',
        'Vui lòng ghi nhận ngày chấm dứt hợp đồng trước khi lập phiếu thanh lý.',
      );
    }
    const ngayChamDutIso = dateToIsoDateOnly(hd.ngayChamDut);
    if (ngayChamDutIso > todayVN) {
      throw new AppError(
        400,
        'CHUA_DEN_NGAY_CHAM_DUT',
        `Chỉ được lập phiếu thanh lý khi ngày chấm dứt (${formatDateVi(ngayChamDutIso)}) đã đến hoặc đã qua.`,
      );
    }

    const existingThanhLy = await tx.phieuBaoPhi.findFirst({
      where: { maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
      select: { maPhieu: true },
    });
    if (existingThanhLy) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng này đã có phiếu thanh lý.',
      );
    }

    const ngayBanGiaoTraIso = input.ngayBanGiaoTra ?? todayVN;
    if (ngayBanGiaoTraIso < ngayBatDauIso || ngayBanGiaoTraIso > todayVN) {
      throw new AppError(
        400,
        'NGAY_BAN_GIAO_KHONG_HOP_LE',
        'Ngày bàn giao trả phòng phải từ ngày bắt đầu hợp đồng đến ngày hiện tại.',
      );
    }

    const giaThue = toVnd(hd.giaThue);
    const tienCoc = toVnd(hd.tienCoc);
    const billable = await loadBillableContextInTx(
      tx,
      maHopDong,
      ngayBatDauIso,
      ngayChamDutIso,
      giaThue,
      hd.dichVuHopDong,
    );

    const oldDien = billable.dienDv
      ? await resolveContractOldMeterReadingInTx(tx, maHopDong, LoaiDichVu.DIEN)
      : null;
    const oldNuoc = billable.nuocDv
      ? await resolveContractOldMeterReadingInTx(tx, maHopDong, LoaiDichVu.NUOC)
      : null;
    const latestRoomMeters = await resolveLatestRoomMetersInTx(tx, hd.maPhong);

    if (billable.dienDv) {
      if (input.chiSoDienCuoi === undefined || input.chiSoDienCuoi === null) {
        throw new AppError(
          400,
          'THIEU_CHI_SO_CUOI',
          'Vui lòng nhập chỉ số điện cuối kỳ khi trả phòng.',
        );
      }
      const minDien =
        oldDien === null && latestRoomMeters.maxDien === null
          ? 0
          : Math.max(oldDien ?? 0, latestRoomMeters.maxDien ?? 0);
      if (input.chiSoDienCuoi < minDien) {
        throw new AppError(
          400,
          'CHI_SO_CUOI_NHO_HON_TRUOC',
          `Chỉ số điện cuối kỳ (${input.chiSoDienCuoi}) không được nhỏ hơn chỉ số gần nhất (${minDien}).`,
        );
      }
    }

    if (billable.nuocDv) {
      if (input.chiSoNuocCuoi === undefined || input.chiSoNuocCuoi === null) {
        throw new AppError(
          400,
          'THIEU_CHI_SO_CUOI',
          'Vui lòng nhập chỉ số nước cuối kỳ khi trả phòng.',
        );
      }
      const minNuoc =
        oldNuoc === null && latestRoomMeters.maxNuoc === null
          ? 0
          : Math.max(oldNuoc ?? 0, latestRoomMeters.maxNuoc ?? 0);
      if (input.chiSoNuocCuoi < minNuoc) {
        throw new AppError(
          400,
          'CHI_SO_CUOI_NHO_HON_TRUOC',
          `Chỉ số nước cuối kỳ (${input.chiSoNuocCuoi}) không được nhỏ hơn chỉ số gần nhất (${minNuoc}).`,
        );
      }
    }

    // Xóa các phiếu định kỳ NHAP chưa phát hành của hợp đồng trước khi lập thanh lý (2.3.1.32)
    const draftPeriodicIds = (
      await tx.phieuBaoPhi.findMany({
        where: {
          maHopDong,
          loaiPhieu: LoaiPhieu.DINH_KY,
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
        },
        select: { maPhieu: true },
      })
    ).map((p) => p.maPhieu);

    if (draftPeriodicIds.length > 0) {
      await tx.chiTietPhieu.deleteMany({
        where: { maPhieu: { in: draftPeriodicIds } },
      });
      await tx.phieuBaoPhi.deleteMany({
        where: { maPhieu: { in: draftPeriodicIds } },
      });
    }

    await tx.hopDong.update({
      where: { maHopDong },
      data: {
        ngayBanGiaoTra: isoDateOnlyToDate(ngayBanGiaoTraIso),
        ghiChuBanGiaoTra: input.ghiChuBanGiaoTra ?? null,
      },
    });

    await tx.hinhAnhHopDong.deleteMany({
      where: {
        maHopDong,
        loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_TRA,
      },
    });
    if (input.hinhAnhBanGiaoTra.length > 0) {
      await tx.hinhAnhHopDong.createMany({
        data: input.hinhAnhBanGiaoTra.map((duongDan) => ({
          maHopDong,
          loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_TRA,
          duongDan,
        })),
      });
    }

    const traPhongChiSo =
      billable.dienDv || billable.nuocDv
        ? await tx.chiSoDienNuoc.create({
            data: {
              maPhong: hd.maPhong,
              maHopDong,
              loaiGhiNhan: LoaiGhiNhanChiSo.TRA_PHONG,
              kyThang: null,
              ngayGhi: isoDateOnlyToDate(ngayBanGiaoTraIso),
              chiSoDien: billable.dienDv ? (input.chiSoDienCuoi ?? null) : null,
              chiSoNuoc: billable.nuocDv ? (input.chiSoNuocCuoi ?? null) : null,
              hinhAnhDien: billable.dienDv ? (input.hinhAnhDienCuoi ?? null) : null,
              hinhAnhNuoc: billable.nuocDv ? (input.hinhAnhNuocCuoi ?? null) : null,
            },
          })
        : null;

    const phieu = await tx.phieuBaoPhi.create({
      data: {
        maHopDong,
        loaiPhieu: LoaiPhieu.THANH_LY,
        kyThang: billable.kyThangThanhLy!,
        trangThai: TrangThaiPhieuBaoPhi.NHAP,
      },
    });

    if (billable.tienPhongDuKien) {
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          loaiKhoan: LoaiKhoan.TIEN_PHONG,
          noiDung: billable.tienPhongDuKien.noiDung,
          soLuong: 1,
          donGia: billable.tienPhongDuKien.donGia,
          soTien: billable.tienPhongDuKien.soTien,
        },
      });
    }

    for (const svc of billable.dichVuCoDinhDuKien) {
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: svc.maDichVu,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: svc.noiDung,
          soLuong: svc.soLuong,
          donGia: svc.donGia,
          soTien: svc.soTien,
        },
      });
    }

    if (billable.dienDv && traPhongChiSo) {
      const finalVal = input.chiSoDienCuoi!;
      const oldVal = oldDien ?? finalVal;
      const consumed = finalVal - oldVal;
      const unitPrice = toVnd(billable.dienDv.donGia);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: billable.dienDv.maDichVu,
          maChiSo: traPhongChiSo.maChiSo,
          chiSoCu: oldVal,
          chiSoMoi: finalVal,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: `${billable.dienDv.tenDichVu} (chốt trả phòng)`,
          soLuong: consumed,
          donGia: unitPrice,
          soTien: consumed * unitPrice,
        },
      });
    }

    if (billable.nuocDv && traPhongChiSo) {
      const finalVal = input.chiSoNuocCuoi!;
      const oldVal = oldNuoc ?? finalVal;
      const consumed = finalVal - oldVal;
      const unitPrice = toVnd(billable.nuocDv.donGia);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: billable.nuocDv.maDichVu,
          maChiSo: traPhongChiSo.maChiSo,
          chiSoCu: oldVal,
          chiSoMoi: finalVal,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: `${billable.nuocDv.tenDichVu} (chốt trả phòng)`,
          soLuong: consumed,
          donGia: unitPrice,
          soTien: consumed * unitPrice,
        },
      });
    }

    for (const sc of billable.incidents) {
      const cost = toVnd(sc.chiPhi!);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maSuCo: sc.maSuCo,
          loaiKhoan: LoaiKhoan.SU_CO,
          noiDung: `Chi phí sự cố #${sc.maSuCo}: ${sc.moTa.slice(0, 180)}`,
          soLuong: 1,
          donGia: cost,
          soTien: cost,
        },
      });
    }

    await syncLiquidationOldDebtInTx(tx, maHopDong, phieu.maPhieu);

    const depositDeduction = tienCoc > 0 ? -tienCoc : 0;
    await tx.chiTietPhieu.create({
      data: {
        maPhieu: phieu.maPhieu,
        loaiKhoan: LoaiKhoan.KHAU_TRU_COC,
        noiDung: 'Khấu trừ tiền cọc',
        soLuong: 1,
        donGia: depositDeduction,
        soTien: depositDeduction,
      },
    });

    const full = await fetchInvoiceWithRelations(tx, phieu.maPhieu);
    return serializeFullInvoiceDetail(tx, full!, 'CHU_TRO');
  });
}
