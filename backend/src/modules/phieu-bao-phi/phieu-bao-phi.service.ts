import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiHinhAnhHopDong,
  LoaiKhoan,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhong,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  findVietQrBankByBin,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  addDaysDateOnly,
  addMonthsKyThang,
  dateToIsoDateOnly,
  formatDateVi,
  formatKyThangVi,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain, toVnd } from '../../lib/money.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import {
  normalizeMeterImages,
  safeUnlinkUploadFiles,
} from '../../lib/upload.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import {
  checkContractBillingPeriodEligibility,
  computeInvoiceAmounts,
  computeRoomRentLine,
  inferLineLoaiDichVu,
  isMeteredInvoiceLine,
  lockUnbilledTenantIncidentsInTx,
  recalculateDraftMetersInTx,
} from './phieu-bao-phi.calc.js';
import type {
  AdjustIssuedPhieuInput,
  UpdateDraftPhieuInput,
} from './phieu-bao-phi.validation.js';

function assertNotSystemLine(loaiKhoan: string): void {
  if (loaiKhoan === LoaiKhoan.KHAU_TRU_COC || loaiKhoan === LoaiKhoan.CONG_NO_CU) {
    throw new AppError(
      400,
      'KHONG_THE_SUA_DONG_HE_THONG',
      'Không được chỉnh sửa trực tiếp dòng khấu trừ cọc hoặc công nợ cũ; hãy thêm dòng Điều chỉnh.',
    );
  }
}

function assertNoUpdateDeleteConflict(
  updateIds: Array<{ maChiTiet: number }>,
  deleteIds: number[],
): void {
  const deleteSet = new Set(deleteIds);
  if (updateIds.some((upd) => deleteSet.has(upd.maChiTiet))) {
    throw new AppError(
      400,
      'DONG_PHIEU_TRUNG_LAP',
      'Không thể vừa cập nhật vừa xóa cùng một dòng điều chỉnh.',
    );
  }
}

async function createAdjustmentLinesInTx(
  tx: DbClient,
  maPhieu: number,
  items: Array<{ noiDung: string; soTien: number; lyDoDieuChinh: string }>,
): Promise<void> {
  for (const add of items) {
    await tx.chiTietPhieu.create({
      data: {
        maPhieu,
        loaiKhoan: LoaiKhoan.DIEU_CHINH,
        noiDung: add.noiDung,
        soLuong: 1,
        donGia: add.soTien,
        soTien: add.soTien,
        lyDoDieuChinh: add.lyDoDieuChinh,
      },
    });
  }
}

function isMissingMeterLine(line: {
  loaiKhoan: string;
  maChiSo: number | null;
  chiSoCu: number | null;
  chiSoMoi: number | null;
  noiDung: string;
  dichVu: { cachTinh: string } | null;
}, startMonth: string, kyThang: string): boolean {
  if (!isMeteredInvoiceLine(line)) {
    return false;
  }
  return kyThang > startMonth && line.chiSoMoi === null;
}

export async function sumRemainingOldDebtInTx(
  tx: DbClient,
  maHopDong: number,
  excludeMaPhieu?: number,
): Promise<{
  tongTien: number;
  unpaidInvoices: Array<{ maPhieu: number; kyThang: string; soConThieu: number }>;
}> {
  const issuedOld = await tx.phieuBaoPhi.findMany({
    where: {
      maHopDong,
      loaiPhieu: LoaiPhieu.DINH_KY,
      trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
      ...(excludeMaPhieu ? { maPhieu: { not: excludeMaPhieu } } : {}),
    },
    include: {
      chiTietPhieu: { select: { soTien: true } },
      thanhToan: { select: { trangThai: true, soTien: true } },
    },
    orderBy: [{ kyThang: 'asc' }, { maPhieu: 'asc' }],
  });

  const unpaidInvoices: Array<{ maPhieu: number; kyThang: string; soConThieu: number }> = [];
  let tongTien = 0;

  for (const inv of issuedOld) {
    const { soConThieu } = computeInvoiceAmounts(inv);
    if (soConThieu > 0) {
      tongTien += soConThieu;
      unpaidInvoices.push({
        maPhieu: inv.maPhieu,
        kyThang: inv.kyThang,
        soConThieu,
      });
    }
  }

  return { tongTien, unpaidInvoices };
}

function buildOldDebtLineContent(unpaidInvoices: Array<{ kyThang: string }>): string {
  const kyLabels = unpaidInvoices.map((i) => formatKyThangVi(i.kyThang)).join(', ');
  const full = `Công nợ cũ chuyển sang thanh lý (${kyLabels})`;
  if (full.length <= 255) {
    return full;
  }
  return `Công nợ cũ chuyển sang thanh lý (${unpaidInvoices.length} kỳ chưa thanh toán đủ)`;
}

export async function syncLiquidationOldDebtInTx(
  tx: DbClient,
  maHopDong: number,
  liquidationMaPhieu: number,
): Promise<{ tongTien: number; unpaidInvoiceIds: number[] }> {
  const lockedRows = await tx.$queryRaw<Array<{ trangThai: string; loaiPhieu: string }>>`
    SELECT trangThai, loaiPhieu
    FROM PHIEUBAOPHI
    WHERE maPhieu = ${liquidationMaPhieu}
    FOR UPDATE
  `;
  const locked = lockedRows[0];
  if (
    !locked ||
    locked.trangThai !== TrangThaiPhieuBaoPhi.NHAP ||
    locked.loaiPhieu !== LoaiPhieu.THANH_LY
  ) {
    return { tongTien: 0, unpaidInvoiceIds: [] };
  }

  const { tongTien, unpaidInvoices } = await sumRemainingOldDebtInTx(
    tx,
    maHopDong,
    liquidationMaPhieu,
  );
  const existingLine = await tx.chiTietPhieu.findFirst({
    where: {
      maPhieu: liquidationMaPhieu,
      loaiKhoan: LoaiKhoan.CONG_NO_CU,
    },
  });

  if (tongTien > 0) {
    const noiDung = buildOldDebtLineContent(unpaidInvoices);
    if (existingLine) {
      await tx.chiTietPhieu.update({
        where: { maChiTiet: existingLine.maChiTiet },
        data: {
          noiDung,
          donGia: tongTien,
          soTien: tongTien,
        },
      });
    } else {
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: liquidationMaPhieu,
          loaiKhoan: LoaiKhoan.CONG_NO_CU,
          noiDung,
          soLuong: 1,
          donGia: tongTien,
          soTien: tongTien,
        },
      });
    }
  } else if (existingLine) {
    await tx.chiTietPhieu.delete({ where: { maChiTiet: existingLine.maChiTiet } });
  }

  return {
    tongTien,
    unpaidInvoiceIds: unpaidInvoices.map((i) => i.maPhieu),
  };
}

const INVOICE_SUMMARY_INCLUDE = {
  hopDong: {
    include: {
      phong: {
        include: {
          nhaTro: {
            select: {
              maNhaTro: true,
              maTaiKhoan: true,
              tenNhaTro: true,
              soNgayHanThanhToan: true,
              chuTro: {
                select: {
                  maNganHang: true,
                  soTaiKhoan: true,
                  tenChuTaiKhoan: true,
                },
              },
            },
          },
        },
      },
      thanhVien: {
        where: { ngayRoi: null },
        include: { taiKhoan: { select: { soDienThoai: true } } },
        orderBy: [{ laNguoiDungTen: 'desc' }, { maThanhVien: 'asc' }],
      },
    },
  },
  chiTietPhieu: {
    include: {
      dichVu: true,
      chiSoDienNuoc: {
        select: {
          maChiSo: true,
          ngayGhi: true,
          chiSoDien: true,
          chiSoNuoc: true,
          hinhAnhDien: true,
          hinhAnhNuoc: true,
        },
      },
    },
    orderBy: [{ maChiTiet: 'asc' }],
  },
  thanhToan: {
    orderBy: [{ thoiDiemTao: 'desc' }, { maThanhToan: 'desc' }],
  },
} as const satisfies Prisma.PhieuBaoPhiInclude;

