import {
  HinhThucThanhToan,
  LoaiThongBao,
  TrangThaiDoiChieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  buildVietQrImageUrl,
  extractMaPhieuFromContent,
  findVietQrBankByBin,
  formatMaThamChieu,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  formatDateVi,
  formatKyThangVi,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain, toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { computeInvoiceAmounts } from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type {
  BaoChuyenKhoanInput,
  DoiChieuGiaoDichInput,
  ThuTienMatInput,
  TuChoiThanhToanInput,
  XacNhanThanhToanInput,
} from './thanh-toan.validation.js';

function serializePayment(tt: {
  maThanhToan: number;
  maPhieu: number;
  hinhThuc: string;
  soTien: Prisma.Decimal;
  trangThai: string;
  thoiDiemTao: Date;
  hinhAnhChungTu: string | null;
  tenNguoiTra: string | null;
  lyDoTuChoi: string | null;
  thoiDiemXacNhan: Date | null;
  ghiChu: string | null;
}) {
  return {
    maThanhToan: tt.maThanhToan,
    maPhieu: tt.maPhieu,
    hinhThuc: tt.hinhThuc as HinhThucThanhToan,
    soTien: toVnd(tt.soTien),
    trangThai: tt.trangThai as TrangThaiThanhToan,
    thoiDiemTao: tt.thoiDiemTao.toISOString(),
    hinhAnhChungTu: tt.hinhAnhChungTu,
    tenNguoiTra: tt.tenNguoiTra,
    lyDoTuChoi: tt.lyDoTuChoi,
    thoiDiemXacNhan: tt.thoiDiemXacNhan ? tt.thoiDiemXacNhan.toISOString() : null,
    ghiChu: tt.ghiChu,
  };
}

/**
 * Dùng chung cho webhook tự động và đối chiếu "Xác nhận vào phiếu":
 * khớp với báo chuyển khoản CHO_XAC_NHAN cũ nhất cùng số tiền (cập nhật có điều kiện)
 * hoặc tạo mới bản ghi CHUYEN_KHOAN DA_XAC_NHAN. Phải gọi sau khi đã FOR UPDATE khóa PHIEUBAOPHI.
 */
export async function confirmOrCreateTransferPaymentInTx(
  tx: DbClient,
  params: {
    maPhieu: number;
    amount: number;
    now: Date;
    ghiChuFallback: string | null;
  },
): Promise<{ maThanhToan: number; matchedPending: boolean }> {
  const oldestPending = await tx.thanhToan.findFirst({
    where: {
      maPhieu: params.maPhieu,
      hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
      trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
      soTien: params.amount,
      giaoDichNganHang: { is: null },
    },
    orderBy: [{ thoiDiemTao: 'asc' }, { maThanhToan: 'asc' }],
  });

  if (oldestPending) {
    const upd = await tx.thanhToan.updateMany({
      where: {
        maThanhToan: oldestPending.maThanhToan,
        trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
      },
      data: {
        trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
        thoiDiemXacNhan: params.now,
      },
    });
    if (upd.count === 1) {
      return { maThanhToan: oldestPending.maThanhToan, matchedPending: true };
    }
  }

  const created = await tx.thanhToan.create({
    data: {
      maPhieu: params.maPhieu,
      hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
      soTien: params.amount,
      trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
      thoiDiemXacNhan: params.now,
      tenNguoiTra: null,
      ghiChu: params.ghiChuFallback,
    },
  });

  return { maThanhToan: created.maThanhToan, matchedPending: false };
}

export async function getPhieuVietQr(maPhieu: number, maTaiKhoan: number) {
  const phieu = await prisma.phieuBaoPhi.findUnique({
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
                },
              },
            },
          },
          thanhVien: {
            where: { ngayRoi: null },
            select: { maTaiKhoan: true },
          },
        },
      },
      chiTietPhieu: { select: { soTien: true } },
      thanhToan: { select: { trangThai: true, soTien: true } },
    },
  });

  if (!phieu || phieu.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }

  const isLandlord = phieu.hopDong.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveTenant = phieu.hopDong.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);
  if (!isLandlord && !isActiveTenant) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xem mã thanh toán của phiếu này.');
  }

  if (phieu.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
    throw new AppError(409, 'PHIEU_CHUA_PHAT_HANH', 'Phiếu báo phí chưa được phát hành.');
  }
  if (phieu.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
    throw new AppError(
      409,
      'PHIEU_DA_CHUYEN_THANH_LY',
      'Phiếu này đã được chuyển vào phiếu thanh lý, vui lòng thanh toán tại phiếu thanh lý.',
    );
  }

  const amounts = computeInvoiceAmounts(phieu);
  if (amounts.soConThieu <= 0) {
    throw new AppError(
      409,
      'PHIEU_DA_THANH_TOAN_DU',
      'Phiếu báo phí đã được thanh toán đủ, không cần tạo mã VietQR.',
    );
  }

  const landlord = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan: phieu.hopDong.phong.nhaTro.maTaiKhoan },
    select: {
      maNganHang: true,
      soTaiKhoan: true,
      tenChuTaiKhoan: true,
    },
  });
  if (!landlord?.maNganHang || !landlord.soTaiKhoan || !landlord.tenChuTaiKhoan) {
    throw new AppError(
      400,
      'CHUA_CO_TAI_KHOAN_NGAN_HANG',
      'Chủ trọ chưa thiết lập tài khoản ngân hàng nhận tiền nên chưa thể tạo mã VietQR.',
    );
  }

  const qrUrl = buildVietQrImageUrl({
    bankBin: landlord.maNganHang,
    accountNo: landlord.soTaiKhoan,
    amount: amounts.soConThieu,
    addInfo: amounts.maThamChieu,
    accountName: landlord.tenChuTaiKhoan,
  });

  return {
    maPhieu,
    maThamChieu: amounts.maThamChieu,
    noiDungChuyenKhoan: amounts.maThamChieu,
    tongTien: amounts.tongTien,
    soDaTra: amounts.soDaTra,
    soConThieu: amounts.soConThieu,
    maNganHang: landlord.maNganHang,
    nganHang: findVietQrBankByBin(landlord.maNganHang) ?? null,
    soTaiKhoan: landlord.soTaiKhoan,
    tenChuTaiKhoan: landlord.tenChuTaiKhoan,
    qrUrl,
  };
}

