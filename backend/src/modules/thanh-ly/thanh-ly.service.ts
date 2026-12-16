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
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  TrangThaiThanhToan,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  dayOfMonthDateOnly,
  daysInMonthKyThang,
  formatDateVi,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain, toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { normalizeMeterImages, toDbMeterImages } from '../../lib/upload.js';
import {
  getContractMinMeterMonth,
  selectContractMeterSegment,
} from '../chi-so/chi-so.service.js';
import {
  fetchFullContractInTx,
  fetchLandlordAuditLogs,
  getInitialMeterLockStatus,
  serializeContractDetail,
} from '../hop-dong/hop-dong.service.js';
import {
  computeProratedRentAmount,
  isExistingTenantInitialSkipMonth,
  lockUnbilledTenantIncidentsInTx,
  resolveContractOldMeterReadingInTx,
} from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import {
  fetchInvoiceWithRelations,
  serializeFullInvoiceDetail,
  sumRemainingOldDebtInTx,
  syncLiquidationOldDebtInTx,
} from '../phieu-bao-phi/phieu-bao-phi.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type { CreateThanhLyInput } from './thanh-ly.validation.js';

/**
 * Tính tiền phòng tháng cuối khi thanh lý hợp đồng (2.3.1.32):
 * từ đầu tháng (hoặc ngày bắt đầu nếu cùng tháng) đến ngayChamDut tính cả hai đầu,
 * chia theo số ngày thực tế của tháng (28/29/30/31), làm tròn một lần đến 1.000đ gần nhất
 * và không vượt quá giá thuê tháng (ở trọn tháng đến ngày cuối tháng = đúng giá thuê tháng).
 */
export function computeLiquidationRoomRentLine(
  ngayBatDauIso: string,
  ngayChamDutIso: string,
  giaThue: number,
): { noiDung: string; donGia: number; soTien: number } {
  const startMonth = ngayBatDauIso.slice(0, 7);
  const endMonth = ngayChamDutIso.slice(0, 7);
  const daysInMonth = daysInMonthKyThang(endMonth);
  const fromDay = startMonth === endMonth ? dayOfMonthDateOnly(ngayBatDauIso) : 1;
  const toDay = dayOfMonthDateOnly(ngayChamDutIso);
  const soNgay = Math.max(1, toDay - fromDay + 1);

  if (fromDay === 1 && toDay === daysInMonth) {
    return {
      noiDung: `Tiền phòng tháng ${endMonth.slice(5, 7)}/${endMonth.slice(0, 4)}`,
      donGia: giaThue,
      soTien: giaThue,
    };
  }

  const amount = computeProratedRentAmount(soNgay, giaThue, daysInMonth);
  return {
    noiDung: `Tiền phòng kỳ trả phòng (${soNgay} ngày × ${formatVndPlain(giaThue)} / ${daysInMonth})`,
    donGia: amount,
    soTien: amount,
  };
}