export async function fetchInvoiceWithRelations(tx: DbClient, maPhieu: number) {
  return tx.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: INVOICE_SUMMARY_INCLUDE,
  });
}

type FullInvoiceRow = NonNullable<Awaited<ReturnType<typeof fetchInvoiceWithRelations>>>;

function buildInvoiceAuditSnapshot(invoice: FullInvoiceRow) {
  const { tongTien } = computeInvoiceAmounts(invoice);
  return {
    ghiChu: invoice.ghiChu,
    tongTien,
    chiTiet: invoice.chiTietPhieu.map((ct) => ({
      maChiTiet: ct.maChiTiet,
      loaiKhoan: ct.loaiKhoan,
      noiDung: ct.noiDung,
      soLuong: Number(ct.soLuong.toString()),
      donGia: toVnd(ct.donGia),
      soTien: toVnd(ct.soTien),
      lyDoDieuChinh: ct.lyDoDieuChinh,
    })),
  };
}

export function serializeInvoiceSummary(invoice: FullInvoiceRow, daDieuChinh: boolean, todayVN = todayVietnamDateOnly()) {
  const amounts = computeInvoiceAmounts(invoice, todayVN);
  const startMonth = dateToIsoDateOnly(invoice.hopDong.ngayBatDau).slice(0, 7);
  const missingNames = invoice.chiTietPhieu
    .filter((ct) => isMissingMeterLine(ct, startMonth, invoice.kyThang))
    .map((ct) => ct.noiDung);
  const nguoiDungTen = invoice.hopDong.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null;
  const coTaiKhoanNhanNhacNo = invoice.hopDong.thanhVien.some((tv) => tv.maTaiKhoan !== null);

  return {
    maPhieu: invoice.maPhieu,
    maHopDong: invoice.maHopDong,
    maPhong: invoice.hopDong.maPhong,
    tenPhong: invoice.hopDong.phong.tenPhong,
    khuDay: invoice.hopDong.phong.khuDay,
    maNhaTro: invoice.hopDong.phong.maNhaTro,
    tenNhaTro: invoice.hopDong.phong.nhaTro.tenNhaTro,
    nguoiDungTen,
    coTaiKhoanNhanNhacNo,
    loaiPhieu: invoice.loaiPhieu as LoaiPhieu,
    kyThang: invoice.kyThang,
    trangThai: invoice.trangThai as TrangThaiPhieuBaoPhi,
    ngayPhatHanh: invoice.ngayPhatHanh ? dateToIsoDateOnly(invoice.ngayPhatHanh) : null,
    hanThanhToan: invoice.hanThanhToan ? dateToIsoDateOnly(invoice.hanThanhToan) : null,
    ghiChu: invoice.ghiChu,
    maThamChieu: amounts.maThamChieu,
    tongTien: amounts.tongTien,
    soDaTra: amounts.soDaTra,
    soConThieu: amounts.soConThieu,
    soTienDu: amounts.soTienDu,
    daQuaHan: amounts.daQuaHan,
    thieuChiSo: missingNames.length > 0,
    khoanThieuChiSo: missingNames,
    daDieuChinh,
    coTheSuaDaPhatHanh:
      invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
      amounts.soDaTra === 0 &&
      !(invoice.loaiPhieu === LoaiPhieu.THANH_LY && amounts.tongTien <= 0),
  };
}

export async function serializeFullInvoiceDetail(
  tx: DbClient,
  invoice: FullInvoiceRow,
  vaiTroXem: 'CHU_TRO' | 'KHACH_THUE',
) {
  const logs = await tx.nhatKyThayDoi.findMany({
    where: {
      loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
      maDoiTuong: invoice.maPhieu,
    },
    include: { taiKhoan: { select: { hoTen: true } } },
    orderBy: [{ ngayTao: 'desc' }, { maNhatKy: 'desc' }],
  });

  const summary = serializeInvoiceSummary(invoice, logs.length > 0);
  const startMonth = dateToIsoDateOnly(invoice.hopDong.ngayBatDau).slice(0, 7);

  let dichVuCongToKySau: string[] = [];
  if (invoice.loaiPhieu === LoaiPhieu.DINH_KY && invoice.kyThang <= startMonth) {
    const meteredLinks = await tx.dichVuHopDong.findMany({
      where: {
        maHopDong: invoice.maHopDong,
        dichVu: {
          trangThai: TrangThaiDichVu.DANG_DUNG,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
        },
      },
      include: { dichVu: { select: { tenDichVu: true } } },
      orderBy: { maDichVu: 'asc' },
    });
    dichVuCongToKySau = meteredLinks.map((link) => link.dichVu.tenDichVu);
  }

  const latestReminder =
    vaiTroXem === 'CHU_TRO' && invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH
      ? await tx.thongBao.findFirst({
          where: {
            loaiThongBao: LoaiThongBao.NHAC_NO,
            maDoiTuong: invoice.maPhieu,
          },
          orderBy: [{ thoiDiemGui: 'desc' }, { maThongBao: 'desc' }],
          select: { thoiDiemGui: true },
        })
      : null;

  const landlordBank = invoice.hopDong.phong.nhaTro.chuTro;
  const thongTinChuyenKhoan =
    landlordBank.maNganHang && landlordBank.soTaiKhoan && landlordBank.tenChuTaiKhoan
      ? {
          maNganHang: landlordBank.maNganHang,
          tenNganHang:
            findVietQrBankByBin(landlordBank.maNganHang)?.shortName ?? landlordBank.maNganHang,
          soTaiKhoan: landlordBank.soTaiKhoan,
          tenChuTaiKhoan: landlordBank.tenChuTaiKhoan,
        }
      : null;

  return {
    vaiTroXem,
    ...summary,
    ngayBatDauHopDong: dateToIsoDateOnly(invoice.hopDong.ngayBatDau),
    dichVuCongToKySau,
    lanNhacNoGanNhat: latestReminder ? latestReminder.thoiDiemGui.toISOString() : null,
    thongTinChuyenKhoan,
    chiTietPhieu: invoice.chiTietPhieu.map((ct) => {
      const resolvedLoai = inferLineLoaiDichVu(ct);
      return {
        maChiTiet: ct.maChiTiet,
        maDichVu: ct.maDichVu,
        maSuCo: ct.maSuCo,
        maChiSo: ct.maChiSo,
        chiSoCu: ct.chiSoCu,
        chiSoMoi: ct.chiSoMoi,
        loaiKhoan: ct.loaiKhoan as LoaiKhoan,
        cachTinh: ct.dichVu?.cachTinh ?? null,
        loaiDichVu: resolvedLoai,
        donViTinh: ct.dichVu?.donViTinh ?? null,
        noiDung: ct.noiDung,
        soLuong: Number(ct.soLuong.toString()),
        donGia: toVnd(ct.donGia),
        soTien: toVnd(ct.soTien),
        lyDoDieuChinh: ct.lyDoDieuChinh,
        thieuChiSo: isMissingMeterLine(ct, startMonth, invoice.kyThang),
        hinhAnhCongTo: ct.chiSoDienNuoc
          ? normalizeMeterImages(
              resolvedLoai === LoaiDichVu.DIEN
                ? ct.chiSoDienNuoc.hinhAnhDien
                : ct.chiSoDienNuoc.hinhAnhNuoc,
            )
          : [],
      };
    }),
    thanhToan: invoice.thanhToan.map((tt) => ({
      maThanhToan: tt.maThanhToan,
      hinhThuc: tt.hinhThuc,
      soTien: toVnd(tt.soTien),
      trangThai: tt.trangThai,
      thoiDiemTao: tt.thoiDiemTao.toISOString(),
      hinhAnhChungTu: tt.hinhAnhChungTu,
      tenNguoiTra: tt.tenNguoiTra,
      lyDoTuChoi: tt.lyDoTuChoi,
      thoiDiemXacNhan: tt.thoiDiemXacNhan ? tt.thoiDiemXacNhan.toISOString() : null,
      ghiChu: tt.ghiChu,
    })),
    nhatKyThayDoi: logs.map((log) => ({
      maNhatKy: log.maNhatKy,
      maTaiKhoan: log.maTaiKhoan,
      tenNguoiThucHien: log.taiKhoan.hoTen,
      loaiDoiTuong: log.loaiDoiTuong as LoaiDoiTuongNhatKy,
      lyDo: log.lyDo,
      duLieuTruoc: log.duLieuTruoc,
      duLieuSau: log.duLieuSau,
      ngayTao: log.ngayTao.toISOString(),
    })),
  };
}

