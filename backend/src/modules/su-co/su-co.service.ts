import {
  BenChiuChiPhi,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain, toVnd } from '../../lib/money.js';
import { prisma, type DbClient } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type {
  CreateSuCoInput,
  ListSuCoQuery,
  UpdateSuCoInput,
} from './su-co.validation.js';

const suCoInclude = {
  phong: {
    select: {
      maPhong: true,
      tenPhong: true,
      khuDay: true,
      maNhaTro: true,
      nhaTro: {
        select: {
          maNhaTro: true,
          tenNhaTro: true,
          maTaiKhoan: true,
        },
      },
    },
  },
  hopDong: {
    select: {
      maHopDong: true,
      trangThai: true,
      thanhVien: {
        where: { ngayRoi: null },
        select: { maTaiKhoan: true },
      },
    },
  },
  nguoiBao: {
    select: {
      maTaiKhoan: true,
      hoTen: true,
    },
  },
  hinhAnh: {
    orderBy: { maHinhAnh: 'asc' as const },
    select: {
      maHinhAnh: true,
      duongDan: true,
    },
  },
  chiTietPhieu: {
    select: {
      maPhieu: true,
      phieuBaoPhi: {
        select: {
          trangThai: true,
        },
      },
    },
  },
} satisfies Prisma.SuCoInclude;

type SuCoWithRelations = Prisma.SuCoGetPayload<{ include: typeof suCoInclude }>;

export interface SuCoDto {
  maSuCo: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  maNhaTro: number;
  tenNhaTro: string;
  maHopDong: number | null;
  hopDongTrangThai: TrangThaiHopDong | null;
  maTaiKhoan: number;
  nguoiBaoHoTen: string;
  moTa: string;
  trangThai: TrangThaiSuCo;
  nguyenNhan: string | null;
  ketQua: string | null;
  chiPhi: number | null;
  benChiuChiPhi: BenChiuChiPhi | null;
  ngayHoanTat: string | null;
  ngayTao: string;
  ngayCapNhat: string;
  hinhAnh: Array<{ maHinhAnh: number; duongDan: string }>;
  daTinhVaoPhieu: boolean;
  maPhieuLienQuan: number | null;
  coTheHuy: boolean;
  coTheCapNhat: boolean;
  laNguoiTao: boolean;
}

function serializeSuCo(row: SuCoWithRelations, callerId: number): SuCoDto {
  const isLandlord = row.phong.nhaTro.maTaiKhoan === callerId;
  const laNguoiTao = row.maTaiKhoan === callerId;
  const linkedInvoiceStatus = row.chiTietPhieu?.phieuBaoPhi.trangThai as
    | TrangThaiPhieuBaoPhi
    | undefined;
  const canSeeLinkedInvoice =
    row.chiTietPhieu !== null &&
    (isLandlord ||
      (linkedInvoiceStatus !== TrangThaiPhieuBaoPhi.NHAP &&
        linkedInvoiceStatus !== TrangThaiPhieuBaoPhi.DA_BO));
  return {
    maSuCo: row.maSuCo,
    maPhong: row.maPhong,
    tenPhong: row.phong.tenPhong,
    khuDay: row.phong.khuDay,
    maNhaTro: row.phong.maNhaTro,
    tenNhaTro: row.phong.nhaTro.tenNhaTro,
    maHopDong: row.maHopDong,
    hopDongTrangThai: (row.hopDong?.trangThai as TrangThaiHopDong | undefined) ?? null,
    maTaiKhoan: row.maTaiKhoan,
    nguoiBaoHoTen: row.nguoiBao.hoTen,
    moTa: row.moTa,
    trangThai: row.trangThai as TrangThaiSuCo,
    nguyenNhan: row.nguyenNhan,
    ketQua: row.ketQua,
    chiPhi: row.chiPhi !== null ? toVnd(row.chiPhi) : null,
    benChiuChiPhi: (row.benChiuChiPhi as BenChiuChiPhi | null) ?? null,
    ngayHoanTat: row.ngayHoanTat ? row.ngayHoanTat.toISOString() : null,
    ngayTao: row.ngayTao.toISOString(),
    ngayCapNhat: row.ngayCapNhat.toISOString(),
    hinhAnh: row.hinhAnh,
    daTinhVaoPhieu: canSeeLinkedInvoice,
    maPhieuLienQuan: canSeeLinkedInvoice ? row.chiTietPhieu!.maPhieu : null,
    coTheHuy: laNguoiTao && row.trangThai === TrangThaiSuCo.MOI,
    coTheCapNhat: isLandlord && row.trangThai !== TrangThaiSuCo.DA_HUY,
    laNguoiTao,
  };
}

