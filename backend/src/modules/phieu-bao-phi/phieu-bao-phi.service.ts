import {
  BenChiuChiPhi,
  CachTinhDichVu,
  LoaiDoiTuongNhatKy,
  LoaiKhoan,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  TrangThaiThanhToan,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  addDaysDateOnly,
  dateToIsoDateOnly,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import {
  computeInvoiceAmounts,
  computeRoomRentLine,
  recalculateDraftMetersInTx,
} from './phieu-bao-phi.calc.js';
import type {
  AdjustIssuedPhieuInput,
  UpdateDraftPhieuInput,
} from './phieu-bao-phi.validation.js';

function isMissingMeterLine(line: {
  loaiKhoan: string;
  chiSoMoi: number | null;
  dichVu: { cachTinh: string } | null;
}, startMonth: string, kyThang: string): boolean {
  if (
    line.loaiKhoan !== LoaiKhoan.DICH_VU ||
    !line.dichVu ||
    line.dichVu.cachTinh !== CachTinhDichVu.THEO_CHI_SO
  ) {
    return false;
  }
  return kyThang > startMonth && line.chiSoMoi === null;
}

async function fetchInvoiceWithRelations(tx: DbClient, maPhieu: number) {
  return tx.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: {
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
    },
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

  return {
    maPhieu: invoice.maPhieu,
    maHopDong: invoice.maHopDong,
    maPhong: invoice.hopDong.maPhong,
    tenPhong: invoice.hopDong.phong.tenPhong,
    khuDay: invoice.hopDong.phong.khuDay,
    maNhaTro: invoice.hopDong.phong.maNhaTro,
    tenNhaTro: invoice.hopDong.phong.nhaTro.tenNhaTro,
    nguoiDungTen,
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
      invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH && amounts.soDaTra === 0,
  };
}

async function serializeFullInvoiceDetail(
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

  return {
    vaiTroXem,
    ...summary,
    ngayBatDauHopDong: dateToIsoDateOnly(invoice.hopDong.ngayBatDau),
    chiTietPhieu: invoice.chiTietPhieu.map((ct) => ({
      maChiTiet: ct.maChiTiet,
      maDichVu: ct.maDichVu,
      maSuCo: ct.maSuCo,
      maChiSo: ct.maChiSo,
      chiSoCu: ct.chiSoCu,
      chiSoMoi: ct.chiSoMoi,
      loaiKhoan: ct.loaiKhoan as LoaiKhoan,
      cachTinh: ct.dichVu?.cachTinh ?? null,
      loaiDichVu: ct.dichVu?.loaiDichVu ?? null,
      donViTinh: ct.dichVu?.donViTinh ?? null,
      noiDung: ct.noiDung,
      soLuong: Number(ct.soLuong.toString()),
      donGia: toVnd(ct.donGia),
      soTien: toVnd(ct.soTien),
      lyDoDieuChinh: ct.lyDoDieuChinh,
      thieuChiSo: isMissingMeterLine(ct, startMonth, invoice.kyThang),
      hinhAnhCongTo: ct.chiSoDienNuoc
        ? ct.dichVu?.loaiDichVu === 'DIEN'
          ? ct.chiSoDienNuoc.hinhAnhDien
          : ct.chiSoDienNuoc.hinhAnhNuoc
        : null,
    })),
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
  options: { allowRecoverDaBo: boolean },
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

  const startIso = dateToIsoDateOnly(hd.ngayBatDau);
  const startMonth = startIso.slice(0, 7);
  const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);

  if (kyThang < startMonth) {
    throw new AppError(
      400,
      'KY_PHIEU_TRUOC_BAT_DAU',
      `Không thể lập phiếu cho kỳ ${kyThang} vì hợp đồng bắt đầu từ ${startMonth}.`,
    );
  }
  if (startMonth < entryMonth && kyThang <= entryMonth) {
    throw new AppError(
      400,
      'KY_PHIEU_TRUOC_THANG_NHAP',
      `Hợp đồng bắt đầu trước khi dùng ứng dụng (${startMonth}), phiếu đầu tiên bắt đầu từ tháng sau tháng nhập.`,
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
        `Hợp đồng này đã có phiếu báo phí kỳ ${kyThang}.`,
      );
    }
    if (!options.allowRecoverDaBo) {
      throw new AppError(
        409,
        'PHIEU_KY_DA_BO',
        `Phiếu kỳ ${kyThang} đã bị Chủ trọ xóa bỏ trước đó.`,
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
          noiDung: `${dv.tenDichVu} kỳ ${kyThang}`,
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

  // 3. Sự cố HOAN_TAT do Khách thuê chịu chưa gắn phiếu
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

  for (const sc of incidents) {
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
  });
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
  const draftRows = await prisma.phieuBaoPhi.findMany({
    where: {
      hopDong: { phong: { maNhaTro } },
      kyThang,
      trangThai: TrangThaiPhieuBaoPhi.NHAP,
      loaiPhieu: LoaiPhieu.DINH_KY,
    },
    select: { maPhieu: true },
  });
  for (const d of draftRows) {
    await prisma.$transaction((tx) => recalculateDraftMetersInTx(tx, d.maPhieu));
  }

  const rows = await prisma.phieuBaoPhi.findMany({
    where: {
      hopDong: { phong: { maNhaTro } },
      trangThai: query.trangThai ?? { not: TrangThaiPhieuBaoPhi.DA_BO },
      ...(query.kyThang ? { kyThang: query.kyThang } : { kyThang }),
      ...(query.loaiPhieu ? { loaiPhieu: query.loaiPhieu } : {}),
    },
    include: {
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
                },
              },
            },
          },
          thanhVien: {
            where: { ngayRoi: null },
            include: { taiKhoan: { select: { soDienThoai: true } } },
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
              hinhAnhDien: true,
              hinhAnhNuoc: true,
            },
          },
        },
      },
      thanhToan: true,
    },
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

  const eligibleContracts = activeContracts.filter((hd) => {
    const startMonth = dateToIsoDateOnly(hd.ngayBatDau).slice(0, 7);
    const entryMonth = todayVietnamDateOnly(hd.ngayTao).slice(0, 7);
    if (kyThang < startMonth) return false;
    if (startMonth < entryMonth && kyThang <= entryMonth) return false;
    return true;
  });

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
    include: {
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
                },
              },
            },
          },
          thanhVien: {
            where: { ngayRoi: null },
            include: { taiKhoan: { select: { soDienThoai: true } } },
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
              hinhAnhDien: true,
              hinhAnhNuoc: true,
            },
          },
        },
      },
      thanhToan: true,
    },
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
      await recalculateDraftMetersInTx(tx, maPhieu);
    }
    const full = await fetchInvoiceWithRelations(tx, maPhieu);
    if (!full) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
    }
    return serializeFullInvoiceDetail(tx, full, isLandlord ? 'CHU_TRO' : 'KHACH_THUE');
  });
}