/** Tạo mới (hoặc khôi phục từ DA_BO) phiếu báo phí NHAP định kỳ cho một hợp đồng trong transaction. */
export async function generatePeriodicDraftInTx(
  tx: DbClient,
  maHopDong: number,
  kyThang: string,
  options: { allowRecoverDaBo: boolean; referenceNow?: Date },
): Promise<{ maPhieu: number; restoredFromDaBo: boolean }> {
  await tx.$queryRaw`SELECT maHopDong FROM HOPDONG WHERE maHopDong = ${maHopDong} FOR UPDATE`;

  const hd = await tx.hopDong.findUnique({
    where: { maHopDong },
    include: {
      dichVuHopDong: { include: { dichVu: true }, orderBy: { maDichVu: 'asc' } },
    },
  });
  if (!hd) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (hd.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    throw new AppError(409, 'HOP_DONG_DA_THANH_LY', 'Hợp đồng đã thanh lý nên không thể lập phiếu.');
  }

  const liquidationCount = await tx.phieuBaoPhi.count({
    where: { maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
  });
  if (liquidationCount > 0) {
    throw new AppError(
      409,
      'DA_CO_PHIEU_THANH_LY',
      'Hợp đồng đã có phiếu thanh lý, ngừng lập phiếu định kỳ.',
    );
  }

  const periodErr = checkContractBillingPeriodEligibility(hd, kyThang);
  if (periodErr) {
    throw new AppError(periodErr.statusCode, periodErr.code, periodErr.message);
  }
  const startIso = dateToIsoDateOnly(hd.ngayBatDau);
  const startMonth = startIso.slice(0, 7);
  const maxAllowedKy = addMonthsKyThang(
    todayVietnamDateOnly(options.referenceNow ?? new Date()).slice(0, 7),
    1,
  );
  if (kyThang > maxAllowedKy) {
    throw new AppError(
      400,
      'KY_PHIEU_TUONG_LAI',
      `Chỉ được lập phiếu báo phí tối đa đến kỳ kế tiếp (${formatKyThangVi(maxAllowedKy)}).`,
    );
  }

  const existing = await tx.phieuBaoPhi.findFirst({
    where: { maHopDong, loaiPhieu: LoaiPhieu.DINH_KY, kyThang },
  });

  if (existing) {
    if (existing.trangThai !== TrangThaiPhieuBaoPhi.DA_BO) {
      throw new AppError(
        409,
        'PHIEU_KY_DA_TON_TAI',
        `Hợp đồng này đã có phiếu báo phí ${formatKyThangVi(kyThang)}.`,
      );
    }
    if (!options.allowRecoverDaBo) {
      throw new AppError(
        409,
        'PHIEU_KY_DA_BO',
        `Phiếu ${formatKyThangVi(kyThang)} đã bị Chủ trọ xóa bỏ trước đó.`,
      );
    }
  }

  const phieu = existing
    ? await tx.phieuBaoPhi.update({
        where: { maPhieu: existing.maPhieu },
        data: {
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
          ngayPhatHanh: null,
          hanThanhToan: null,
          ghiChu: null,
        },
      })
    : await tx.phieuBaoPhi.create({
        data: {
          maHopDong,
          loaiPhieu: LoaiPhieu.DINH_KY,
          kyThang,
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
        },
      });

  // 1. Dòng TIEN_PHONG
  const rent = computeRoomRentLine(startIso, kyThang, toVnd(hd.giaThue));
  await tx.chiTietPhieu.create({
    data: {
      maPhieu: phieu.maPhieu,
      loaiKhoan: LoaiKhoan.TIEN_PHONG,
      noiDung: rent.noiDung,
      soLuong: 1,
      donGia: rent.donGia,
      soTien: rent.soTien,
    },
  });

  // 2. Dòng DICH_VU đang dùng
  for (const item of hd.dichVuHopDong) {
    const dv = item.dichVu;
    if (dv.trangThai !== TrangThaiDichVu.DANG_DUNG) {
      continue;
    }

    if (dv.cachTinh === CachTinhDichVu.THEO_CHI_SO) {
      // Tháng bắt đầu hợp đồng chưa thu điện/nước công tơ (2.3.1.18)
      if (kyThang <= startMonth) {
        continue;
      }
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: dv.maDichVu,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: `${dv.tenDichVu} - ${formatKyThangVi(addMonthsKyThang(kyThang, -1))}`,
          soLuong: 0,
          donGia: toVnd(dv.donGia),
          soTien: 0,
        },
      });
    } else if (dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT) {
      const unitPrice = toVnd(dv.donGia);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: dv.maDichVu,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: dv.tenDichVu,
          soLuong: item.soSuat,
          donGia: unitPrice,
          soTien: item.soSuat * unitPrice,
        },
      });
    } else {
      const unitPrice = toVnd(dv.donGia);
      await tx.chiTietPhieu.create({
        data: {
          maPhieu: phieu.maPhieu,
          maDichVu: dv.maDichVu,
          loaiKhoan: LoaiKhoan.DICH_VU,
          noiDung: dv.tenDichVu,
          soLuong: 1,
          donGia: unitPrice,
          soTien: unitPrice,
        },
      });
    }
  }

  // 3. Sự cố HOAN_TAT do Khách thuê chịu chưa gắn phiếu (khóa FOR UPDATE chống race đổi chi phí)
  const incidents = await lockUnbilledTenantIncidentsInTx(tx, maHopDong);

  for (const sc of incidents) {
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

  await recalculateDraftMetersInTx(tx, phieu.maPhieu);
  return { maPhieu: phieu.maPhieu, restoredFromDaBo: Boolean(existing) };
}