function dedupeImages(paths: string[] | undefined): string[] {
  if (!paths || paths.length === 0) return [];
  return Array.from(new Set(paths));
}

function activeTenantRecipientIds(
  hopDong: { thanhVien: Array<{ maTaiKhoan: number | null }> } | null,
  excludeAccountId?: number,
): number[] {
  if (!hopDong) return [];
  return hopDong.thanhVien
    .map((tv) => tv.maTaiKhoan)
    .filter((id): id is number => id !== null && id !== excludeAccountId);
}

export async function listSuCoByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  query: ListSuCoQuery,
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const rows = await prisma.suCo.findMany({
    where: {
      phong: { maNhaTro },
      ...(query.trangThai ? { trangThai: query.trangThai } : {}),
      ...(query.maPhong ? { maPhong: query.maPhong } : {}),
      ...(query.benChiuChiPhi ? { benChiuChiPhi: query.benChiuChiPhi } : {}),
    },
    include: suCoInclude,
    orderBy: [{ ngayTao: 'desc' }, { maSuCo: 'desc' }],
  });

  return {
    danhSach: rows.map((row) => serializeSuCo(row, maTaiKhoan)),
  };
}

export async function listSuCoKhachThue(
  maTaiKhoan: number,
  query: { trangThai?: TrangThaiSuCo },
) {
  const rows = await prisma.suCo.findMany({
    where: {
      hopDong: {
        thanhVien: {
          some: {
            maTaiKhoan,
            ngayRoi: null,
          },
        },
      },
      ...(query.trangThai ? { trangThai: query.trangThai } : {}),
    },
    include: suCoInclude,
    orderBy: [{ ngayTao: 'desc' }, { maSuCo: 'desc' }],
  });

  return {
    danhSach: rows.map((row) => serializeSuCo(row, maTaiKhoan)),
  };
}

export async function createSuCoAsLandlord(
  maNhaTro: number,
  maTaiKhoan: number,
  input: CreateSuCoInput,
): Promise<SuCoDto> {
  return prisma.$transaction(async (tx) => {
    const nhaTro = await assertNhaTroOwnership(maNhaTro, maTaiKhoan, tx);
    const phong = await tx.phong.findUnique({
      where: { maPhong: input.maPhong },
      select: { maPhong: true, maNhaTro: true, tenPhong: true },
    });
    if (!phong || phong.maNhaTro !== maNhaTro) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng trong nhà trọ này.');
    }

    const activeContract = await tx.hopDong.findFirst({
      where: {
        maPhong: phong.maPhong,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
      select: {
        maHopDong: true,
        thanhVien: {
          where: { ngayRoi: null },
          select: { maTaiKhoan: true },
        },
      },
    });

    const imagePaths = dedupeImages(input.hinhAnh);
    const created = await tx.suCo.create({
      data: {
        maPhong: phong.maPhong,
        maHopDong: activeContract?.maHopDong ?? null,
        maTaiKhoan,
        moTa: input.moTa,
        trangThai: TrangThaiSuCo.MOI,
        ...(imagePaths.length > 0
          ? {
              hinhAnh: {
                createMany: {
                  data: imagePaths.map((duongDan) => ({ duongDan })),
                },
              },
            }
          : {}),
      },
      include: suCoInclude,
    });

    const tenantRecipients = activeTenantRecipientIds(activeContract, maTaiKhoan);
    if (tenantRecipients.length > 0) {
      const phongLower = formatTenPhongDisplay(phong.tenPhong, false);
      await createNotificationInTx(tx, {
        maNhaTro: nhaTro.maNhaTro,
        loaiThongBao: LoaiThongBao.SU_CO,
        tieuDe: `Ghi nhận sự cố ${phongLower}`,
        noiDung: `Chủ trọ đã ghi nhận sự cố tại ${phongLower}: ${input.moTa.slice(0, 200)}`,
        maDoiTuong: created.maSuCo,
        recipientAccountIds: tenantRecipients,
      });
    }

    return serializeSuCo(created, maTaiKhoan);
  });
}