async function lockInvoiceForLandlord(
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
    FOR UPDATE`;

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

    const lineById = new Map(invoice.chiTietPhieu.map((ct) => [ct.maChiTiet, ct]));

    if (input.ghiChu !== undefined) {
      await tx.phieuBaoPhi.update({
        where: { maPhieu },
        data: { ghiChu: input.ghiChu },
      });
    }

    for (const upd of input.dichVuCapNhat ?? []) {
      const line = lineById.get(upd.maChiTiet);
      if (!line || line.loaiKhoan !== LoaiKhoan.DICH_VU) {
        throw new AppError(
          400,
          'DONG_PHIEU_KHONG_HOP_LE',
          'Chỉ được điều chỉnh các dòng dịch vụ thuộc phiếu này.',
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

    for (const add of input.dieuChinhThem ?? []) {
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

    await recalculateDraftMetersInTx(tx, maPhieu);
    const updated = await fetchInvoiceWithRelations(tx, maPhieu);
    return serializeFullInvoiceDetail(tx, updated!, 'CHU_TRO');
  });
}

export async function deleteDraftPhieu(maPhieu: number, maTaiKhoan: number) {
  return prisma.$transaction(async (tx) => {
    const invoice = await lockInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (
      invoice.trangThai !== TrangThaiPhieuBaoPhi.NHAP ||
      invoice.loaiPhieu !== LoaiPhieu.DINH_KY
    ) {
      throw new AppError(
        409,
        'KHONG_THE_XOA_PHIEU',
        'Chỉ được xóa phiếu báo phí định kỳ còn ở trạng thái Nháp.',
      );
    }

    await tx.chiTietPhieu.deleteMany({ where: { maPhieu } });
    await tx.phieuBaoPhi.update({
      where: { maPhieu },
      data: { trangThai: TrangThaiPhieuBaoPhi.DA_BO },
    });

    return { ok: true, maPhieu };
  });
}

export async function publishPhieu(
  maPhieu: number,
  maTaiKhoan: number,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const invoice = await lockInvoiceForLandlord(tx, maPhieu, maTaiKhoan);
    if (invoice.trangThai !== TrangThaiPhieuBaoPhi.NHAP) {
      throw new AppError(
        409,
        'PHIEU_KHONG_PHAI_NHAP',
        'Chỉ có thể phát hành phiếu đang ở trạng thái Nháp.',
      );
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

    const todayVN = todayVietnamDateOnly(now);
    const dueDays = invoice.hopDong.phong.nhaTro.soNgayHanThanhToan;
    const dueStr = addDaysDateOnly(todayVN, dueDays);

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

    await createNotificationInTx(tx, {
      maNhaTro: refreshed!.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
      tieuDe: `Phiếu báo phí phòng ${refreshed!.hopDong.phong.tenPhong} kỳ ${refreshed!.kyThang}`,
      noiDung: `Phòng ${refreshed!.hopDong.phong.tenPhong} có phiếu báo phí kỳ ${refreshed!.kyThang} tổng tiền ${new Intl.NumberFormat('vi-VN').format(summary.tongTien)} đ, hạn thanh toán ${dueStr.split('-').reverse().join('/')}.`,
      maDoiTuong: maPhieu,
      recipientAccountIds: activeAccountIds,
    });

    return serializeFullInvoiceDetail(tx, refreshed!, 'CHU_TRO');
  });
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
      if (
        line.loaiKhoan === LoaiKhoan.KHAU_TRU_COC ||
        line.loaiKhoan === LoaiKhoan.CONG_NO_CU
      ) {
        throw new AppError(
          400,
          'KHONG_THE_SUA_DONG_HE_THONG',
          'Không được chỉnh sửa trực tiếp dòng khấu trừ cọc hoặc công nợ cũ; hãy thêm dòng Điều chỉnh.',
        );
      }
      if (line.loaiKhoan !== LoaiKhoan.DIEU_CHINH && upd.soTien < 0) {
        throw new AppError(
          400,
          'SO_TIEN_KHONG_HOP_LE',
          'Dòng tiền phòng, dịch vụ và sự cố không được âm; để giảm tiền hãy thêm dòng Điều chỉnh âm.',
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

    for (const add of input.dieuChinhThem ?? []) {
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

    const afterInvoice = await fetchInvoiceWithRelations(tx, maPhieu);
    const duLieuSau = buildInvoiceAuditSnapshot(afterInvoice!);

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

    const activeAccountIds = afterInvoice!.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    await createNotificationInTx(tx, {
      maNhaTro: afterInvoice!.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
      tieuDe: `Điều chỉnh phiếu báo phí ${afterInvoice!.hopDong.phong.tenPhong} kỳ ${afterInvoice!.kyThang}`,
      noiDung: `Phiếu báo phí phòng ${afterInvoice!.hopDong.phong.tenPhong} kỳ ${afterInvoice!.kyThang} đã được điều chỉnh. Lý do: ${input.lyDo}.`,
      maDoiTuong: maPhieu,
      recipientAccountIds: activeAccountIds,
    });

    return serializeFullInvoiceDetail(tx, afterInvoice!, 'CHU_TRO');
  });
}