function validateFinalMeterReading(
  labelLower: string,
  errorCodeLimit: 'TIEN_DIEN_VUOT_GIOI_HAN' | 'TIEN_NUOC_VUOT_GIOI_HAN',
  errorLabelLimit: string,
  val: number | null | undefined,
  oldReading: number,
  latestReading: number | null,
  donGia: Prisma.Decimal,
): void {
  if (val === undefined || val === null) {
    throw new AppError(
      400,
      'THIEU_CHI_SO_CUOI',
      `Vui lòng nhập chỉ số ${labelLower} cuối kỳ khi trả phòng.`,
    );
  }
  const minVal = Math.max(oldReading, latestReading ?? 0);
  if (val < minVal) {
    throw new AppError(
      400,
      'CHI_SO_CUOI_NHO_HON_TRUOC',
      `Chỉ số ${labelLower} cuối kỳ (${val}) không được nhỏ hơn chỉ số gần nhất (${minVal}).`,
    );
  }
  const consumed = val - oldReading;
  if (consumed * toVnd(donGia) > 999_999_999_999) {
    throw new AppError(
      400,
      errorCodeLimit,
      `${errorLabelLimit} tính từ chỉ số cuối kỳ vượt quá giới hạn cho phép.`,
    );
  }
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
  // Khóa PHONG trước HOPDONG theo thứ tự toàn cục (tránh deadlock với adjustRentBatch / publishPhieu)
  const ref = await tx.hopDong.findUnique({
    where: { maHopDong },
    select: { maPhong: true },
  });
  if (!ref) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  await tx.$queryRaw`
    SELECT maPhong FROM PHONG WHERE maPhong = ${ref.maPhong} FOR UPDATE
  `;

  const rows = await tx.$queryRaw<LockedContractMeta[]>`
    SELECT hd.maHopDong, hd.maPhong, p.maNhaTro, p.tenPhong, nt.maTaiKhoan AS chuSoHuu,
           hd.trangThai, hd.ngayBatDau, hd.ngayDuKienTra, hd.ngayChamDut
    FROM HOPDONG hd
    INNER JOIN PHONG p ON p.maPhong = hd.maPhong
    INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
    WHERE hd.maHopDong = ${maHopDong}
    FOR UPDATE OF hd`;

  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  return row;
}