export async function reportTransferProof(
  maPhieu: number,
  maTaiKhoan: number,
  input: BaoChuyenKhoanInput,
) {
  const reporter = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan },
    select: { hoTen: true },
  });
  if (!reporter) {
    throw new AppError(404, 'KHONG_TIM_THAY_TAI_KHOAN', 'Không tìm thấy tài khoản.');
  }

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      Array<{ maPhieu: number; trangThai: string; kyThang: string }>
    >`SELECT maPhieu, trangThai, kyThang FROM PHIEUBAOPHI WHERE maPhieu = ${maPhieu} FOR UPDATE`;
    const row = locked[0];
    if (!row || row.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
    }

    const phieu = await tx.phieuBaoPhi.findUnique({
      where: { maPhieu },
      include: {
        hopDong: {
          include: {
            phong: {
              include: {
                nhaTro: { select: { maNhaTro: true, maTaiKhoan: true, tenNhaTro: true } },
              },
            },
            thanhVien: {
              where: { ngayRoi: null },
              select: { maTaiKhoan: true },
            },
          },
        },
        chiTietPhieu: { select: { soTien: true } },
        thanhToan: { select: { trangThai: true, soTien: true } },
      },
    });
    if (!phieu) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
    }

    const isActiveTenant = phieu.hopDong.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);
    if (!isActiveTenant) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Chỉ thành viên hợp đồng chưa rời mới được gửi báo chuyển khoản.',
      );
    }

    if (row.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
      throw new AppError(
        409,
        'PHIEU_KHONG_THE_BAO_CHUYEN_KHOAN',
        'Chỉ được báo chuyển khoản cho phiếu đang ở trạng thái Đã phát hành.',
      );
    }

    const amounts = computeInvoiceAmounts(phieu);
    if (amounts.soConThieu <= 0) {
      throw new AppError(
        409,
        'PHIEU_DA_THANH_TOAN_DU',
        'Phiếu báo phí đã thanh toán đủ hoặc đã tất toán, không cần báo chuyển khoản.',
      );
    }

    const created = await tx.thanhToan.create({
      data: {
        maPhieu,
        hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
        soTien: input.soTien,
        trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
        hinhAnhChungTu: input.hinhAnhChungTu,
        tenNguoiTra: reporter.hoTen,
        ghiChu: input.ghiChu ?? null,
      },
    });

    const phongLower = formatTenPhongDisplay(phieu.hopDong.phong.tenPhong, false);
    const kyVi = formatKyThangVi(phieu.kyThang);
    await createNotificationInTx(tx, {
      maNhaTro: phieu.hopDong.phong.nhaTro.maNhaTro,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      tieuDe: `Báo chuyển khoản ${phongLower} (${kyVi})`,
      noiDung: `${reporter.hoTen} đã báo chuyển khoản ${formatVndPlain(input.soTien)} cho ${phongLower} (${kyVi}, ${formatMaThamChieu(maPhieu)}). Vui lòng kiểm tra và xác nhận.`,
      maDoiTuong: maPhieu,
      recipientAccountIds: [phieu.hopDong.phong.nhaTro.maTaiKhoan],
    });

    return serializePayment(created);
  });
}

export async function confirmTransferReport(
  maThanhToan: number,
  landlordId: number,
  input: XacNhanThanhToanInput,
  now = new Date(),
) {
  const paymentRef = await prisma.thanhToan.findUnique({
    where: { maThanhToan },
    select: { maPhieu: true },
  });
  if (!paymentRef) {
    throw new AppError(404, 'KHONG_TIM_THAY_THANH_TOAN', 'Không tìm thấy khoản báo chuyển khoản.');
  }

  return prisma.$transaction(async (tx) => {
    // Khóa PHIEUBAOPHI làm truy vấn đầu tiên để đồng bộ thứ tự khóa với webhook.service.ts
    const locked = await tx.$queryRaw<
      Array<{ maPhieu: number; trangThaiPhieu: string; chuSoHuu: number }>
    >`SELECT pbp.maPhieu, pbp.trangThai AS trangThaiPhieu, nt.maTaiKhoan AS chuSoHuu
      FROM PHIEUBAOPHI pbp
      INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE pbp.maPhieu = ${paymentRef.maPhieu}
      FOR UPDATE OF pbp`;

    const row = locked[0];
    if (!row || row.trangThaiPhieu === TrangThaiPhieuBaoPhi.DA_BO) {
      throw new AppError(404, 'KHONG_TIM_THAY_THANH_TOAN', 'Không tìm thấy khoản báo chuyển khoản.');
    }
    if (row.chuSoHuu !== landlordId) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xác nhận thanh toán này.');
    }
    if (row.trangThaiPhieu === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
      throw new AppError(
        409,
        'PHIEU_DA_CHUYEN_THANH_LY',
        'Phiếu này đã được chuyển vào phiếu thanh lý, không thể xác nhận thanh toán trực tiếp tại đây.',
      );
    }
    if (row.trangThaiPhieu !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
      throw new AppError(409, 'PHIEU_KHONG_HOP_LE', 'Phiếu báo phí không ở trạng thái Đã phát hành.');
    }

    const upd = await tx.thanhToan.updateMany({
      where: {
        maThanhToan,
        hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
        trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
      },
      data: {
        trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
        thoiDiemXacNhan: now,
        ...(input.ghiChu !== undefined ? { ghiChu: input.ghiChu } : {}),
      },
    });
    if (upd.count !== 1) {
      throw new AppError(
        409,
        'THANH_TOAN_DA_XU_LY',
        'Khoản thanh toán này đã được xử lý trước đó (có thể đã được xác nhận tự động hoặc từ chối).',
      );
    }

    const updated = await tx.thanhToan.findUnique({
      where: { maThanhToan },
      include: {
        phieuBaoPhi: {
          include: {
            hopDong: {
              include: {
                phong: { select: { maNhaTro: true, tenPhong: true } },
                thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
              },
            },
          },
        },
      },
    });

    const recipientIds = updated!.phieuBaoPhi.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    await createNotificationInTx(tx, {
      maNhaTro: updated!.phieuBaoPhi.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      tieuDe: `Đã xác nhận chuyển khoản ${formatTenPhongDisplay(updated!.phieuBaoPhi.hopDong.phong.tenPhong, false)}`,
      noiDung: `Chủ trọ đã xác nhận khoản chuyển khoản ${formatVndPlain(toVnd(updated!.soTien))} cho phiếu ${formatKyThangVi(updated!.phieuBaoPhi.kyThang)} (${formatMaThamChieu(updated!.maPhieu)}).`,
      maDoiTuong: updated!.maPhieu,
      recipientAccountIds: recipientIds,
    });

    return serializePayment(updated!);
  });
}