export async function createSuCoAsTenant(
  maTaiKhoan: number,
  input: CreateSuCoInput,
): Promise<SuCoDto> {
  return prisma.$transaction(async (tx) => {
    const activeContract = await tx.hopDong.findFirst({
      where: {
        maPhong: input.maPhong,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: {
          some: {
            maTaiKhoan,
            ngayRoi: null,
          },
        },
      },
      include: {
        phong: {
          select: {
            maPhong: true,
            tenPhong: true,
            maNhaTro: true,
            nhaTro: {
              select: {
                maNhaTro: true,
                tenNhaTro: true,
                maTaiKhoan: true,
              },
            },
          },
        },
      },
    });

    if (!activeContract) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Bạn không có hợp đồng đang hiệu lực tại phòng này để báo sự cố.',
      );
    }

    const reporter = await tx.taiKhoan.findUnique({
      where: { maTaiKhoan },
      select: { hoTen: true },
    });

    const imagePaths = dedupeImages(input.hinhAnh);
    const created = await tx.suCo.create({
      data: {
        maPhong: activeContract.maPhong,
        maHopDong: activeContract.maHopDong,
        maTaiKhoan,
        moTa: input.moTa,
        trangThai: TrangThaiSuCo.MOI,
        ...(imagePaths.length > 0
          ? {
              hinhAnh: {
                createMany: {
                  data: imagePaths.map((duongDan) => ({ duongDan })),
                },
              },
            }
          : {}),
      },
      include: suCoInclude,
    });

    if (activeContract.phong.nhaTro.maTaiKhoan !== maTaiKhoan) {
      const phongUpper = formatTenPhongDisplay(activeContract.phong.tenPhong, true);
      const phongLower = formatTenPhongDisplay(activeContract.phong.tenPhong, false);
      await createNotificationInTx(tx, {
        maNhaTro: activeContract.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.SU_CO,
        tieuDe: `Sự cố mới - ${phongUpper}`,
        noiDung: `${reporter?.hoTen ?? 'Khách thuê'} báo sự cố tại ${phongLower} (${activeContract.phong.nhaTro.tenNhaTro}): ${input.moTa.slice(0, 200)}`,
        maDoiTuong: created.maSuCo,
        recipientAccountIds: [activeContract.phong.nhaTro.maTaiKhoan],
      });
    }

    return serializeSuCo(created, maTaiKhoan);
  });
}

async function loadSuCoForAccess(db: DbClient, maSuCo: number, maTaiKhoan: number) {
  const row = await db.suCo.findUnique({
    where: { maSuCo },
    include: suCoInclude,
  });
  if (!row) {
    throw new AppError(404, 'KHONG_TIM_THAY_SU_CO', 'Không tìm thấy yêu cầu sự cố.');
  }

  const isLandlord = row.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveMember =
    row.hopDong?.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan) ?? false;

  if (!isLandlord && !isActiveMember) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập sự cố này.');
  }

  return { row, isLandlord };
}

export async function getSuCoDetail(maSuCo: number, maTaiKhoan: number): Promise<SuCoDto> {
  const { row } = await loadSuCoForAccess(prisma, maSuCo, maTaiKhoan);
  return serializeSuCo(row, maTaiKhoan);
}