async function resolveLatestContractMetersInTx(
  tx: DbClient,
  hd: { maHopDong: number; maPhong: number; ngayBatDau: Date; ngayTao: Date },
): Promise<{ maxDien: number | null; maxNuoc: number | null }> {
  const minContractMonth = getContractMinMeterMonth(hd);
  const allApprovedRows = await tx.chiSoDienNuoc.findMany({
    where: {
      maPhong: hd.maPhong,
      trangThai: TrangThaiDuyet.DA_DUYET,
    },
    orderBy: [{ ngayGhi: 'desc' }, { maChiSo: 'desc' }],
  });
  const scopedRows = selectContractMeterSegment(allApprovedRows, {
    targetHopDongId: hd.maHopDong,
    minContractMonth,
  });

  let maxDien: number | null = null;
  let maxNuoc: number | null = null;
  for (const row of scopedRows) {
    if (row.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG) continue;
    if (row.chiSoDien !== null && (maxDien === null || row.chiSoDien > maxDien)) {
      maxDien = row.chiSoDien;
    }
    if (row.chiSoNuoc !== null && (maxNuoc === null || row.chiSoNuoc > maxNuoc)) {
      maxNuoc = row.chiSoNuoc;
    }
  }

  return { maxDien, maxNuoc };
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
  ngayTaoIso: string,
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
  const startMonth = ngayBatDauIso.slice(0, 7);
  const entryMonth = ngayTaoIso.slice(0, 7);
  // Quyết định 5A: Hợp đồng cũ (bắt đầu trước tháng nhập) thanh lý ngay trong tháng nhập -> không tự cộng tiền phòng/dịch vụ cố định tháng nhập.
  const boQuaThangNhapLieu = Boolean(
    kyThangThanhLy && isExistingTenantInitialSkipMonth(startMonth, entryMonth, kyThangThanhLy),
  );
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

  const skipRentAndFixed = thangChamDutDaCoPhieuThuong || boQuaThangNhapLieu;
  const tienPhongDuKien =
    ngayChamDutIso && !skipRentAndFixed
      ? computeLiquidationRoomRentLine(ngayBatDauIso, ngayChamDutIso, giaThue)
      : null;

  const dichVuCoDinhDuKien = skipRentAndFixed ? [] : fixedServices;

  const incidents = await tx.suCo.findMany({
    where: {
      maHopDong,
      trangThai: TrangThaiSuCo.HOAN_TAT,
      benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      chiPhi: { not: null },
      OR: [
        { chiTietPhieu: null },
        {
          chiTietPhieu: {
            phieuBaoPhi: {
              maHopDong,
              loaiPhieu: LoaiPhieu.DINH_KY,
              trangThai: TrangThaiPhieuBaoPhi.NHAP,
            },
          },
        },
      ],
    },
    orderBy: [{ maSuCo: 'asc' }],
  });

  return {
    kyThangThanhLy,
    thangChamDutDaCoPhieuThuong,
    boQuaThangNhapLieu,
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
      select: { maThanhVien: true, hoTen: true, laNguoiDungTen: true },
    });
    if (!membership) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Chỉ thành viên đang cư trú trong hợp đồng mới được báo trả phòng.',
      );
    }
    if (!membership.laNguoiDungTen) {
      throw new AppError(
        403,
        'CHI_NGUOI_DUNG_TEN_BAO_TRA',
        'Chỉ người đứng tên hợp đồng mới có quyền gửi hoặc đổi yêu cầu trả phòng.',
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

    if (locked.ngayChamDut !== null) {
      throw new AppError(
        409,
        'DA_XAC_NHAN_NGAY_CHAM_DUT',
        'Chủ trọ đã xác nhận ngày chấm dứt hợp đồng. Vui lòng liên hệ chủ trọ nếu cần thay đổi.',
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

    const phongUpper = formatTenPhongDisplay(locked.tenPhong, true);
    const phongLower = formatTenPhongDisplay(locked.tenPhong, false);
    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `${phongUpper} báo dự kiến trả phòng`,
      noiDung: `${membership.hoTen} (${phongLower}) đã gửi yêu cầu dự kiến trả phòng vào ngày ${formatDateVi(ngayDuKienTra)}. Vui lòng kiểm tra và xác nhận ngày chấm dứt hợp đồng.`,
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

    const latestIssuedPeriodic = await tx.phieuBaoPhi.findFirst({
      where: {
        maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
      orderBy: [{ kyThang: 'desc' }],
      select: { kyThang: true },
    });
    if (latestIssuedPeriodic && ngayChamDut.slice(0, 7) < latestIssuedPeriodic.kyThang) {
      throw new AppError(
        400,
        'NGAY_CHAM_DUT_TRUOC_KY_DA_PHAT_HANH',
        `Hợp đồng đã có phiếu định kỳ phát hành đến ${formatKyThangVi(latestIssuedPeriodic.kyThang)}, ngày chấm dứt không được sớm hơn kỳ này.`,
      );
    }

    await tx.hopDong.update({
      where: { maHopDong },
      data: { ngayChamDut: isoDateOnlyToDate(ngayChamDut) },
    });

    const phongLower = formatTenPhongDisplay(locked.tenPhong, false);
    const tenantAccountIds = await getActiveTenantAccountIdsInTx(tx, maHopDong);
    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Xác nhận ngày trả ${phongLower}`,
      noiDung: `Chủ trọ đã ghi nhận ngày chấm dứt hợp đồng ${phongLower} là ${formatDateVi(ngayChamDut)}. Hợp đồng vẫn hiệu lực cho tới khi phát hành phiếu thanh lý.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: tenantAccountIds,
    });

    const full = await fetchFullContractInTx(tx, maHopDong);
    const [logs, initMeterLock] = await Promise.all([
      fetchLandlordAuditLogs(tx, maHopDong),
      getInitialMeterLockStatus(tx, maHopDong),
    ]);
    return serializeContractDetail(full!, maTaiKhoan, 'CHU_TRO', logs, initMeterLock);
  });
}