export async function rejectTransferReport(
  maThanhToan: number,
  landlordId: number,
  input: TuChoiThanhToanInput,
) {
  const paymentRef = await prisma.thanhToan.findUnique({
    where: { maThanhToan },
    select: { maPhieu: true },
  });
  if (!paymentRef) {
    throw new AppError(404, 'KHONG_TIM_THAY_THANH_TOAN', 'Không tìm thấy khoản báo chuyển khoản.');
  }

  return prisma.$transaction(async (tx) => {
    // Khóa PHIEUBAOPHI trước THANHTOAN để tránh đảo thứ tự khóa giữa các luồng
    const locked = await tx.$queryRaw<
      Array<{ maPhieu: number; trangThaiPhieu: string; chuSoHuu: number }>
    >`SELECT pbp.maPhieu, pbp.trangThai AS trangThaiPhieu, nt.maTaiKhoan AS chuSoHuu
      FROM PHIEUBAOPHI pbp
      INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE pbp.maPhieu = ${paymentRef.maPhieu}
      FOR UPDATE OF pbp`;

    const row = locked[0];
    if (!row || row.trangThaiPhieu === TrangThaiPhieuBaoPhi.DA_BO) {
      throw new AppError(404, 'KHONG_TIM_THAY_THANH_TOAN', 'Không tìm thấy khoản báo chuyển khoản.');
    }
    if (row.chuSoHuu !== landlordId) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền từ chối thanh toán này.');
    }

    const upd = await tx.thanhToan.updateMany({
      where: {
        maThanhToan,
        hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
        trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
      },
      data: {
        trangThai: TrangThaiThanhToan.TU_CHOI,
        lyDoTuChoi: input.lyDoTuChoi,
      },
    });
    if (upd.count !== 1) {
      throw new AppError(
        409,
        'THANH_TOAN_DA_XU_LY',
        'Khoản thanh toán này đã được xử lý trước đó.',
      );
    }

    const updated = await tx.thanhToan.findUnique({
      where: { maThanhToan },
      include: {
        phieuBaoPhi: {
          include: {
            hopDong: {
              include: {
                phong: { select: { maNhaTro: true, tenPhong: true } },
                thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
              },
            },
          },
        },
      },
    });

    const recipientIds = updated!.phieuBaoPhi.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    await createNotificationInTx(tx, {
      maNhaTro: updated!.phieuBaoPhi.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      tieuDe: `Từ chối báo chuyển khoản ${formatTenPhongDisplay(updated!.phieuBaoPhi.hopDong.phong.tenPhong, false)}`,
      noiDung: `Báo chuyển khoản ${formatVndPlain(toVnd(updated!.soTien))} (${formatMaThamChieu(updated!.maPhieu)}, ${formatKyThangVi(updated!.phieuBaoPhi.kyThang)}) bị từ chối. Lý do: ${input.lyDoTuChoi}.`,
      maDoiTuong: updated!.maPhieu,
      recipientAccountIds: recipientIds,
    });

    return serializePayment(updated!);
  });
}