export async function createManualPhieu(
  maHopDong: number,
  maTaiKhoan: number,
  kyThang: string,
) {
  return prisma.$transaction(async (tx) => {
    const hd = await tx.hopDong.findUnique({
      where: { maHopDong },
      include: { phong: { include: { nhaTro: { select: { maTaiKhoan: true } } } } },
    });
    if (!hd) {
      throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
    }
    if (hd.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền lập phiếu cho hợp đồng này.');
    }

    const { maPhieu } = await generatePeriodicDraftInTx(tx, maHopDong, kyThang, {
      allowRecoverDaBo: true,
    });
    const full = await fetchInvoiceWithRelations(tx, maPhieu);
    return serializeFullInvoiceDetail(tx, full!, 'CHU_TRO');
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

async function getAuditModifiedSet(phieuIds: number[]): Promise<Set<number>> {
  if (phieuIds.length === 0) return new Set();
  const rows = await prisma.nhatKyThayDoi.findMany({
    where: {
      loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
      maDoiTuong: { in: phieuIds },
    },
    select: { maDoiTuong: true },
    distinct: ['maDoiTuong'],
  });
  return new Set(rows.map((r) => r.maDoiTuong));
}

export async function listPhieuByHopDong(maHopDong: number, maTaiKhoan: number) {
  const hd = await prisma.hopDong.findUnique({
    where: { maHopDong },
    include: {
      phong: { include: { nhaTro: { select: { maTaiKhoan: true } } } },
      dichVuHopDong: { include: { dichVu: true } },
    },
  });
  if (!hd) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (hd.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xem phiếu báo phí của hợp đồng này.');
  }

  const todayVN = todayVietnamDateOnly();
  const kyThangHienTai = todayVN.slice(0, 7);

  const draftRows = await prisma.phieuBaoPhi.findMany({
    where: { maHopDong, trangThai: TrangThaiPhieuBaoPhi.NHAP },
    select: { maPhieu: true, loaiPhieu: true },
  });
  for (const d of draftRows) {
    if (d.loaiPhieu === LoaiPhieu.DINH_KY) {
      await prisma.$transaction((tx) => recalculateDraftMetersInTx(tx, d.maPhieu));
    } else if (d.loaiPhieu === LoaiPhieu.THANH_LY) {
      await prisma.$transaction((tx) => syncLiquidationOldDebtInTx(tx, maHopDong, d.maPhieu));
    }
  }

  const rows = await prisma.phieuBaoPhi.findMany({
    where: {
      maHopDong,
      trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
    },
    include: INVOICE_SUMMARY_INCLUDE,
    orderBy: [{ kyThang: 'desc' }, { maPhieu: 'desc' }],
  });

  const modifiedSet = await getAuditModifiedSet(rows.map((r) => r.maPhieu));
  const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
  const hasLiquidation = rows.some((r) => r.loaiPhieu === LoaiPhieu.THANH_LY);
  const hasCurrentMonthPeriodic = rows.some(
    (r) => r.loaiPhieu === LoaiPhieu.DINH_KY && r.kyThang === kyThangHienTai,
  );
  const coTheLapPhieuKyHienTai =
    hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC &&
    !hasLiquidation &&
    !hasCurrentMonthPeriodic &&
    checkContractBillingPeriodEligibility(hd, kyThangHienTai) === null;
  const canChotChiSo =
    hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC &&
    !hasLiquidation &&
    kyThangHienTai >= startMonth &&
    hd.dichVuHopDong.some(
      (dv) =>
        dv.dichVu.trangThai === TrangThaiDichVu.DANG_DUNG &&
        dv.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO &&
        (dv.dichVu.loaiDichVu === LoaiDichVu.DIEN || dv.dichVu.loaiDichVu === LoaiDichVu.NUOC),
    );

  return {
    kyThangHienTai,
    coTheLapPhieuKyHienTai,
    canChotChiSo,
    danhSach: rows.map((r) => serializeInvoiceSummary(r, modifiedSet.has(r.maPhieu), todayVN)),
  };
}

export interface KyTruocConSotItem {
  kyThang: string;
  soChuaLap: number;
  soNhap: number;
  tongCanXuLy: number;
}

async function computeUnfinishedPastPeriods(
  maNhaTro: number,
  todayVN: string,
): Promise<KyTruocConSotItem[]> {
  const currentMonthVN = todayVN.slice(0, 7);
  const lastPastMonth = addMonthsKyThang(currentMonthVN, -1);

  const contracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      phong: { maNhaTro },
    },
    select: {
      ngayBatDau: true,
      ngayTao: true,
      ngayChamDut: true,
      phieuBaoPhi: {
        where: {
          OR: [{ loaiPhieu: LoaiPhieu.THANH_LY }, { kyThang: { lt: currentMonthVN } }],
        },
        select: {
          loaiPhieu: true,
          kyThang: true,
          trangThai: true,
        },
      },
    },
  });

  const summaryByMonth = new Map<string, { soChuaLap: number; soNhap: number }>();
  const bump = (ky: string, field: 'soChuaLap' | 'soNhap') => {
    const current = summaryByMonth.get(ky) ?? { soChuaLap: 0, soNhap: 0 };
    current[field] += 1;
    summaryByMonth.set(ky, current);
  };

  for (const hd of contracts) {
    let hasThanhLy = false;
    const handledPeriodicMonths = new Set<string>();

    for (const p of hd.phieuBaoPhi) {
      if (p.loaiPhieu === LoaiPhieu.THANH_LY) {
        hasThanhLy = true;
      }
      if (p.kyThang < currentMonthVN) {
        if (p.loaiPhieu === LoaiPhieu.DINH_KY) {
          handledPeriodicMonths.add(p.kyThang);
        }
        if (p.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
          bump(p.kyThang, 'soNhap');
        }
      }
    }

    if (hasThanhLy) continue;

    const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
    const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
    // Hợp đồng khách ở sẵn bỏ qua tháng nhập liệu khi nhắc tự động để tránh báo động giả
    const firstEligibleMonth = startMonth < entryMonth ? addMonthsKyThang(entryMonth, 1) : startMonth;
    const checkoutMonth = hd.ngayChamDut ? dateToIsoDateOnly(hd.ngayChamDut).slice(0, 7) : null;
    const endMonth =
      checkoutMonth && checkoutMonth < lastPastMonth ? checkoutMonth : lastPastMonth;

    for (let m = firstEligibleMonth; m <= endMonth; m = addMonthsKyThang(m, 1)) {
      if (!handledPeriodicMonths.has(m)) {
        bump(m, 'soChuaLap');
      }
    }
  }

  return [...summaryByMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([ky, counts]) => ({
      kyThang: ky,
      soChuaLap: counts.soChuaLap,
      soNhap: counts.soNhap,
      tongCanXuLy: counts.soChuaLap + counts.soNhap,
    }))
    .filter((item) => item.tongCanXuLy > 0);
}

export async function listPhieuByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  query: {
    kyThang?: string;
    trangThai?: TrangThaiPhieuBaoPhi;
    loaiPhieu?: LoaiPhieu;
  },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const kyThang = query.kyThang ?? todayVietnamDateOnly().slice(0, 7);

  // Tái tính nhanh các phiếu NHAP thuộc nhà trọ để danh sách hiển thị đúng chỉ số mới nhất
  if (!query.trangThai || query.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
    if (!query.loaiPhieu || query.loaiPhieu === LoaiPhieu.DINH_KY) {
      const draftRows = await prisma.phieuBaoPhi.findMany({
        where: {
          hopDong: { phong: { maNhaTro } },
          kyThang,
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
          loaiPhieu: LoaiPhieu.DINH_KY,
          chiTietPhieu: {
            some: {
              loaiKhoan: LoaiKhoan.DICH_VU,
              dichVu: { cachTinh: CachTinhDichVu.THEO_CHI_SO },
            },
          },
        },
        select: { maPhieu: true },
      });
      for (const d of draftRows) {
        await prisma.$transaction((tx) => recalculateDraftMetersInTx(tx, d.maPhieu));
      }
    }

    if (!query.loaiPhieu || query.loaiPhieu === LoaiPhieu.THANH_LY) {
      const liquidationDrafts = await prisma.phieuBaoPhi.findMany({
        where: {
          hopDong: { phong: { maNhaTro } },
          kyThang,
          trangThai: TrangThaiPhieuBaoPhi.NHAP,
          loaiPhieu: LoaiPhieu.THANH_LY,
        },
        select: { maPhieu: true, maHopDong: true },
      });
      for (const d of liquidationDrafts) {
        await prisma.$transaction((tx) => syncLiquidationOldDebtInTx(tx, d.maHopDong, d.maPhieu));
      }
    }
  }

  const rows = await prisma.phieuBaoPhi.findMany({
    where: {
      hopDong: { phong: { maNhaTro } },
      trangThai: query.trangThai ?? { not: TrangThaiPhieuBaoPhi.DA_BO },
      kyThang,
      ...(query.loaiPhieu ? { loaiPhieu: query.loaiPhieu } : {}),
    },
    include: INVOICE_SUMMARY_INCLUDE,
    orderBy: [{ trangThai: 'asc' }, { maPhieu: 'desc' }],
  });

  const modifiedSet = await getAuditModifiedSet(rows.map((r) => r.maPhieu));
  const todayVN = todayVietnamDateOnly();

  // Hợp đồng đang hiệu lực chưa có phiếu kỳ này (gồm cả trường hợp từng bị xóa DA_BO để Chủ trọ lập lại thủ công)
  const activeContracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      phong: { maNhaTro },
      phieuBaoPhi: {
        none: {
          OR: [
            { loaiPhieu: LoaiPhieu.THANH_LY },
            {
              loaiPhieu: LoaiPhieu.DINH_KY,
              kyThang,
              trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
            },
          ],
        },
      },
    },
    include: {
      phong: { select: { maPhong: true, tenPhong: true, khuDay: true } },
      thanhVien: {
        where: { ngayRoi: null, laNguoiDungTen: true },
        select: { hoTen: true },
        take: 1,
      },
    },
  });

  const maxAllowedKy = addMonthsKyThang(todayVN.slice(0, 7), 1);
  const eligibleContracts = activeContracts
    .filter(
      (hd) => kyThang <= maxAllowedKy && checkContractBillingPeriodEligibility(hd, kyThang) === null,
    )
    .sort((a, b) => a.phong.tenPhong.localeCompare(b.phong.tenPhong, 'vi', { numeric: true }));

  const kyTruocConSot = await computeUnfinishedPastPeriods(maNhaTro, todayVN);

  return {
    kyThang,
    danhSach: rows.map((r) => serializeInvoiceSummary(r, modifiedSet.has(r.maPhieu), todayVN)),
    hopDongChuaCoPhieu: eligibleContracts.map((hd) => ({
      maHopDong: hd.maHopDong,
      maPhong: hd.maPhong,
      tenPhong: hd.phong.tenPhong,
      khuDay: hd.phong.khuDay,
      nguoiDungTen: hd.thanhVien[0]?.hoTen ?? null,
    })),
    kyTruocConSot,
  };
}