export async function updateSuCoAsLandlord(
  maSuCo: number,
  maTaiKhoan: number,
  input: UpdateSuCoInput,
): Promise<SuCoDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ maSuCo: number; chuSoHuu: number }>>`
      SELECT sc.maSuCo, nt.maTaiKhoan AS chuSoHuu
      FROM SUCO sc
      INNER JOIN PHONG p ON p.maPhong = sc.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE sc.maSuCo = ${maSuCo}
      FOR UPDATE OF sc
    `;
    const first = locked[0];
    if (!first) {
      throw new AppError(404, 'KHONG_TIM_THAY_SU_CO', 'Không tìm thấy yêu cầu sự cố.');
    }
    if (first.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền xử lý sự cố này.');
    }

    const existing = await tx.suCo.findUnique({
      where: { maSuCo },
      include: suCoInclude,
    });
    if (!existing) {
      throw new AppError(404, 'KHONG_TIM_THAY_SU_CO', 'Không tìm thấy yêu cầu sự cố.');
    }

    if (existing.trangThai === TrangThaiSuCo.DA_HUY) {
      throw new AppError(
        409,
        'TRANG_THAI_KHONG_HOP_LE',
        'Sự cố đã bị hủy, không thể mở lại hoặc cập nhật.',
      );
    }

    const nextStatus = input.trangThai ?? (existing.trangThai as TrangThaiSuCo);
    if (nextStatus === TrangThaiSuCo.DA_HUY) {
      throw new AppError(
        409,
        'TRANG_THAI_KHONG_HOP_LE',
        'Chỉ người tạo yêu cầu mới được hủy khi sự cố đang ở trạng thái Mới.',
      );
    }
    if (existing.trangThai === TrangThaiSuCo.DANG_XU_LY && nextStatus === TrangThaiSuCo.MOI) {
      throw new AppError(
        409,
        'TRANG_THAI_KHONG_HOP_LE',
        'Không thể chuyển ngược sự cố từ Đang xử lý về Mới.',
      );
    }
    if (
      existing.trangThai === TrangThaiSuCo.HOAN_TAT &&
      nextStatus !== TrangThaiSuCo.HOAN_TAT
    ) {
      throw new AppError(
        409,
        'TRANG_THAI_KHONG_HOP_LE',
        'Sự cố đã hoàn tất, không thể chuyển về trạng thái trước đó.',
      );
    }

    const existingChiPhi = existing.chiPhi !== null ? toVnd(existing.chiPhi) : null;
    const existingBenChiu = (existing.benChiuChiPhi as BenChiuChiPhi | null) ?? null;

    let finalChiPhi: number | null;
    if (input.chiPhi === undefined) {
      finalChiPhi = existingChiPhi;
    } else if (input.chiPhi === null || input.chiPhi === 0) {
      finalChiPhi = null;
    } else {
      finalChiPhi = input.chiPhi;
    }

    let finalBenChiu: BenChiuChiPhi | null;
    if (input.benChiuChiPhi === undefined) {
      finalBenChiu = finalChiPhi === null && input.chiPhi !== undefined ? null : existingBenChiu;
    } else {
      finalBenChiu = input.benChiuChiPhi;
    }

    if (existing.chiTietPhieu !== null) {
      const costChanged = finalChiPhi !== existingChiPhi || finalBenChiu !== existingBenChiu;
      if (costChanged) {
        throw new AppError(
          409,
          'SU_CO_DA_TINH_VAO_PHIEU',
          'Sự cố đã được đưa vào phiếu báo phí, không thể thay đổi chi phí hoặc bên chịu chi phí.',
        );
      }
    }

    if (finalChiPhi !== null && finalChiPhi > 0 && finalBenChiu === null) {
      throw new AppError(
        400,
        'THIEU_BEN_CHIU_CHI_PHI',
        'Vui lòng chọn bên chịu chi phí khi có phát sinh chi phí sửa chữa.',
      );
    }
    if (finalBenChiu !== null && (finalChiPhi === null || finalChiPhi <= 0)) {
      throw new AppError(
        400,
        'THIEU_CHI_PHI',
        'Vui lòng nhập chi phí lớn hơn 0 đồng khi chọn bên chịu chi phí.',
      );
    }

    const completingNow =
      existing.trangThai !== TrangThaiSuCo.HOAN_TAT && nextStatus === TrangThaiSuCo.HOAN_TAT;

    const costOrPayerChanged =
      finalBenChiu !== existingBenChiu || finalChiPhi !== existingChiPhi;
    if (finalBenChiu === BenChiuChiPhi.KHACH_THUE && (costOrPayerChanged || completingNow)) {
      if (existing.maHopDong === null || !existing.hopDong) {
        throw new AppError(
          409,
          'KHONG_THE_GAN_KHACH_THUE',
          'Sự cố không gắn với hợp đồng hiệu lực, không thể chọn Khách thuê chịu chi phí.',
        );
      }
      if (existing.hopDong.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
        throw new AppError(
          409,
          'HOP_DONG_DA_THANH_LY',
          'Hợp đồng của sự cố đã thanh lý, không thể gán chi phí cho Khách thuê.',
        );
      }
      const existingThanhLy = await tx.phieuBaoPhi.findFirst({
        where: { maHopDong: existing.maHopDong, loaiPhieu: LoaiPhieu.THANH_LY },
        select: { maPhieu: true },
      });
      if (existingThanhLy) {
        throw new AppError(
          409,
          'DA_CO_PHIEU_THANH_LY',
          'Hợp đồng đang có phiếu thanh lý, không thể gán chi phí sự cố cho Khách thuê. Vui lòng thêm dòng điều chỉnh trực tiếp trên phiếu thanh lý hoặc xóa nháp thanh lý trước.',
        );
      }
    }

    const updated = await tx.suCo.update({
      where: { maSuCo },
      data: {
        trangThai: nextStatus,
        ...(input.nguyenNhan !== undefined ? { nguyenNhan: input.nguyenNhan } : {}),
        ...(input.ketQua !== undefined ? { ketQua: input.ketQua } : {}),
        chiPhi: finalChiPhi,
        benChiuChiPhi: finalBenChiu,
        ...(completingNow ? { ngayHoanTat: new Date() } : {}),
      },
      include: suCoInclude,
    });

    const statusChanged = nextStatus !== existing.trangThai;
    const customerCostUpdatedOnDone =
      !statusChanged &&
      nextStatus === TrangThaiSuCo.HOAN_TAT &&
      finalBenChiu === BenChiuChiPhi.KHACH_THUE &&
      finalChiPhi !== null &&
      (finalChiPhi !== existingChiPhi || finalBenChiu !== existingBenChiu);

    if (statusChanged || customerCostUpdatedOnDone) {
      const recipients = activeTenantRecipientIds(updated.hopDong, maTaiKhoan);
      if (recipients.length > 0) {
        const phongUpper = formatTenPhongDisplay(updated.phong.tenPhong, true);
        const phongLower = formatTenPhongDisplay(updated.phong.tenPhong, false);
        const isDone = nextStatus === TrangThaiSuCo.HOAN_TAT;
        const costNote =
          isDone && finalChiPhi !== null && finalBenChiu === BenChiuChiPhi.KHACH_THUE
            ? ` Chi phí khách chịu: ${formatVndPlain(finalChiPhi)} (sẽ tính vào phiếu kỳ tới).`
            : '';
        await createNotificationInTx(tx, {
          maNhaTro: updated.phong.maNhaTro,
          loaiThongBao: LoaiThongBao.SU_CO,
          tieuDe: customerCostUpdatedOnDone
            ? `Cập nhật chi phí sự cố - ${phongUpper}`
            : isDone
              ? `Sự cố đã hoàn tất - ${phongUpper}`
              : `Chủ trọ đã tiếp nhận sự cố - ${phongUpper}`,
          noiDung: customerCostUpdatedOnDone
            ? `Chi phí sự cố tại ${phongLower} đã được cập nhật.${costNote}`
            : isDone
              ? `Sự cố tại ${phongLower} đã hoàn tất.${updated.ketQua ? ` Kết quả: ${updated.ketQua}.` : ''}${costNote}`
              : `Chủ trọ đang xử lý yêu cầu sự cố tại ${phongLower}.`,
          maDoiTuong: updated.maSuCo,
          recipientAccountIds: recipients,
        });
      }
    }

    return serializeSuCo(updated, maTaiKhoan);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function cancelSuCoByCreator(
  maSuCo: number,
  maTaiKhoan: number,
): Promise<SuCoDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ maSuCo: number }>>`
      SELECT maSuCo FROM SUCO WHERE maSuCo = ${maSuCo} FOR UPDATE
    `;
    if (!locked[0]) {
      throw new AppError(404, 'KHONG_TIM_THAY_SU_CO', 'Không tìm thấy yêu cầu sự cố.');
    }

    const { row } = await loadSuCoForAccess(tx, maSuCo, maTaiKhoan);
    if (row.maTaiKhoan !== maTaiKhoan) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Chỉ người đã tạo yêu cầu sự cố mới có quyền hủy.',
      );
    }
    if (
      row.phong.nhaTro.maTaiKhoan !== maTaiKhoan &&
      row.hopDong?.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC
    ) {
      throw new AppError(
        409,
        'HOP_DONG_DA_THANH_LY',
        'Hợp đồng của sự cố đã thanh lý, không thể hủy sự cố cũ.',
      );
    }
    if (row.trangThai !== TrangThaiSuCo.MOI) {
      throw new AppError(
        409,
        'TRANG_THAI_KHONG_HOP_LE',
        'Chỉ có thể hủy sự cố khi đang ở trạng thái Mới.',
      );
    }

    const canceled = await tx.suCo.update({
      where: { maSuCo },
      data: {
        trangThai: TrangThaiSuCo.DA_HUY,
        chiPhi: null,
        benChiuChiPhi: null,
        ngayHoanTat: null,
      },
      include: suCoInclude,
    });

    const isLandlordCreator = canceled.phong.nhaTro.maTaiKhoan === maTaiKhoan;
    const recipients = isLandlordCreator
      ? activeTenantRecipientIds(canceled.hopDong, maTaiKhoan)
      : [canceled.phong.nhaTro.maTaiKhoan];

    if (recipients.length > 0) {
      const phongUpper = formatTenPhongDisplay(canceled.phong.tenPhong, true);
      const phongLower = formatTenPhongDisplay(canceled.phong.tenPhong, false);
      await createNotificationInTx(tx, {
        maNhaTro: canceled.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.SU_CO,
        tieuDe: `Đã hủy yêu cầu sự cố - ${phongUpper}`,
        noiDung: `${canceled.nguoiBao.hoTen} đã hủy yêu cầu sự cố tại ${phongLower}.`,
        maDoiTuong: canceled.maSuCo,
        recipientAccountIds: recipients,
      });
    }

    return serializeSuCo(canceled, maTaiKhoan);
  });
}