export async function recordCashPayment(
  maPhieu: number,
  landlordId: number,
  input: ThuTienMatInput,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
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
    if (row.chuSoHuu !== landlordId) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Chỉ Chủ trọ mới được thu tiền mặt cho phiếu này.');
    }
    if (row.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
      throw new AppError(
        409,
        'PHIEU_KHONG_THE_THU_TIEN',
        'Chỉ được thu tiền mặt cho phiếu đang ở trạng thái Đã phát hành.',
      );
    }

    const phieu = await tx.phieuBaoPhi.findUnique({
      where: { maPhieu },
      include: {
        hopDong: {
          include: {
            phong: { select: { maNhaTro: true, tenPhong: true } },
            thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
          },
        },
        chiTietPhieu: { select: { soTien: true } },
        thanhToan: { select: { trangThai: true, soTien: true } },
      },
    });
    const amounts = computeInvoiceAmounts(phieu!);
    if (amounts.soConThieu <= 0) {
      throw new AppError(409, 'PHIEU_DA_THANH_TOAN_DU', 'Phiếu báo phí đã được thanh toán đủ.');
    }
    if (input.soTien > amounts.soConThieu) {
      throw new AppError(
        400,
        'SO_TIEN_VUOT_CON_THIEU',
        `Số tiền mặt không được vượt quá số còn thiếu (${formatVndPlain(amounts.soConThieu)}).`,
      );
    }

    const created = await tx.thanhToan.create({
      data: {
        maPhieu,
        hinhThuc: HinhThucThanhToan.TIEN_MAT,
        soTien: input.soTien,
        trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
        thoiDiemXacNhan: now,
        tenNguoiTra: input.tenNguoiTra ?? null,
        ghiChu: input.ghiChu ?? null,
      },
    });

    const recipientIds = phieu!.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    const phongLower = formatTenPhongDisplay(phieu!.hopDong.phong.tenPhong, false);
    const kyVi = formatKyThangVi(phieu!.kyThang);
    await createNotificationInTx(tx, {
      maNhaTro: phieu!.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      tieuDe: `Đã thu tiền mặt ${phongLower} (${kyVi})`,
      noiDung: `Chủ trọ đã ghi nhận thanh toán tiền mặt ${formatVndPlain(input.soTien)} cho phiếu ${kyVi} (${amounts.maThamChieu}).`,
      maDoiTuong: maPhieu,
      recipientAccountIds: recipientIds,
    });

    return serializePayment(created);
  });
}

export async function listPendingTransferReports(maNhaTro: number, landlordId: number) {
  await assertNhaTroOwnership(maNhaTro, landlordId);

  const rows = await prisma.thanhToan.findMany({
    where: {
      hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
      trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
      phieuBaoPhi: {
        trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
        hopDong: { phong: { maNhaTro } },
      },
    },
    include: {
      phieuBaoPhi: {
        include: {
          hopDong: {
            include: {
              phong: { select: { maPhong: true, tenPhong: true, khuDay: true } },
              thanhVien: {
                where: { ngayRoi: null },
                orderBy: [{ laNguoiDungTen: 'desc' }, { maThanhVien: 'asc' }],
                select: { hoTen: true, laNguoiDungTen: true },
              },
            },
          },
          chiTietPhieu: { select: { soTien: true } },
          thanhToan: { select: { trangThai: true, soTien: true } },
        },
      },
    },
    orderBy: [{ thoiDiemTao: 'asc' }, { maThanhToan: 'asc' }],
  });

  return {
    danhSach: rows.map((tt) => {
      const amounts = computeInvoiceAmounts(tt.phieuBaoPhi);
      const nguoiDungTen =
        tt.phieuBaoPhi.hopDong.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null;
      return {
        ...serializePayment(tt),
        maThamChieu: amounts.maThamChieu,
        kyThang: tt.phieuBaoPhi.kyThang,
        trangThaiPhieu: tt.phieuBaoPhi.trangThai as TrangThaiPhieuBaoPhi,
        tenPhong: tt.phieuBaoPhi.hopDong.phong.tenPhong,
        khuDay: tt.phieuBaoPhi.hopDong.phong.khuDay,
        nguoiDungTen,
        tongTienPhieu: amounts.tongTien,
        soDaTraPhieu: amounts.soDaTra,
        soConThieuPhieu: amounts.soConThieu,
      };
    }),
  };
}