export async function listPhieuKhachThue(maTaiKhoan: number) {
  const rows = await prisma.phieuBaoPhi.findMany({
    where: {
      trangThai: {
        in: [
          TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
          TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
        ],
      },
      hopDong: {
        thanhVien: {
          some: { maTaiKhoan, ngayRoi: null },
        },
      },
    },
    include: INVOICE_SUMMARY_INCLUDE,
    orderBy: [{ kyThang: 'desc' }, { maPhieu: 'desc' }],
  });

  const modifiedSet = await getAuditModifiedSet(rows.map((r) => r.maPhieu));
  const todayVN = todayVietnamDateOnly();

  return {
    danhSach: rows.map((r) => serializeInvoiceSummary(r, modifiedSet.has(r.maPhieu), todayVN)),
  };
}

export async function getPhieuDetail(maPhieu: number, maTaiKhoan: number) {
  const initial = await prisma.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: {
      hopDong: {
        include: {
          phong: { include: { nhaTro: { select: { maTaiKhoan: true } } } },
          thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
        },
      },
    },
  });

  if (!initial || initial.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }

  const isLandlord = initial.hopDong.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveTenant = initial.hopDong.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);

  if (!isLandlord && !isActiveTenant) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xem phiếu báo phí này.');
  }
  if (!isLandlord && initial.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Phiếu báo phí chưa được phát hành.');
  }

  return prisma.$transaction(async (tx) => {
    if (isLandlord && initial.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
      if (initial.loaiPhieu === LoaiPhieu.THANH_LY) {
        await syncLiquidationOldDebtInTx(tx, initial.maHopDong, maPhieu);
      } else {
        await recalculateDraftMetersInTx(tx, maPhieu);
      }
    }
    const full = await fetchInvoiceWithRelations(tx, maPhieu);
    if (!full) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
    }
    return serializeFullInvoiceDetail(tx, full, isLandlord ? 'CHU_TRO' : 'KHACH_THUE');
  });
}

export async function lockInvoiceForLandlord(
  tx: DbClient,
  maPhieu: number,
  maTaiKhoan: number,
): Promise<FullInvoiceRow> {
  const locked = await tx.$queryRaw<
    Array<{ maPhieu: number; trangThai: string; chuSoHuu: number }>
  >`SELECT pbp.maPhieu, pbp.trangThai, nt.maTaiKhoan AS chuSoHuu
    FROM PHIEUBAOPHI pbp
    INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
    INNER JOIN PHONG p ON p.maPhong = hd.maPhong
    INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
    WHERE pbp.maPhieu = ${maPhieu}
    FOR UPDATE OF pbp`;

  const row = locked[0];
  if (!row || row.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }
  if (row.chuSoHuu !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác phiếu báo phí này.');
  }

  const full = await fetchInvoiceWithRelations(tx, maPhieu);
  if (!full) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }
  return full;
}

/** Thống nhất thứ tự khóa PHONG -> HOPDONG -> PHIEUBAOPHI cho phát hành và xóa nháp (chống deadlock/race với điều chỉnh giá & thanh lý). */
async function lockContractThenInvoiceForLandlord(
  tx: DbClient,
  maPhieu: number,
  maTaiKhoan: number,
): Promise<FullInvoiceRow> {
  const meta = await tx.phieuBaoPhi.findUnique({
    where: { maPhieu },
    select: {
      maHopDong: true,
      trangThai: true,
      hopDong: {
        select: {
          maPhong: true,
          phong: { select: { nhaTro: { select: { maTaiKhoan: true } } } },
        },
      },
    },
  });
  if (!meta || meta.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }
  if (meta.hopDong.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền thao tác phiếu báo phí này.');
  }
  await tx.$queryRaw`
    SELECT maPhong FROM PHONG WHERE maPhong = ${meta.hopDong.maPhong} FOR UPDATE
  `;
  await tx.$queryRaw`
    SELECT maHopDong FROM HOPDONG WHERE maHopDong = ${meta.maHopDong} FOR UPDATE
  `;
  return lockInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
}