/** Chủ trọ hoặc Khách thuê (trước khi Chủ trọ xác nhận ngày chấm dứt) hủy báo trả phòng (2.3.1.31). */
export async function cancelCheckoutNotice(maHopDong: number, maTaiKhoan: number) {
  return prisma.$transaction(async (tx) => {
    const locked = await lockContractRowInTx(tx, maHopDong);
    const isLandlord = locked.chuSoHuu === maTaiKhoan;
    let tenantMember: { maThanhVien: number; hoTen: string; laNguoiDungTen: boolean } | null = null;

    if (!isLandlord) {
      tenantMember = await tx.thanhVienHopDong.findFirst({
        where: { maHopDong, maTaiKhoan, ngayRoi: null },
        select: { maThanhVien: true, hoTen: true, laNguoiDungTen: true },
      });
      if (!tenantMember) {
        throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác hợp đồng này.');
      }
      if (!tenantMember.laNguoiDungTen) {
        throw new AppError(
          403,
          'CHI_NGUOI_DUNG_TEN_BAO_TRA',
          'Chỉ người đứng tên hợp đồng mới có quyền hủy yêu cầu trả phòng.',
        );
      }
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

    const phongLower = formatTenPhongDisplay(locked.tenPhong, false);

    if (!isLandlord) {
      if (locked.ngayChamDut !== null) {
        throw new AppError(
          409,
          'DA_XAC_NHAN_NGAY_CHAM_DUT',
          'Chủ trọ đã xác nhận ngày chấm dứt hợp đồng. Vui lòng liên hệ Chủ trọ nếu muốn hủy lịch trả phòng.',
        );
      }
      if (!locked.ngayDuKienTra) {
        throw new AppError(
          409,
          'CHUA_BAO_TRA_PHONG',
          'Hợp đồng chưa có yêu cầu dự kiến trả phòng nào để hủy.',
        );
      }

      await tx.hopDong.update({
        where: { maHopDong },
        data: { ngayDuKienTra: null },
      });

      await createNotificationInTx(tx, {
        maNhaTro: locked.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `${formatTenPhongDisplay(locked.tenPhong, true)} hủy báo trả phòng`,
        noiDung: `${tenantMember!.hoTen} (${phongLower}) đã hủy yêu cầu dự kiến trả phòng. Hợp đồng tiếp tục hiệu lực bình thường.`,
        maDoiTuong: maHopDong,
        recipientAccountIds: [locked.chuSoHuu],
      });

      const full = await fetchFullContractInTx(tx, maHopDong);
      return serializeContractDetail(full!, maTaiKhoan, 'KHACH_THUE', []);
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
      tieuDe: `Đã hủy lịch trả ${phongLower}`,
      noiDung: `Chủ trọ đã hủy thông báo trả phòng của ${phongLower}. Hợp đồng tiếp tục hiệu lực bình thường.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: tenantAccountIds,
    });

    const full = await fetchFullContractInTx(tx, maHopDong);
    const [logs, initMeterLock] = await Promise.all([
      fetchLandlordAuditLogs(tx, maHopDong),
      getInitialMeterLockStatus(tx, maHopDong),
    ]);
    return serializeContractDetail(full!, maTaiKhoan, 'CHU_TRO', logs, initMeterLock);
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
  const ngayKetThucIso = contract.ngayKetThuc ? dateToIsoDateOnly(contract.ngayKetThuc) : null;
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
    todayVietnamDateOnly(contract.ngayTao),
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
  const latestContractMeters = await resolveLatestContractMetersInTx(prisma, {
    maHopDong,
    maPhong: contract.maPhong,
    ngayBatDau: contract.ngayBatDau,
    ngayTao: contract.ngayTao,
  });

  const minDien =
    billable.dienDv === null
      ? null
      : oldDien === null && latestContractMeters.maxDien === null
        ? 0
        : Math.max(oldDien ?? 0, latestContractMeters.maxDien ?? 0);
  const minNuoc =
    billable.nuocDv === null
      ? null
      : oldNuoc === null && latestContractMeters.maxNuoc === null
        ? 0
        : Math.max(oldNuoc ?? 0, latestContractMeters.maxNuoc ?? 0);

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
            hinhAnhDien: normalizeMeterImages(banDau.hinhAnhDien),
            hinhAnhNuoc: normalizeMeterImages(banDau.hinhAnhNuoc),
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
    boQuaThangNhapLieu: billable.boQuaThangNhapLieu,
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

    // Khóa toàn bộ PHIEUBAOPHI còn hiệu lực theo thứ tự cố định HOPDONG -> PHIEUBAOPHI (chống race với publishPhieu định kỳ)
    await tx.$queryRaw`
      SELECT maPhieu
      FROM PHIEUBAOPHI
      WHERE maHopDong = ${maHopDong}
        AND trangThai <> ${TrangThaiPhieuBaoPhi.DA_BO}
      ORDER BY maPhieu ASC
      FOR UPDATE
    `;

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

    const latestIssuedPeriodic = await tx.phieuBaoPhi.findFirst({
      where: {
        maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
      orderBy: [{ kyThang: 'desc' }],
      select: { kyThang: true },
    });
    if (latestIssuedPeriodic && ngayChamDutIso.slice(0, 7) < latestIssuedPeriodic.kyThang) {
      throw new AppError(
        409,
        'NGAY_CHAM_DUT_TRUOC_KY_DA_PHAT_HANH',
        `Hợp đồng đã có phiếu định kỳ phát hành đến ${formatKyThangVi(latestIssuedPeriodic.kyThang)}, không thể lập phiếu thanh lý cho kỳ sớm hơn.`,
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
      todayVietnamDateOnly(hd.ngayTao),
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
    const latestContractMeters = await resolveLatestContractMetersInTx(tx, hd);

    if (billable.dienDv) {
      if (oldDien === null) {
        throw new AppError(
          400,
          'THIEU_CHI_SO_BAN_DAU',
          'Hợp đồng chưa có chỉ số điện ban đầu để tính tiêu thụ trả phòng. Vui lòng cập nhật chỉ số ban đầu trên hợp đồng trước khi lập thanh lý.',
        );
      }
      validateFinalMeterReading(
        'điện',
        'TIEN_DIEN_VUOT_GIOI_HAN',
        'Tiền điện',
        input.chiSoDienCuoi,
        oldDien,
        latestContractMeters.maxDien,
        billable.dienDv.donGia,
      );
    }

    if (billable.nuocDv) {
      if (oldNuoc === null) {
        throw new AppError(
          400,
          'THIEU_CHI_SO_BAN_DAU',
          'Hợp đồng chưa có chỉ số nước ban đầu để tính tiêu thụ trả phòng. Vui lòng cập nhật chỉ số ban đầu trên hợp đồng trước khi lập thanh lý.',
        );
      }
      validateFinalMeterReading(
        'nước',
        'TIEN_NUOC_VUOT_GIOI_HAN',
        'Tiền nước',
        input.chiSoNuocCuoi,
        oldNuoc,
        latestContractMeters.maxNuoc,
        billable.nuocDv.donGia,
      );
    }

    // Xóa các phiếu định kỳ NHAP chưa phát hành của hợp đồng trước khi gắn sự cố/tạo phiếu thanh lý (2.3.1.32)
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
        where: {
          maPhieu: { in: draftPeriodicIds },
          phieuBaoPhi: { is: { trangThai: TrangThaiPhieuBaoPhi.NHAP } },
        },
      });
      await tx.phieuBaoPhi.deleteMany({
        where: {
          maPhieu: { in: draftPeriodicIds },
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
        },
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
              hinhAnhDien: toDbMeterImages(billable.dienDv ? input.hinhAnhDienCuoi : []),
              hinhAnhNuoc: toDbMeterImages(billable.nuocDv ? input.hinhAnhNuocCuoi : []),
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

    if (billable.dienDv && oldDien !== null && traPhongChiSo) {
      const finalVal = input.chiSoDienCuoi!;
      const oldVal = oldDien;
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

    if (billable.nuocDv && oldNuoc !== null && traPhongChiSo) {
      const finalVal = input.chiSoNuocCuoi!;
      const oldVal = oldNuoc;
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

    const lockedIncidents = await lockUnbilledTenantIncidentsInTx(tx, maHopDong);
    for (const sc of lockedIncidents) {
      const cost = toVnd(sc.chiPhi);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maSuCo: sc.maSuCo,
          loaiKhoan: LoaiKhoan.SU_CO,
          noiDung: `Chi phí sự cố: ${sc.moTa.slice(0, 180)}`,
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
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