export async function listBankTransactions(
  landlordId: number,
  trangThai?: TrangThaiDoiChieu,
) {
  const [rows, grouped] = await Promise.all([
    prisma.giaoDichNganHang.findMany({
      where: {
        maTaiKhoan: landlordId,
        ...(trangThai ? { trangThaiDoiChieu: trangThai } : {}),
      },
      include: {
        thanhToan: {
          include: {
            phieuBaoPhi: {
              include: {
                hopDong: {
                  include: {
                    phong: {
                      include: {
                        nhaTro: { select: { maNhaTro: true, tenNhaTro: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ thoiDiemGiaoDich: 'desc' }, { maGiaoDich: 'desc' }],
    }),
    prisma.giaoDichNganHang.groupBy({
      by: ['trangThaiDoiChieu'],
      where: { maTaiKhoan: landlordId },
      _count: { _all: true },
    }),
  ]);

  const counts = {
    CAN_DOI_CHIEU: 0,
    DA_KHOP: 0,
    KHONG_GHI_NHAN: 0,
  };
  for (const g of grouped) {
    counts[g.trangThaiDoiChieu] = g._count._all;
  }

  return {
    demTrangThai: counts,
    danhSach: rows.map((gd) => ({
      maGiaoDich: gd.maGiaoDich,
      maGiaoDichNganHang: gd.maGiaoDichNganHang,
      soTien: toVnd(gd.soTien),
      thoiDiemGiaoDich: gd.thoiDiemGiaoDich.toISOString(),
      noiDungChuyenKhoan: gd.noiDungChuyenKhoan,
      maThamChieuGoiY: (() => {
        const num = extractMaPhieuFromContent(gd.noiDungChuyenKhoan);
        return num ? formatMaThamChieu(num) : null;
      })(),
      trangThaiDoiChieu: gd.trangThaiDoiChieu as TrangThaiDoiChieu,
      lyDo: gd.lyDo,
      maThanhToan: gd.maThanhToan,
      thanhToanLienKet: gd.thanhToan
        ? {
            maThanhToan: gd.thanhToan.maThanhToan,
            maPhieu: gd.thanhToan.maPhieu,
            maThamChieu: formatMaThamChieu(gd.thanhToan.maPhieu),
            soTien: toVnd(gd.thanhToan.soTien),
            kyThang: gd.thanhToan.phieuBaoPhi.kyThang,
            tenPhong: gd.thanhToan.phieuBaoPhi.hopDong.phong.tenPhong,
            tenNhaTro: gd.thanhToan.phieuBaoPhi.hopDong.phong.nhaTro.tenNhaTro,
          }
        : null,
    })),
  };
}

export async function getReconcileSuggestions(maGiaoDich: number, landlordId: number) {
  const txRow = await prisma.giaoDichNganHang.findUnique({
    where: { maGiaoDich },
  });
  if (!txRow) {
    throw new AppError(404, 'KHONG_TIM_THAY_GIAO_DICH', 'Không tìm thấy giao dịch ngân hàng.');
  }
  if (txRow.maTaiKhoan !== landlordId) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập giao dịch này.');
  }
  if (txRow.trangThaiDoiChieu !== TrangThaiDoiChieu.CAN_DOI_CHIEU || txRow.maThanhToan !== null) {
    throw new AppError(
      409,
      'GIAO_DICH_DA_DOI_CHIEU',
      'Chỉ giao dịch Cần đối chiếu chưa gắn thanh toán mới có thể đối chiếu.',
    );
  }

  const txAmount = toVnd(txRow.soTien);
  const extractedMaPhieu = extractMaPhieuFromContent(txRow.noiDungChuyenKhoan);

  const [payments, invoices] = await Promise.all([
    prisma.thanhToan.findMany({
      where: {
        hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
        trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
        soTien: txRow.soTien,
        giaoDichNganHang: { is: null },
        phieuBaoPhi: {
          trangThai: { not: TrangThaiPhieuBaoPhi.DA_BO },
          hopDong: {
            phong: { nhaTro: { maTaiKhoan: landlordId } },
          },
        },
      },
      include: {
        phieuBaoPhi: {
          include: {
            hopDong: {
              include: {
                phong: {
                  include: {
                    nhaTro: { select: { maNhaTro: true, tenNhaTro: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ thoiDiemXacNhan: 'desc' }, { maThanhToan: 'desc' }],
    }),
    prisma.phieuBaoPhi.findMany({
      where: {
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        hopDong: {
          phong: { nhaTro: { maTaiKhoan: landlordId } },
        },
      },
      include: {
        hopDong: {
          include: {
            phong: {
              include: {
                nhaTro: { select: { maNhaTro: true, tenNhaTro: true } },
              },
            },
            thanhVien: {
              where: { ngayRoi: null },
              select: { hoTen: true, laNguoiDungTen: true },
            },
          },
        },
        chiTietPhieu: { select: { soTien: true } },
        thanhToan: { select: { trangThai: true, soTien: true } },
      },
      orderBy: [{ kyThang: 'desc' }, { maPhieu: 'desc' }],
    }),
  ]);

  const thanhToanHopLe = payments
    .map((tt) => ({
      maThanhToan: tt.maThanhToan,
      maPhieu: tt.maPhieu,
      maThamChieu: formatMaThamChieu(tt.maPhieu),
      soTien: toVnd(tt.soTien),
      thoiDiemXacNhan: tt.thoiDiemXacNhan ? tt.thoiDiemXacNhan.toISOString() : null,
      tenNguoiTra: tt.tenNguoiTra,
      kyThang: tt.phieuBaoPhi.kyThang,
      tenPhong: tt.phieuBaoPhi.hopDong.phong.tenPhong,
      tenNhaTro: tt.phieuBaoPhi.hopDong.phong.nhaTro.tenNhaTro,
      khopGoiY: tt.maPhieu === extractedMaPhieu && toVnd(tt.soTien) === txAmount,
    }))
    .sort((a, b) => Number(b.khopGoiY) - Number(a.khopGoiY));

  const todayVN = todayVietnamDateOnly();
  const phieuHopLe = invoices
    .map((pbp) => {
      const amounts = computeInvoiceAmounts(pbp, todayVN);
      const nguoiDungTen =
        pbp.hopDong.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null;
      return {
        maPhieu: pbp.maPhieu,
        maThamChieu: amounts.maThamChieu,
        kyThang: pbp.kyThang,
        tenPhong: pbp.hopDong.phong.tenPhong,
        tenNhaTro: pbp.hopDong.phong.nhaTro.tenNhaTro,
        nguoiDungTen,
        tongTien: amounts.tongTien,
        soDaTra: amounts.soDaTra,
        soConThieu: amounts.soConThieu,
        khopMaThamChieu: pbp.maPhieu === extractedMaPhieu,
      };
    })
    .sort((a, b) => {
      if (a.khopMaThamChieu !== b.khopMaThamChieu) {
        return Number(b.khopMaThamChieu) - Number(a.khopMaThamChieu);
      }
      if ((a.soConThieu > 0) !== (b.soConThieu > 0)) {
        return Number(b.soConThieu > 0) - Number(a.soConThieu > 0);
      }
      return b.maPhieu - a.maPhieu;
    });

  return {
    giaoDich: {
      maGiaoDich: txRow.maGiaoDich,
      maGiaoDichNganHang: txRow.maGiaoDichNganHang,
      soTien: txAmount,
      thoiDiemGiaoDich: txRow.thoiDiemGiaoDich.toISOString(),
      noiDungChuyenKhoan: txRow.noiDungChuyenKhoan,
      lyDo: txRow.lyDo,
    },
    thanhToanHopLe,
    phieuHopLe,
  };
}

export async function reconcileBankTransaction(
  maGiaoDich: number,
  landlordId: number,
  input: DoiChieuGiaoDichInput,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const lockedTx = await tx.$queryRaw<
      Array<{
        maGiaoDich: number;
        maTaiKhoan: number;
        maThanhToan: number | null;
        soTien: Prisma.Decimal;
        trangThaiDoiChieu: string;
      }>
    >`SELECT maGiaoDich, maTaiKhoan, maThanhToan, soTien, trangThaiDoiChieu
      FROM GIAODICHNGANHANG
      WHERE maGiaoDich = ${maGiaoDich}
      FOR UPDATE`;

    const gd = lockedTx[0];
    if (!gd) {
      throw new AppError(404, 'KHONG_TIM_THAY_GIAO_DICH', 'Không tìm thấy giao dịch ngân hàng.');
    }
    if (gd.maTaiKhoan !== landlordId) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền đối chiếu giao dịch này.');
    }
    if (
      gd.trangThaiDoiChieu !== TrangThaiDoiChieu.CAN_DOI_CHIEU ||
      gd.maThanhToan !== null
    ) {
      throw new AppError(
        409,
        'GIAO_DICH_DA_DOI_CHIEU',
        'Giao dịch này đã được đối chiếu hoặc đã liên kết thanh toán trước đó.',
      );
    }

    if (input.huongXuLy === 'KHONG_GHI_NHAN') {
      const updated = await tx.giaoDichNganHang.update({
        where: { maGiaoDich },
        data: {
          trangThaiDoiChieu: TrangThaiDoiChieu.KHONG_GHI_NHAN,
          lyDo: input.lyDo,
        },
      });
      return {
        maGiaoDich: updated.maGiaoDich,
        trangThaiDoiChieu: updated.trangThaiDoiChieu as TrangThaiDoiChieu,
        maThanhToan: null,
        lyDo: updated.lyDo,
      };
    }

    if (input.huongXuLy === 'KHOP_DA_XAC_NHAN') {
      const lockedPayment = await tx.$queryRaw<
        Array<{
          maThanhToan: number;
          hinhThuc: string;
          trangThai: string;
          soTien: Prisma.Decimal;
          chuSoHuu: number;
        }>
      >`SELECT tt.maThanhToan, tt.hinhThuc, tt.trangThai, tt.soTien, nt.maTaiKhoan AS chuSoHuu
        FROM THANHTOAN tt
        INNER JOIN PHIEUBAOPHI pbp ON pbp.maPhieu = tt.maPhieu
        INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
        INNER JOIN PHONG p ON p.maPhong = hd.maPhong
        INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
        WHERE tt.maThanhToan = ${input.maThanhToan}
        FOR UPDATE OF tt`;

      const ttRow = lockedPayment[0];
      if (!ttRow) {
        throw new AppError(404, 'KHONG_TIM_THAY_THANH_TOAN', 'Không tìm thấy khoản thanh toán đã chọn.');
      }
      if (ttRow.chuSoHuu !== landlordId) {
        throw new AppError(403, 'KHONG_CO_QUYEN', 'Khoản thanh toán không thuộc nhà trọ của bạn.');
      }
      if (
        ttRow.hinhThuc !== HinhThucThanhToan.CHUYEN_KHOAN ||
        ttRow.trangThai !== TrangThaiThanhToan.DA_XAC_NHAN
      ) {
        throw new AppError(
          400,
          'THANH_TOAN_KHONG_HOP_LE',
          'Chỉ được khớp với khoản chuyển khoản ở trạng thái Đã xác nhận.',
        );
      }
      if (toVnd(ttRow.soTien) !== toVnd(gd.soTien)) {
        throw new AppError(
          400,
          'SO_TIEN_KHONG_KHOP',
          `Số tiền khoản thanh toán (${formatVndPlain(toVnd(ttRow.soTien))}) không khớp với số tiền giao dịch ngân hàng (${formatVndPlain(toVnd(gd.soTien))}).`,
        );
      }

      const alreadyLinked = await tx.giaoDichNganHang.findFirst({
        where: { maThanhToan: input.maThanhToan },
        select: { maGiaoDich: true },
      });
      if (alreadyLinked) {
        throw new AppError(
          409,
          'THANH_TOAN_DA_LIEN_KET',
          'Khoản thanh toán này đã được gắn với một giao dịch ngân hàng khác.',
        );
      }

      const updated = await tx.giaoDichNganHang.update({
        where: { maGiaoDich },
        data: {
          maThanhToan: input.maThanhToan,
          trangThaiDoiChieu: TrangThaiDoiChieu.DA_KHOP,
          lyDo: null,
        },
      });

      return {
        maGiaoDich: updated.maGiaoDich,
        trangThaiDoiChieu: updated.trangThaiDoiChieu as TrangThaiDoiChieu,
        maThanhToan: updated.maThanhToan,
        lyDo: updated.lyDo,
      };
    }

    // Hướng 3: XAC_NHAN_VAO_PHIEU
    const lockedInvoice = await tx.$queryRaw<
      Array<{ maPhieu: number; trangThai: string; chuSoHuu: number }>
    >`SELECT pbp.maPhieu, pbp.trangThai, nt.maTaiKhoan AS chuSoHuu
      FROM PHIEUBAOPHI pbp
      INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE pbp.maPhieu = ${input.maPhieu}
      FOR UPDATE OF pbp`;

    const invRow = lockedInvoice[0];
    if (!invRow || invRow.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí được chọn.');
    }
    if (invRow.chuSoHuu !== landlordId) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Phiếu báo phí không thuộc nhà trọ của bạn.');
    }
    if (invRow.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
      throw new AppError(
        409,
        'PHIEU_DA_CHUYEN_THANH_LY',
        'Phiếu này đã được chuyển vào phiếu thanh lý, vui lòng chọn phiếu thanh lý hoặc phiếu đang phát hành khác.',
      );
    }
    if (invRow.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
      throw new AppError(
        409,
        'PHIEU_CHUA_PHAT_HANH',
        'Chỉ được ghi nhận giao dịch vào phiếu báo phí đã phát hành.',
      );
    }

    const txAmount = toVnd(gd.soTien);
    const confirmed = await confirmOrCreateTransferPaymentInTx(tx, {
      maPhieu: input.maPhieu,
      amount: txAmount,
      now,
      ghiChuFallback: 'Ghi nhận từ đối chiếu giao dịch ngân hàng',
    });

    const updated = await tx.giaoDichNganHang.update({
      where: { maGiaoDich },
      data: {
        maThanhToan: confirmed.maThanhToan,
        trangThaiDoiChieu: TrangThaiDoiChieu.DA_KHOP,
        lyDo: null,
      },
    });

    const invoiceMeta = await tx.phieuBaoPhi.findUnique({
      where: { maPhieu: input.maPhieu },
      include: {
        hopDong: {
          include: {
            phong: { select: { maNhaTro: true, tenPhong: true } },
            thanhVien: { where: { ngayRoi: null }, select: { maTaiKhoan: true } },
          },
        },
      },
    });

    const recipientIds = invoiceMeta!.hopDong.thanhVien
      .filter((tv) => tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    const phongLower = formatTenPhongDisplay(invoiceMeta!.hopDong.phong.tenPhong, false);
    const kyVi = formatKyThangVi(invoiceMeta!.kyThang);
    await createNotificationInTx(tx, {
      maNhaTro: invoiceMeta!.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      tieuDe: `Đã xác nhận thanh toán ${phongLower} (${kyVi})`,
      noiDung: `Giao dịch ngân hàng ${formatVndPlain(txAmount)} đã được ghi nhận vào phiếu ${kyVi} (${formatMaThamChieu(input.maPhieu)}).`,
      maDoiTuong: input.maPhieu,
      recipientAccountIds: recipientIds,
    });

    return {
      maGiaoDich: updated.maGiaoDich,
      trangThaiDoiChieu: updated.trangThaiDoiChieu as TrangThaiDoiChieu,
      maThanhToan: updated.maThanhToan,
      lyDo: updated.lyDo,
    };
  });
}

export async function listCongNoByNhaTro(maNhaTro: number, landlordId: number) {
  await assertNhaTroOwnership(maNhaTro, landlordId);
  const todayVN = todayVietnamDateOnly();

  const invoices = await prisma.phieuBaoPhi.findMany({
    where: {
      trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
      hopDong: { phong: { maNhaTro } },
    },
    include: {
      hopDong: {
        include: {
          phong: { select: { maPhong: true, tenPhong: true, khuDay: true } },
          thanhVien: {
            where: { ngayRoi: null },
            orderBy: [{ laNguoiDungTen: 'desc' }, { maThanhVien: 'asc' }],
            select: { hoTen: true, laNguoiDungTen: true, maTaiKhoan: true },
          },
        },
      },
      chiTietPhieu: { select: { soTien: true } },
      thanhToan: { select: { trangThai: true, soTien: true } },
    },
  });

  const danhSach = invoices
    .map((inv) => {
      const amounts = computeInvoiceAmounts(inv, todayVN);
      if (amounts.soConThieu <= 0) {
        return null;
      }
      const nguoiDungTen =
        inv.hopDong.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null;
      const coTaiKhoanNhanNhacNo = inv.hopDong.thanhVien.some((tv) => tv.maTaiKhoan !== null);
      return {
        maPhieu: inv.maPhieu,
        maHopDong: inv.maHopDong,
        maPhong: inv.hopDong.maPhong,
        tenPhong: inv.hopDong.phong.tenPhong,
        khuDay: inv.hopDong.phong.khuDay,
        nguoiDungTen,
        coTaiKhoanNhanNhacNo,
        kyThang: inv.kyThang,
        loaiPhieu: inv.loaiPhieu,
        maThamChieu: amounts.maThamChieu,
        ngayPhatHanh: inv.ngayPhatHanh ? dateToIsoDateOnly(inv.ngayPhatHanh) : null,
        hanThanhToan: inv.hanThanhToan ? dateToIsoDateOnly(inv.hanThanhToan) : null,
        tongTien: amounts.tongTien,
        soDaTra: amounts.soDaTra,
        soConThieu: amounts.soConThieu,
        daQuaHan: amounts.daQuaHan,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => {
      if (a.daQuaHan !== b.daQuaHan) {
        return Number(b.daQuaHan) - Number(a.daQuaHan);
      }
      const dueA = a.hanThanhToan ?? '9999-12-31';
      const dueB = b.hanThanhToan ?? '9999-12-31';
      if (dueA !== dueB) {
        return dueA.localeCompare(dueB);
      }
      return b.maPhieu - a.maPhieu;
    });

  let tongCongNo = 0;
  let soPhieuQuaHan = 0;
  let tongQuaHan = 0;
  for (const item of danhSach) {
    tongCongNo += item.soConThieu;
    if (item.daQuaHan) {
      soPhieuQuaHan += 1;
      tongQuaHan += item.soConThieu;
    }
  }

  const phieuIds = danhSach.map((item) => item.maPhieu);
  const reminderRows =
    phieuIds.length > 0
      ? await prisma.thongBao.groupBy({
          by: ['maDoiTuong'],
          where: {
            loaiThongBao: LoaiThongBao.NHAC_NO,
            maDoiTuong: { in: phieuIds },
          },
          _max: { thoiDiemGui: true },
        })
      : [];
  const reminderMap = new Map<number, string>();
  for (const row of reminderRows) {
    if (row.maDoiTuong !== null && row._max.thoiDiemGui) {
      reminderMap.set(row.maDoiTuong, row._max.thoiDiemGui.toISOString());
    }
  }

  return {
    tongCongNo,
    soPhieuConNo: danhSach.length,
    soPhieuQuaHan,
    tongQuaHan,
    danhSach: danhSach.map((item) => ({
      ...item,
      lanNhacNoGanNhat: reminderMap.get(item.maPhieu) ?? null,
    })),
  };
}

export async function sendDebtReminder(maPhieu: number, landlordId: number) {
  const phieu = await prisma.phieuBaoPhi.findUnique({
    where: { maPhieu },
    include: {
      hopDong: {
        include: {
          phong: {
            include: { nhaTro: { select: { maNhaTro: true, maTaiKhoan: true, tenNhaTro: true } } },
          },
          thanhVien: {
            where: { ngayRoi: null },
            select: { maTaiKhoan: true },
          },
        },
      },
      chiTietPhieu: { select: { soTien: true } },
      thanhToan: { select: { trangThai: true, soTien: true } },
    },
  });

  if (!phieu || phieu.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    throw new AppError(404, 'KHONG_TIM_THAY_PHIEU', 'Không tìm thấy phiếu báo phí.');
  }
  if (phieu.hopDong.phong.nhaTro.maTaiKhoan !== landlordId) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền gửi nhắc thanh toán cho phiếu này.');
  }
  if (phieu.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
    throw new AppError(
      409,
      'PHIEU_KHONG_CAN_NHAC_NO',
      'Chỉ được nhắc thanh toán cho phiếu đang ở trạng thái Đã phát hành.',
    );
  }

  const amounts = computeInvoiceAmounts(phieu);
  if (amounts.soConThieu <= 0) {
    throw new AppError(409, 'PHIEU_DA_THANH_TOAN_DU', 'Phiếu báo phí đã được thanh toán đủ.');
  }

  const recipientIds = phieu.hopDong.thanhVien
    .filter((tv) => tv.maTaiKhoan !== null)
    .map((tv) => tv.maTaiKhoan as number);

  if (recipientIds.length === 0) {
    throw new AppError(
      400,
      'KHONG_CO_TAI_KHOAN_KHACH_THUE',
      'Phòng này chưa có thành viên nào có tài khoản trên ứng dụng để nhận thông báo nhắc thanh toán.',
    );
  }

  const dueLabel = phieu.hanThanhToan
    ? formatDateVi(dateToIsoDateOnly(phieu.hanThanhToan))
    : '';

  const phongUpper = formatTenPhongDisplay(phieu.hopDong.phong.tenPhong, true);
  const phongLower = formatTenPhongDisplay(phieu.hopDong.phong.tenPhong, false);
  const kyVi = formatKyThangVi(phieu.kyThang);
  const sent = await prisma.$transaction(async (tx) => {
    const maThongBao = await createNotificationInTx(tx, {
      maNhaTro: phieu.hopDong.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.NHAC_NO,
      tieuDe: `Nhắc thanh toán ${phongLower} (${kyVi})`,
      noiDung: `${phongUpper} tại ${phieu.hopDong.phong.nhaTro.tenNhaTro} còn thiếu ${formatVndPlain(amounts.soConThieu)} cho phiếu ${kyVi} (${amounts.maThamChieu})${dueLabel ? `, hạn ${dueLabel}` : ''}.${amounts.daQuaHan ? ' Phiếu đã quá hạn thanh toán.' : ''}`,
      maDoiTuong: maPhieu,
      recipientAccountIds: recipientIds,
    });
    const row = maThongBao
      ? await tx.thongBao.findUnique({
          where: { maThongBao },
          select: { thoiDiemGui: true },
        })
      : null;
    return {
      maThongBao,
      thoiDiemGui: (row?.thoiDiemGui ?? new Date()).toISOString(),
    };
  });

  return {
    ok: true,
    maThongBao: sent.maThongBao,
    soNguoiNhan: new Set(recipientIds).size,
    thoiDiemGui: sent.thoiDiemGui,
  };
}

export async function sendDebtReminderBatch(
  maNhaTro: number,
  landlordId: number,
  maPhieuList?: number[],
) {
  const congNo = await listCongNoByNhaTro(maNhaTro, landlordId);
  const filterSet = maPhieuList && maPhieuList.length > 0 ? new Set(maPhieuList) : null;
  const targets = congNo.danhSach.filter(
    (item) => item.coTaiKhoanNhanNhacNo && (!filterSet || filterSet.has(item.maPhieu)),
  );

  if (targets.length === 0) {
    throw new AppError(
      400,
      'KHONG_CO_PHIEU_NHAC_NO',
      'Không có phiếu còn nợ nào có tài khoản Khách thuê đủ điều kiện nhận lời nhắc.',
    );
  }

  const maPhieuDaNhac: number[] = [];
  let soNguoiNhan = 0;
  let thoiDiemGui: string | null = null;

  for (const item of targets) {
    try {
      const sent = await sendDebtReminder(item.maPhieu, landlordId);
      maPhieuDaNhac.push(item.maPhieu);
      soNguoiNhan += sent.soNguoiNhan;
      thoiDiemGui = sent.thoiDiemGui;
    } catch (err) {
      if (
        err instanceof AppError &&
        (err.code === 'PHIEU_DA_THANH_TOAN_DU' ||
          err.code === 'PHIEU_KHONG_CAN_NHAC_NO' ||
          err.code === 'KHONG_CO_TAI_KHOAN_KHACH_THUE')
      ) {
        continue;
      }
      throw err;
    }
  }

  return {
    ok: true as const,
    soPhieuDaNhac: maPhieuDaNhac.length,
    soNguoiNhan,
    maPhieuDaNhac,
    thoiDiemGui: thoiDiemGui ?? new Date().toISOString(),
  };
}