export async function updateDraftPhieu(
  maPhieu: number,
  maTaiKhoan: number,
  input: UpdateDraftPhieuInput,
) {
  return prisma.$transaction(async (tx) => {
    const invoice = await lockInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (invoice.trangThai !== TrangThaiPhieuBaoPhi.NHAP) {
      throw new AppError(
        409,
        'PHIEU_KHONG_PHAI_NHAP',
        'Chỉ có thể sửa trực tiếp các khoản tại màn này khi phiếu còn ở trạng thái Nháp.',
      );
    }

    assertNoUpdateDeleteConflict(input.dieuChinhCapNhat ?? [], input.dieuChinhXoa ?? []);

    const lineById = new Map(invoice.chiTietPhieu.map((ct) => [ct.maChiTiet, ct]));
    const startMonth = dateToIsoDateOnly(invoice.hopDong.ngayBatDau).slice(0, 7);

    if (input.ghiChu !== undefined) {
      await tx.phieuBaoPhi.update({
        where: { maPhieu },
        data: { ghiChu: input.ghiChu },
      });
    }

    for (const upd of input.dichVuCapNhat ?? []) {
      const line = lineById.get(upd.maChiTiet);
      if (!line) {
        throw new AppError(
          400,
          'DONG_PHIEU_KHONG_HOP_LE',
          'Dòng chi tiết không thuộc phiếu này.',
        );
      }
      assertNotSystemLine(line.loaiKhoan);
      const allowRentOnLiquidation =
        invoice.loaiPhieu === LoaiPhieu.THANH_LY && line.loaiKhoan === LoaiKhoan.TIEN_PHONG;
      if (line.loaiKhoan !== LoaiKhoan.DICH_VU && !allowRentOnLiquidation) {
        throw new AppError(
          400,
          'DONG_PHIEU_KHONG_HOP_LE',
          invoice.loaiPhieu === LoaiPhieu.THANH_LY
            ? 'Chỉ được điều chỉnh các dòng tiền phòng hoặc dịch vụ thuộc phiếu thanh lý.'
            : 'Chỉ được điều chỉnh các dòng dịch vụ thuộc phiếu này.',
        );
      }
      if (
        isMissingMeterLine(line, startMonth, invoice.kyThang) &&
        upd.soTien !== toVnd(line.soTien)
      ) {
        throw new AppError(
          400,
          'THIEU_CHI_SO_CHOT',
          `Khoản "${line.noiDung}" chưa có chỉ số chốt nên chưa thể sửa thành tiền.`,
        );
      }
      // Giữ nguyên soLuong và donGia mặc định để đối chiếu (2.3.1.19)
      await tx.chiTietPhieu.update({
        where: { maChiTiet: upd.maChiTiet },
        data: {
          soTien: upd.soTien,
          ...(upd.lyDoDieuChinh !== undefined ? { lyDoDieuChinh: upd.lyDoDieuChinh } : {}),
        },
      });
    }

    for (const delId of input.dieuChinhXoa ?? []) {
      const line = lineById.get(delId);
      if (!line || line.loaiKhoan !== LoaiKhoan.DIEU_CHINH) {
        throw new AppError(
          400,
          'KHONG_THE_XOA_DONG',
          'Chỉ được xóa các dòng điều chỉnh trên phiếu nháp.',
        );
      }
      await tx.chiTietPhieu.delete({ where: { maChiTiet: delId } });
    }

    for (const upd of input.dieuChinhCapNhat ?? []) {
      const line = lineById.get(upd.maChiTiet);
      if (line) {
        assertNotSystemLine(line.loaiKhoan);
      }
      if (!line || line.loaiKhoan !== LoaiKhoan.DIEU_CHINH) {
        throw new AppError(
          400,
          'DONG_PHIEU_KHONG_HOP_LE',
          'Chỉ được sửa dòng điều chỉnh thuộc phiếu này.',
        );
      }
      await tx.chiTietPhieu.update({
        where: { maChiTiet: upd.maChiTiet },
        data: {
          ...(upd.noiDung !== undefined ? { noiDung: upd.noiDung } : {}),
          ...(upd.soTien !== undefined ? { donGia: upd.soTien, soTien: upd.soTien } : {}),
          ...(upd.lyDoDieuChinh !== undefined ? { lyDoDieuChinh: upd.lyDoDieuChinh } : {}),
        },
      });
    }

    await createAdjustmentLinesInTx(tx, maPhieu, input.dieuChinhThem ?? []);

    if (invoice.loaiPhieu === LoaiPhieu.THANH_LY) {
      await syncLiquidationOldDebtInTx(tx, invoice.maHopDong, maPhieu);
    } else {
      await recalculateDraftMetersInTx(tx, maPhieu);
    }
    const updated = await fetchInvoiceWithRelations(tx, maPhieu);
    return serializeFullInvoiceDetail(tx, updated!, 'CHU_TRO');
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function deleteDraftPhieu(maPhieu: number, maTaiKhoan: number) {
  const result = await prisma.$transaction(async (tx) => {
    const invoice = await lockContractThenInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (invoice.trangThai !== TrangThaiPhieuBaoPhi.NHAP) {
      throw new AppError(
        409,
        'KHONG_THE_XOA_PHIEU',
        'Chỉ được xóa phiếu báo phí còn ở trạng thái Nháp.',
      );
    }

    if (invoice.loaiPhieu === LoaiPhieu.THANH_LY) {
      const handoverImages = await tx.hinhAnhHopDong.findMany({
        where: {
          maHopDong: invoice.maHopDong,
          loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_TRA,
        },
        select: { duongDan: true },
      });
      const finalReadings = await tx.chiSoDienNuoc.findMany({
        where: {
          maHopDong: invoice.maHopDong,
          loaiGhiNhan: LoaiGhiNhanChiSo.TRA_PHONG,
        },
        select: { hinhAnhDien: true, hinhAnhNuoc: true },
      });
      const filesToDelete: Array<string | null> = [
        ...handoverImages.map((img) => img.duongDan),
        ...finalReadings.flatMap((cs) => [
          ...normalizeMeterImages(cs.hinhAnhDien),
          ...normalizeMeterImages(cs.hinhAnhNuoc),
        ]),
      ];

      await tx.chiTietPhieu.deleteMany({ where: { maPhieu } });
      await tx.phieuBaoPhi.delete({ where: { maPhieu } });
      await tx.chiSoDienNuoc.deleteMany({
        where: {
          maHopDong: invoice.maHopDong,
          loaiGhiNhan: LoaiGhiNhanChiSo.TRA_PHONG,
        },
      });
      await tx.hinhAnhHopDong.deleteMany({
        where: {
          maHopDong: invoice.maHopDong,
          loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_TRA,
        },
      });
      await tx.hopDong.update({
        where: { maHopDong: invoice.maHopDong },
        data: {
          ngayBanGiaoTra: null,
          ghiChuBanGiaoTra: null,
        },
      });

      return { ok: true, maPhieu, filesToDelete };
    }

    await tx.chiTietPhieu.deleteMany({ where: { maPhieu } });
    await tx.phieuBaoPhi.update({
      where: { maPhieu },
      data: { trangThai: TrangThaiPhieuBaoPhi.DA_BO },
    });

    return { ok: true, maPhieu, filesToDelete: [] as Array<string | null> };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (result.filesToDelete.length > 0) {
    await safeUnlinkUploadFiles(result.filesToDelete);
  }

  return { ok: true, maPhieu: result.maPhieu };
}

export async function publishPhieu(
  maPhieu: number,
  maTaiKhoan: number,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const invoice = await lockContractThenInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (invoice.trangThai !== TrangThaiPhieuBaoPhi.NHAP) {
      throw new AppError(
        409,
        'PHIEU_KHONG_PHAI_NHAP',
        'Chỉ có thể phát hành phiếu đang ở trạng thái Nháp.',
      );
    }

    const todayVN = todayVietnamDateOnly(now);
    const dueDays = invoice.hopDong.phong.nhaTro.soNgayHanThanhToan;
    const dueStr = addDaysDateOnly(todayVN, dueDays);

    if (invoice.loaiPhieu === LoaiPhieu.THANH_LY) {
      await tx.$queryRaw`
        SELECT maPhieu
        FROM PHIEUBAOPHI
        WHERE maHopDong = ${invoice.maHopDong}
          AND trangThai <> ${TrangThaiPhieuBaoPhi.DA_BO}
        ORDER BY maPhieu ASC
        FOR UPDATE
      `;

      const currentContract = await tx.hopDong.findUnique({
        where: { maHopDong: invoice.maHopDong },
        select: { trangThai: true },
      });
      if (!currentContract || currentContract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
        throw new AppError(
          409,
          'HOP_DONG_DA_THANH_LY',
          'Hợp đồng này đã được thanh lý trước đó.',
        );
      }

      const pendingTransferCount = await tx.thanhToan.count({
        where: {
          trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
          phieuBaoPhi: {
            maHopDong: invoice.maHopDong,
            trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
          },
        },
      });
      if (pendingTransferCount > 0) {
        throw new AppError(
          409,
          'CON_BAO_CHUYEN_KHOAN_CHO_DUYET',
          'Hợp đồng còn báo chuyển khoản đang chờ xác nhận. Vui lòng duyệt hoặc từ chối trước khi phát hành phiếu thanh lý.',
        );
      }

      const { unpaidInvoiceIds } = await syncLiquidationOldDebtInTx(
        tx,
        invoice.maHopDong,
        maPhieu,
      );
      if (unpaidInvoiceIds.length > 0) {
        await tx.phieuBaoPhi.updateMany({
          where: { maPhieu: { in: unpaidInvoiceIds } },
          data: { trangThai: TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY },
        });
      }

      const prePublishInvoice = await fetchInvoiceWithRelations(tx, maPhieu);
      const preSummary = computeInvoiceAmounts(prePublishInvoice!, todayVN);

      await tx.phieuBaoPhi.update({
        where: { maPhieu },
        data: {
          trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
          ngayPhatHanh: isoDateOnlyToDate(todayVN),
          // Quyết định 4A: phiếu thanh lý tổng <= 0 tất toán ngay, không đặt hạn thanh toán
          hanThanhToan: preSummary.tongTien <= 0 ? null : isoDateOnlyToDate(dueStr),
        },
      });

      await tx.hopDong.update({
        where: { maHopDong: invoice.maHopDong },
        data: { trangThai: TrangThaiHopDong.DA_THANH_LY },
      });

      await tx.phong.update({
        where: { maPhong: invoice.hopDong.maPhong },
        data: {
          trangThai: TrangThaiPhong.TRONG,
          ghiChuGiuCho: null,
        },
      });

      // Tự động từ chối yêu cầu thành viên đang chờ & dọn chỉ số định kỳ chưa duyệt của phòng vừa trả
      // để khách thuê mới dọn vào cùng tháng không bị kẹt unique (maPhong, kyThang).
      await tx.yeuCauThanhVien.updateMany({
        where: {
          maHopDong: invoice.maHopDong,
          trangThai: TrangThaiDuyet.CHO_DUYET,
        },
        data: {
          trangThai: TrangThaiDuyet.TU_CHOI,
          lyDoTuChoi: 'Hợp đồng đã thanh lý',
          thoiDiemXuLy: new Date(),
        },
      });

      const unapprovedMeters = await tx.chiSoDienNuoc.findMany({
        where: {
          maPhong: invoice.hopDong.maPhong,
          loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
          trangThai: { in: [TrangThaiDuyet.CHO_DUYET, TrangThaiDuyet.TU_CHOI] },
          OR: [{ maHopDong: invoice.maHopDong }, { maHopDong: null }],
        },
        select: { maChiSo: true, hinhAnhDien: true, hinhAnhNuoc: true },
      });
      if (unapprovedMeters.length > 0) {
        const stalePaths = unapprovedMeters.flatMap((row) => [
          ...normalizeMeterImages(row.hinhAnhDien),
          ...normalizeMeterImages(row.hinhAnhNuoc),
        ]);
        await tx.chiSoDienNuoc.deleteMany({
          where: { maChiSo: { in: unapprovedMeters.map((r) => r.maChiSo) } },
        });
        if (stalePaths.length > 0) {
          registerPostCommitHook(() => safeUnlinkUploadFiles(stalePaths));
        }
      }

      const refreshed = await fetchInvoiceWithRelations(tx, maPhieu);
      const summary = computeInvoiceAmounts(refreshed!, todayVN);
      const activeAccountIds = refreshed!.hopDong.thanhVien
        .filter((tv) => tv.maTaiKhoan !== null)
        .map((tv) => tv.maTaiKhoan as number);

      const tenPhong = refreshed!.hopDong.phong.tenPhong;
      const phongUpper = formatTenPhongDisplay(tenPhong, true);
      const phongLower = formatTenPhongDisplay(tenPhong, false);
      const kyVi = formatKyThangVi(refreshed!.kyThang);
      const noiDung =
        summary.tongTien > 0
          ? `${phongUpper} đã chốt thanh lý hợp đồng. Số tiền cần thanh toán thêm: ${formatVndPlain(summary.tongTien)}, hạn thanh toán ${formatDateVi(dueStr)}.`
          : summary.tongTien < 0
            ? `${phongUpper} đã chốt thanh lý hợp đồng. Chủ trọ cần hoàn lại cho khách ${formatVndPlain(Math.abs(summary.tongTien))} (phiếu đã tất toán).`
            : `${phongUpper} đã chốt thanh lý hợp đồng. Tổng công nợ sau khấu trừ cọc bằng 0 đ (đã tất toán).`;

      await createNotificationInTx(tx, {
        maNhaTro: refreshed!.hopDong.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
        tieuDe: `Phiếu thanh lý ${phongLower} (${kyVi})`,
        noiDung,
        maDoiTuong: maPhieu,
        recipientAccountIds: activeAccountIds,
      });

      return serializeFullInvoiceDetail(tx, refreshed!, 'CHU_TRO');
    }

    if (invoice.hopDong.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng này đã được thanh lý nên không thể phát hành phiếu định kỳ.',
      );
    }

    const liquidationCount = await tx.phieuBaoPhi.count({
      where: { maHopDong: invoice.maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
    });
    if (liquidationCount > 0) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng đã có phiếu thanh lý, ngừng phát hành phiếu định kỳ.',
      );
    }

    if (invoice.hopDong.ngayChamDut !== null) {
      const checkoutMonth = dateToIsoDateOnly(invoice.hopDong.ngayChamDut).slice(0, 7);
      if (invoice.kyThang > checkoutMonth) {
        throw new AppError(
          409,
          'KY_PHIEU_SAU_NGAY_CHAM_DUT',
          `Hợp đồng đã ghi nhận ngày chấm dứt đến ${formatKyThangVi(checkoutMonth)}, không thể phát hành phiếu định kỳ cho kỳ sau đó.`,
        );
      }
    }

    const missingLabels = await recalculateDraftMetersInTx(tx, maPhieu);
    if (missingLabels.length > 0) {
      throw new AppError(
        400,
        'THIEU_CHI_SO_CHOT',
        `Chưa chốt chỉ số kỳ trước cho: ${missingLabels.join(', ')}. Phiếu vẫn được giữ ở trạng thái Nháp.`,
        { khoanThieuChiSo: missingLabels },
      );
    }

    await tx.phieuBaoPhi.update({
      where: { maPhieu },
      data: {
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        ngayPhatHanh: isoDateOnlyToDate(todayVN),
        hanThanhToan: isoDateOnlyToDate(dueStr),
      },
    });

    const refreshed = await fetchInvoiceWithRelations(tx, maPhieu);
    const summary = computeInvoiceAmounts(refreshed!, todayVN);

    const activeAccountIds = refreshed!.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    const phongUpper = formatTenPhongDisplay(refreshed!.hopDong.phong.tenPhong, true);
    const phongLower = formatTenPhongDisplay(refreshed!.hopDong.phong.tenPhong, false);
    const kyVi = formatKyThangVi(refreshed!.kyThang);

    await createNotificationInTx(tx, {
      maNhaTro: refreshed!.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
      tieuDe: `Phiếu báo phí ${phongLower} (${kyVi})`,
      noiDung: `${phongUpper} có phiếu báo phí ${kyVi} tổng tiền ${formatVndPlain(summary.tongTien)}, hạn thanh toán ${formatDateVi(dueStr)}.`,
      maDoiTuong: maPhieu,
      recipientAccountIds: activeAccountIds,
    });

    return serializeFullInvoiceDetail(tx, refreshed!, 'CHU_TRO');
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function adjustIssuedPhieu(
  maPhieu: number,
  maTaiKhoan: number,
  input: AdjustIssuedPhieuInput,
) {
  return prisma.$transaction(async (tx) => {
    const beforeInvoice = await lockInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (beforeInvoice.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
      throw new AppError(
        409,
        'PHIEU_KHONG_THE_DIEU_CHINH',
        'Chỉ được chỉnh sửa trực tiếp phiếu đang ở trạng thái Đã phát hành.',
      );
    }

    const beforeAmounts = computeInvoiceAmounts(beforeInvoice);
    if (beforeInvoice.loaiPhieu === LoaiPhieu.THANH_LY && beforeAmounts.tongTien <= 0) {
      throw new AppError(
        409,
        'PHIEU_DA_TAT_TOAN',
        'Phiếu thanh lý có tổng tiền nhỏ hơn hoặc bằng 0 đ đã tất toán ngay khi phát hành nên không thể chỉnh sửa.',
      );
    }

    const confirmedCount = await tx.thanhToan.count({
      where: { maPhieu, trangThai: TrangThaiThanhToan.DA_XAC_NHAN },
    });
    if (confirmedCount > 0) {
      throw new AppError(
        409,
        'PHIEU_DA_CO_THANH_TOAN',
        'Phiếu đã có khoản thanh toán được xác nhận nên không thể chỉnh sửa hoặc hủy. Vui lòng tạo dòng điều chỉnh ở phiếu kỳ sau.',
      );
    }

    assertNoUpdateDeleteConflict(input.capNhatDong ?? [], input.dieuChinhXoa ?? []);

    const duLieuTruoc = buildInvoiceAuditSnapshot(beforeInvoice);
    const lineById = new Map(beforeInvoice.chiTietPhieu.map((ct) => [ct.maChiTiet, ct]));

    if (input.ghiChu !== undefined) {
      await tx.phieuBaoPhi.update({
        where: { maPhieu },
        data: { ghiChu: input.ghiChu },
      });
    }

    for (const upd of input.capNhatDong ?? []) {
      const line = lineById.get(upd.maChiTiet);
      if (!line) {
        throw new AppError(400, 'DONG_PHIEU_KHONG_HOP_LE', 'Dòng chi tiết không thuộc phiếu này.');
      }
      assertNotSystemLine(line.loaiKhoan);
      if (line.loaiKhoan !== LoaiKhoan.DIEU_CHINH && upd.soTien < 0) {
        throw new AppError(
          400,
          'SO_TIEN_KHONG_HOP_LE',
          'Dòng tiền phòng, dịch vụ và sự cố không được âm; để giảm tiền hãy thêm dòng Điều chỉnh âm.',
        );
      }
      if (line.loaiKhoan === LoaiKhoan.DIEU_CHINH && upd.soTien === 0) {
        throw new AppError(
          400,
          'SO_TIEN_KHONG_HOP_LE',
          'Số tiền dòng điều chỉnh phải khác 0.',
        );
      }
      if (line.loaiKhoan === LoaiKhoan.DIEU_CHINH && upd.lyDoDieuChinh === null) {
        throw new AppError(
          400,
          'THIEU_LY_DO_DIEU_CHINH',
          'Dòng điều chỉnh bắt buộc phải có lý do.',
        );
      }
      await tx.chiTietPhieu.update({
        where: { maChiTiet: upd.maChiTiet },
        data: {
          ...(line.loaiKhoan === LoaiKhoan.DIEU_CHINH ? { donGia: upd.soTien } : {}),
          soTien: upd.soTien,
          ...(upd.lyDoDieuChinh !== undefined ? { lyDoDieuChinh: upd.lyDoDieuChinh } : {}),
        },
      });
    }

    for (const delId of input.dieuChinhXoa ?? []) {
      const line = lineById.get(delId);
      if (!line || line.loaiKhoan !== LoaiKhoan.DIEU_CHINH) {
        throw new AppError(400, 'KHONG_THE_XOA_DONG', 'Chỉ được xóa các dòng điều chỉnh.');
      }
      await tx.chiTietPhieu.delete({ where: { maChiTiet: delId } });
    }

    await createAdjustmentLinesInTx(tx, maPhieu, input.dieuChinhThem ?? []);

    let finalAfterInvoice = (await fetchInvoiceWithRelations(tx, maPhieu))!;
    const duLieuSau = buildInvoiceAuditSnapshot(finalAfterInvoice);
    if (JSON.stringify(duLieuTruoc) === JSON.stringify(duLieuSau)) {
      throw new AppError(
        400,
        'KHONG_CO_THAY_DOI',
        'Không có thay đổi nào so với phiếu hiện tại.',
      );
    }

    if (
      finalAfterInvoice.loaiPhieu === LoaiPhieu.THANH_LY &&
      duLieuSau.tongTien <= 0 &&
      finalAfterInvoice.hanThanhToan !== null
    ) {
      await tx.phieuBaoPhi.update({
        where: { maPhieu },
        data: { hanThanhToan: null },
      });
      finalAfterInvoice = (await fetchInvoiceWithRelations(tx, maPhieu))!;
    }

    await tx.nhatKyThayDoi.create({
      data: {
        maTaiKhoan,
        loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
        maDoiTuong: maPhieu,
        duLieuTruoc: duLieuTruoc as unknown as Prisma.InputJsonValue,
        duLieuSau: duLieuSau as unknown as Prisma.InputJsonValue,
        lyDo: input.lyDo,
      },
    });

    const activeAccountIds = finalAfterInvoice.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    const phongLower = formatTenPhongDisplay(finalAfterInvoice.hopDong.phong.tenPhong, false);
    const kyVi = formatKyThangVi(finalAfterInvoice.kyThang);
    await createNotificationInTx(tx, {
      maNhaTro: finalAfterInvoice.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
      tieuDe: `Điều chỉnh phiếu báo phí ${phongLower} (${kyVi})`,
      noiDung: `Phiếu báo phí ${phongLower} (${kyVi}) đã được điều chỉnh. Lý do: ${input.lyDo}.`,
      maDoiTuong: maPhieu,
      recipientAccountIds: activeAccountIds,
    });

    return serializeFullInvoiceDetail(tx, finalAfterInvoice, 'CHU_TRO');
  });
}

export async function createPhieuBatch(
  maNhaTro: number,
  maTaiKhoan: number,
  input: { kyThang: string; maHopDongList?: number[] },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const { kyThang, maHopDongList } = input;
  const maxAllowedKy = addMonthsKyThang(todayVietnamDateOnly().slice(0, 7), 1);
  if (kyThang > maxAllowedKy) {
    throw new AppError(
      400,
      'KY_PHIEU_TUONG_LAI',
      `Chỉ được lập phiếu báo phí tối đa đến kỳ kế tiếp (${formatKyThangVi(maxAllowedKy)}).`,
    );
  }

  const filterIds = maHopDongList && maHopDongList.length > 0 ? maHopDongList : undefined;
  const activeContracts = await prisma.hopDong.findMany({
    where: {
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      ...(filterIds ? { maHopDong: { in: filterIds } } : {}),
      phong: { maNhaTro },
      phieuBaoPhi: {
        none: {
          OR: [
            { loaiPhieu: LoaiPhieu.THANH_LY },
            {
              loaiPhieu: LoaiPhieu.DINH_KY,
              kyThang,
              trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
            },
          ],
        },
      },
    },
    include: {
      phong: { select: { tenPhong: true } },
    },
    orderBy: [{ maHopDong: 'asc' }],
  });

  const eligible = activeContracts.filter(
    (hd) => checkContractBillingPeriodEligibility(hd, kyThang) === null,
  );

  const maPhieuList: number[] = [];
  const boQua: Array<{ maHopDong: number; tenPhong: string; lyDo: string }> = [];

  for (const hd of eligible) {
    try {
      const created = await prisma.$transaction(
        (tx) =>
          generatePeriodicDraftInTx(tx, hd.maHopDong, kyThang, {
            allowRecoverDaBo: true,
          }),
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      maPhieuList.push(created.maPhieu);
    } catch (err) {
      if (err instanceof AppError) {
        boQua.push({
          maHopDong: hd.maHopDong,
          tenPhong: hd.phong.tenPhong,
          lyDo: err.message,
        });
      } else {
        throw err;
      }
    }
  }

  return {
    ok: true as const,
    kyThang,
    soDaTao: maPhieuList.length,
    maPhieuList,
    boQua,
  };
}

export async function publishPhieuBatch(
  maNhaTro: number,
  maTaiKhoan: number,
  input: { kyThang: string; maPhieuList?: number[] },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);
  const { kyThang, maPhieuList } = input;
  const filterIds = maPhieuList && maPhieuList.length > 0 ? maPhieuList : undefined;

  const drafts = await prisma.phieuBaoPhi.findMany({
    where: {
      kyThang,
      loaiPhieu: LoaiPhieu.DINH_KY,
      trangThai: TrangThaiPhieuBaoPhi.NHAP,
      ...(filterIds ? { maPhieu: { in: filterIds } } : {}),
      hopDong: { phong: { maNhaTro } },
    },
    include: {
      hopDong: { include: { phong: { select: { tenPhong: true } } } },
    },
    orderBy: [{ maPhieu: 'asc' }],
  });

  const daPhatHanh: Array<{ maPhieu: number; tenPhong: string; tongTien: number }> = [];
  const boQua: Array<{ maPhieu: number; tenPhong: string; code: string; lyDo: string }> = [];
  let tongTienPhatHanh = 0;

  for (const draft of drafts) {
    try {
      const published = await publishPhieu(draft.maPhieu, maTaiKhoan);
      daPhatHanh.push({
        maPhieu: published.maPhieu,
        tenPhong: draft.hopDong.phong.tenPhong,
        tongTien: published.tongTien,
      });
      tongTienPhatHanh += published.tongTien;
    } catch (err) {
      if (err instanceof AppError) {
        boQua.push({
          maPhieu: draft.maPhieu,
          tenPhong: draft.hopDong.phong.tenPhong,
          code: err.code,
          lyDo: err.message,
        });
      } else {
        throw err;
      }
    }
  }

  return {
    ok: true as const,
    kyThang,
    soDaPhatHanh: daPhatHanh.length,
    tongTienPhatHanh,
    daPhatHanh,
    boQua,
  };
}
