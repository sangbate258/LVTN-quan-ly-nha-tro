import {
  LoaiDoiTuongNhatKy,
  LoaiThongBao,
  LoaiYeuCauThanhVien,
  TrangThaiDuyet,
  TrangThaiHopDong,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  dateToIsoDateOnly,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import {
  assertUniqueContractMembers,
  buildAuditSnapshot,
  fetchFullContractInTx,
  lockActiveContractForLandlord,
  resolveMemberAccountInTx,
  type KetQuaTaiKhoanKhachThue,
} from './hop-dong.service.js';
import type {
  ApproveYeuCauThanhVienInput,
  CreateYeuCauThanhVienInput,
  RejectYeuCauThanhVienInput,
} from './hop-dong.validation.js';

export interface YeuCauThanhVienDto {
  maYeuCau: number;
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  maNguoiGui: number | null;
  tenNguoiGui: string | null;
  loaiYeuCau: LoaiYeuCauThanhVien;
  maThanhVienMucTieu: number | null;
  tenThanhVienMucTieu: string | null;
  hoTen: string;
  soDienThoai: string | null;
  ngaySinh: string | null;
  soGiayTo: string | null;
  queQuan: string | null;
  trangThai: TrangThaiDuyet;
  lyDoTuChoi: string | null;
  thoiDiemTao: string;
  thoiDiemXuLy: string | null;
  coTheHuy: boolean;
}

const YEU_CAU_INCLUDE = {
  hopDong: {
    select: {
      maPhong: true,
      phong: { select: { tenPhong: true } },
    },
  },
  nguoiGui: { select: { hoTen: true } },
  thanhVienMucTieu: { select: { maTaiKhoan: true, hoTen: true } },
} satisfies Prisma.YeuCauThanhVienInclude;

type YeuCauWithRelations = Prisma.YeuCauThanhVienGetPayload<{
  include: typeof YEU_CAU_INCLUDE;
}>;

function serializeYeuCau(
  row: YeuCauWithRelations,
  viewerRole: 'CHU_TRO' | 'KHACH_THUE',
  viewerId: number,
): YeuCauThanhVienDto {
  const isLandlord = viewerRole === 'CHU_TRO';
  const isSubmitter = row.maNguoiGui !== null && row.maNguoiGui === viewerId;
  const isTargetSelf =
    row.thanhVienMucTieu?.maTaiKhoan !== null &&
    row.thanhVienMucTieu?.maTaiKhoan !== undefined &&
    row.thanhVienMucTieu.maTaiKhoan === viewerId;
  const canSeePrivate = isLandlord || isSubmitter || isTargetSelf;

  return {
    maYeuCau: row.maYeuCau,
    maHopDong: row.maHopDong,
    maPhong: row.hopDong.maPhong,
    tenPhong: row.hopDong.phong.tenPhong,
    maNguoiGui: row.maNguoiGui,
    tenNguoiGui: row.nguoiGui?.hoTen ?? null,
    loaiYeuCau: row.loaiYeuCau as LoaiYeuCauThanhVien,
    maThanhVienMucTieu: row.maThanhVienMucTieu,
    tenThanhVienMucTieu: row.thanhVienMucTieu?.hoTen ?? null,
    hoTen: row.hoTen,
    soDienThoai: canSeePrivate ? row.soDienThoai : null,
    ngaySinh: canSeePrivate && row.ngaySinh ? dateToIsoDateOnly(row.ngaySinh) : null,
    soGiayTo: canSeePrivate ? row.soGiayTo : null,
    queQuan: canSeePrivate ? row.queQuan : null,
    trangThai: row.trangThai as TrangThaiDuyet,
    lyDoTuChoi: row.lyDoTuChoi,
    thoiDiemTao: row.thoiDiemTao.toISOString(),
    thoiDiemXuLy: row.thoiDiemXuLy ? row.thoiDiemXuLy.toISOString() : null,
    coTheHuy: !isLandlord && isSubmitter && row.trangThai === TrangThaiDuyet.CHO_DUYET,
  };
}

function sortYeuCauRows(rows: YeuCauWithRelations[]): YeuCauWithRelations[] {
  return [...rows].sort((a, b) => {
    const rankA = a.trangThai === TrangThaiDuyet.CHO_DUYET ? 0 : 1;
    const rankB = b.trangThai === TrangThaiDuyet.CHO_DUYET ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
    const diff = b.thoiDiemTao.getTime() - a.thoiDiemTao.getTime();
    if (diff !== 0) return diff;
    return b.maYeuCau - a.maYeuCau;
  });
}

export async function listYeuCauThanhVienByHopDong(maHopDong: number, maTaiKhoan: number) {
  const contract = await prisma.hopDong.findUnique({
    where: { maHopDong },
    select: {
      maHopDong: true,
      phong: { select: { nhaTro: { select: { maTaiKhoan: true } } } },
      thanhVien: {
        where: { ngayRoi: null },
        select: { maTaiKhoan: true },
      },
    },
  });
  if (!contract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }

  const isLandlord = contract.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveTenant = contract.thanhVien.some((tv) => tv.maTaiKhoan === maTaiKhoan);
  if (!isLandlord && !isActiveTenant) {
    throw new AppError(
      403,
      'KHONG_CO_QUYEN',
      'Bạn không có quyền xem danh sách yêu cầu thành viên của hợp đồng này.',
    );
  }

  const rows = await prisma.yeuCauThanhVien.findMany({
    where: { maHopDong },
    include: YEU_CAU_INCLUDE,
  });

  const viewerRole = isLandlord ? 'CHU_TRO' : 'KHACH_THUE';
  return {
    danhSach: sortYeuCauRows(rows).map((r) => serializeYeuCau(r, viewerRole, maTaiKhoan)),
  };
}

export async function listYeuCauThanhVienByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  trangThai?: TrangThaiDuyet,
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const baseWhere: Prisma.YeuCauThanhVienWhereInput = {
    hopDong: { phong: { maNhaTro } },
  };
  const [rows, soChoDuyet] = await Promise.all([
    prisma.yeuCauThanhVien.findMany({
      where: {
        ...baseWhere,
        ...(trangThai ? { trangThai } : {}),
      },
      include: YEU_CAU_INCLUDE,
    }),
    prisma.yeuCauThanhVien.count({
      where: {
        ...baseWhere,
        trangThai: TrangThaiDuyet.CHO_DUYET,
      },
    }),
  ]);

  return {
    soChoDuyet,
    danhSach: sortYeuCauRows(rows).map((r) => serializeYeuCau(r, 'CHU_TRO', maTaiKhoan)),
  };
}

export async function createYeuCauThanhVien(
  maHopDong: number,
  maTaiKhoan: number,
  input: CreateYeuCauThanhVienInput,
  now = new Date(),
) {
  const todayVN = todayVietnamDateOnly(now);
  if (input.ngaySinh && input.ngaySinh > todayVN) {
    throw new AppError(400, 'NGAY_SINH_KHONG_HOP_LE', 'Ngày sinh thành viên không được ở tương lai.');
  }

  const preCheck = await prisma.hopDong.findUnique({
    where: { maHopDong },
    select: {
      maHopDong: true,
      thanhVien: {
        where: { maTaiKhoan, ngayRoi: null },
        select: { maTaiKhoan: true },
      },
    },
  });
  if (!preCheck) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (preCheck.thanhVien.length === 0) {
    throw new AppError(
      403,
      'KHONG_CO_QUYEN',
      'Bạn không có quyền gửi yêu cầu thành viên cho hợp đồng này.',
    );
  }

  return prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<
      Array<{ maHopDong: number; trangThai: string; maNhaTro: number; tenPhong: string; chuSoHuu: number }>
    >`
      SELECT hd.maHopDong, hd.trangThai, p.maNhaTro, p.tenPhong, nt.maTaiKhoan AS chuSoHuu
      FROM HOPDONG hd
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE hd.maHopDong = ${maHopDong}
      FOR UPDATE OF hd
    `;
    const locked = lockedRows[0];
    if (!locked) {
      throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
    }

    const [activeMembers, liquidationCount, pendingCount] = await Promise.all([
      tx.thanhVienHopDong.findMany({
        where: { maHopDong, ngayRoi: null },
        include: { taiKhoan: { select: { soDienThoai: true, hoTen: true } } },
      }),
      tx.phieuBaoPhi.count({
        where: { maHopDong, loaiPhieu: 'THANH_LY' },
      }),
      tx.yeuCauThanhVien.count({
        where: { maHopDong, trangThai: TrangThaiDuyet.CHO_DUYET },
      }),
    ]);

    const senderMember = activeMembers.find((tv) => tv.maTaiKhoan === maTaiKhoan);
    if (!senderMember) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN',
        'Bạn không có quyền gửi yêu cầu thành viên cho hợp đồng này.',
      );
    }
    if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
      throw new AppError(409, 'HOP_DONG_DA_THANH_LY', 'Hợp đồng đã thanh lý, không thể gửi yêu cầu.');
    }
    if (liquidationCount > 0) {
      throw new AppError(
        409,
        'DA_CO_PHIEU_THANH_LY',
        'Hợp đồng đã có phiếu thanh lý, không thể gửi yêu cầu thay đổi thành viên.',
      );
    }
    if (pendingCount >= 10) {
      throw new AppError(
        409,
        'QUA_NHIEU_YEU_CAU_CHO_DUYET',
        'Hợp đồng đang có tối đa 10 yêu cầu thành viên chờ duyệt. Vui lòng chờ Chủ trọ xử lý.',
      );
    }

    let targetMember: {
      maTaiKhoan: number | null;
      taiKhoan: { soDienThoai: string } | null;
    } | null = null;

    if (input.loaiYeuCau === LoaiYeuCauThanhVien.SUA) {
      const targetId = input.maThanhVienMucTieu!;
      const target = await tx.thanhVienHopDong.findFirst({
        where: { maThanhVien: targetId, maHopDong },
        include: { taiKhoan: { select: { soDienThoai: true } } },
      });
      if (!target) {
        throw new AppError(
          404,
          'KHONG_TIM_THAY_THANH_VIEN',
          'Không tìm thấy thành viên cần chỉnh sửa trong hợp đồng này.',
        );
      }
      targetMember = target;
      if (target.ngayRoi !== null) {
        throw new AppError(
          409,
          'THANH_VIEN_DA_ROI',
          `Thành viên "${target.hoTen}" đã rời hợp đồng, không thể đề xuất sửa.`,
        );
      }
      if (target.maTaiKhoan !== null && target.maTaiKhoan !== maTaiKhoan) {
        throw new AppError(
          403,
          'KHONG_CO_QUYEN',
          'Bạn chỉ có thể đề xuất chỉnh sửa thông tin của chính mình hoặc thành viên chưa có tài khoản.',
        );
      }

      const duplicatePending = await tx.yeuCauThanhVien.findFirst({
        where: {
          maHopDong,
          maThanhVienMucTieu: targetId,
          trangThai: TrangThaiDuyet.CHO_DUYET,
        },
        select: { maYeuCau: true },
      });
      if (duplicatePending) {
        throw new AppError(
          409,
          'DA_CO_YEU_CAU_CHO_DUYET',
          `Thành viên "${target.hoTen}" đã có một yêu cầu chỉnh sửa đang chờ duyệt.`,
        );
      }

      if (target.maTaiKhoan !== null) {
        const currentPhone = target.taiKhoan?.soDienThoai ?? null;
        if (input.soDienThoai !== undefined && input.soDienThoai !== currentPhone) {
          throw new AppError(
            400,
            'KHONG_THE_DOI_SDT_DA_LIEN_KET',
            `Thành viên "${target.hoTen}" đã liên kết tài khoản nên không thể thay đổi số điện thoại.`,
          );
        }
      }
      const otherActive = activeMembers.filter((tv) => tv.maThanhVien !== target.maThanhVien);
      const effectivePhone =
        target.maTaiKhoan !== null
          ? (target.taiKhoan?.soDienThoai ?? null)
          : (input.soDienThoai ?? null);
      assertUniqueContractMembers([
        ...otherActive.map((tv) => ({
          hoTen: tv.hoTen,
          soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
          soGiayTo: tv.soGiayTo,
        })),
        {
          hoTen: input.hoTen,
          soDienThoai: effectivePhone,
          soGiayTo: input.soGiayTo ?? target.soGiayTo,
        },
      ]);
    } else {
      assertUniqueContractMembers([
        ...activeMembers.map((tv) => ({
          hoTen: tv.hoTen,
          soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
          soGiayTo: tv.soGiayTo,
        })),
        {
          hoTen: input.hoTen,
          soDienThoai: input.soDienThoai ?? null,
          soGiayTo: input.soGiayTo ?? null,
        },
      ]);
      const pendingAdds = await tx.yeuCauThanhVien.findMany({
        where: {
          maHopDong,
          loaiYeuCau: LoaiYeuCauThanhVien.THEM,
          trangThai: TrangThaiDuyet.CHO_DUYET,
        },
        select: { hoTen: true, soDienThoai: true, soGiayTo: true },
      });
      if (pendingAdds.length > 0) {
        assertUniqueContractMembers([
          ...pendingAdds,
          {
            hoTen: input.hoTen,
            soDienThoai: input.soDienThoai ?? null,
            soGiayTo: input.soGiayTo ?? null,
          },
        ]);
      }
    }

    const savedPhone =
      targetMember && targetMember.maTaiKhoan !== null && input.soDienThoai === undefined
        ? (targetMember.taiKhoan?.soDienThoai ?? null)
        : (input.soDienThoai ?? null);

    const created = await tx.yeuCauThanhVien.create({
      data: {
        maHopDong,
        maNguoiGui: maTaiKhoan,
        loaiYeuCau: input.loaiYeuCau,
        maThanhVienMucTieu:
          input.loaiYeuCau === LoaiYeuCauThanhVien.SUA ? input.maThanhVienMucTieu! : null,
        hoTen: input.hoTen,
        soDienThoai: savedPhone,
        ngaySinh: input.ngaySinh ? isoDateOnlyToDate(input.ngaySinh) : null,
        soGiayTo: input.soGiayTo ?? null,
        queQuan: input.queQuan ?? null,
        trangThai: TrangThaiDuyet.CHO_DUYET,
      },
      include: YEU_CAU_INCLUDE,
    });

    const senderName = senderMember.taiKhoan?.hoTen ?? senderMember.hoTen;
    const phongLower = formatTenPhongDisplay(locked.tenPhong, false);
    const actionLabel =
      input.loaiYeuCau === LoaiYeuCauThanhVien.THEM
        ? `thêm thành viên "${input.hoTen}"`
        : `cập nhật thông tin thành viên "${input.hoTen}"`;

    await createNotificationInTx(tx, {
      maNhaTro: locked.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: `Yêu cầu thành viên ${phongLower}`,
      noiDung: `${senderName} gửi yêu cầu ${actionLabel} tại ${phongLower}, đang chờ bạn duyệt.`,
      maDoiTuong: maHopDong,
      recipientAccountIds: [locked.chuSoHuu],
    });

    return {
      yeuCau: serializeYeuCau(created, 'KHACH_THUE', maTaiKhoan),
    };
  });
}

export async function cancelYeuCauThanhVien(maYeuCau: number, maTaiKhoan: number) {
  return prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<
      Array<{ maYeuCau: number; maHopDong: number; maNguoiGui: number | null; trangThai: string }>
    >`
      SELECT maYeuCau, maHopDong, maNguoiGui, trangThai
      FROM YEUCAUTHANHVIEN
      WHERE maYeuCau = ${maYeuCau}
      FOR UPDATE
    `;
    const row = lockedRows[0];
    if (!row) {
      throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
    }
    if (row.maNguoiGui !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn chỉ có thể hủy yêu cầu do chính mình gửi.');
    }
    const activeMembership = await tx.thanhVienHopDong.findFirst({
      where: { maHopDong: row.maHopDong, maTaiKhoan, ngayRoi: null },
      select: { maThanhVien: true },
    });
    if (!activeMembership) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không còn là thành viên đang ở của hợp đồng này.');
    }
    if (row.trangThai !== TrangThaiDuyet.CHO_DUYET) {
      throw new AppError(
        409,
        'YEU_CAU_DA_XU_LY',
        'Yêu cầu này đã được Chủ trọ xử lý nên không thể hủy.',
      );
    }

    await tx.yeuCauThanhVien.delete({ where: { maYeuCau } });
    return { ok: true as const };
  });
}

export async function approveYeuCauThanhVien(
  maYeuCau: number,
  maTaiKhoan: number,
  input: ApproveYeuCauThanhVienInput,
) {
  const ref = await prisma.yeuCauThanhVien.findUnique({
    where: { maYeuCau },
    select: { maHopDong: true },
  });
  if (!ref) {
    throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
  }

  return prisma.$transaction(async (tx) => {
    const beforeContract = await lockActiveContractForLandlord(tx, ref.maHopDong, maTaiKhoan);

    await tx.$queryRaw`
      SELECT maYeuCau
      FROM YEUCAUTHANHVIEN
      WHERE maYeuCau = ${maYeuCau}
      FOR UPDATE
    `;

    const reqRow = await tx.yeuCauThanhVien.findUnique({
      where: { maYeuCau },
      include: YEU_CAU_INCLUDE,
    });
    if (!reqRow || reqRow.maHopDong !== ref.maHopDong) {
      throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
    }
    if (reqRow.trangThai !== TrangThaiDuyet.CHO_DUYET) {
      throw new AppError(
        409,
        'YEU_CAU_DA_XU_LY',
        'Yêu cầu thành viên này đã được xử lý trước đó.',
      );
    }

    const duLieuTruoc = buildAuditSnapshot(beforeContract);
    const activeMembers = beforeContract.thanhVien.filter((tv) => tv.ngayRoi === null);
    let ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue | null = null;
    let savedMemberId: number;

    if (reqRow.loaiYeuCau === LoaiYeuCauThanhVien.THEM) {
      if (
        activeMembers.length + 1 > beforeContract.phong.soNguoiToiDa &&
        !input.xacNhanVuotSoNguoi
      ) {
        throw new AppError(
          409,
          'VUOT_SO_NGUOI_TOI_DA',
          `Thêm thành viên "${reqRow.hoTen}" sẽ nâng số người đang ở lên ${activeMembers.length + 1}, vượt quá giới hạn ${beforeContract.phong.soNguoiToiDa} người của phòng. Bạn có muốn tiếp tục duyệt?`,
          {
            soThanhVien: activeMembers.length + 1,
            soNguoiToiDa: beforeContract.phong.soNguoiToiDa,
          },
        );
      }

      assertUniqueContractMembers([
        ...activeMembers.map((tv) => ({
          hoTen: tv.hoTen,
          soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
          soGiayTo: tv.soGiayTo,
        })),
        {
          hoTen: reqRow.hoTen,
          soDienThoai: reqRow.soDienThoai,
          soGiayTo: reqRow.soGiayTo,
        },
      ]);

      const resolved = await resolveMemberAccountInTx(tx, {
        hoTen: reqRow.hoTen,
        soDienThoai: reqRow.soDienThoai,
      });
      if (
        resolved.maTaiKhoan !== null &&
        activeMembers.some((tv) => tv.maTaiKhoan === resolved.maTaiKhoan)
      ) {
        throw new AppError(
          400,
          'TRUNG_SO_DIEN_THOAI_THANH_VIEN',
          'Số điện thoại này thuộc tài khoản đã có trong hợp đồng.',
        );
      }
      ketQuaTaiKhoan = resolved.ketQua;

      const createdMember = await tx.thanhVienHopDong.create({
        data: {
          maHopDong: beforeContract.maHopDong,
          maTaiKhoan: resolved.maTaiKhoan,
          hoTen: reqRow.hoTen,
          ngaySinh: reqRow.ngaySinh,
          soGiayTo: reqRow.soGiayTo,
          queQuan: reqRow.queQuan,
          laNguoiDungTen: false,
          ngayRoi: null,
        },
      });
      savedMemberId = createdMember.maThanhVien;
    } else {
      const target = beforeContract.thanhVien.find(
        (tv) => tv.maThanhVien === reqRow.maThanhVienMucTieu,
      );
      if (!target || target.ngayRoi !== null) {
        throw new AppError(
          409,
          'THANH_VIEN_DA_ROI',
          'Thành viên mục tiêu đã rời hợp đồng hoặc không còn tồn tại.',
        );
      }
      if (target.maTaiKhoan !== null && target.maTaiKhoan !== reqRow.maNguoiGui) {
        throw new AppError(
          409,
          'THANH_VIEN_DA_CO_TAI_KHOAN',
          `Thành viên "${target.hoTen}" đã có tài khoản riêng nên yêu cầu sửa trước đó không còn hiệu lực.`,
        );
      }

      const otherActive = activeMembers.filter((tv) => tv.maThanhVien !== target.maThanhVien);
      let nextMaTaiKhoan = target.maTaiKhoan;
      if (target.maTaiKhoan !== null) {
        const currentPhone = target.taiKhoan?.soDienThoai ?? null;
        if (reqRow.soDienThoai !== null && reqRow.soDienThoai !== currentPhone) {
          throw new AppError(
            400,
            'KHONG_THE_DOI_SDT_DA_LIEN_KET',
            `Thành viên "${target.hoTen}" đã liên kết tài khoản nên không thể thay đổi số điện thoại.`,
          );
        }
      }

      const preserveMaskedOptional =
        target.maTaiKhoan === null || reqRow.maNguoiGui !== target.maTaiKhoan;
      const effectiveSoGiayTo = preserveMaskedOptional
        ? (reqRow.soGiayTo ?? target.soGiayTo)
        : reqRow.soGiayTo;
      const effectivePhone =
        target.maTaiKhoan !== null
          ? (target.taiKhoan?.soDienThoai ?? null)
          : reqRow.soDienThoai;

      assertUniqueContractMembers([
        ...otherActive.map((tv) => ({
          hoTen: tv.hoTen,
          soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
          soGiayTo: tv.soGiayTo,
        })),
        {
          hoTen: reqRow.hoTen,
          soDienThoai: effectivePhone,
          soGiayTo: effectiveSoGiayTo,
        },
      ]);

      if (target.maTaiKhoan === null && reqRow.soDienThoai) {
        const resolved = await resolveMemberAccountInTx(tx, {
          hoTen: reqRow.hoTen,
          soDienThoai: reqRow.soDienThoai,
        });
        if (
          resolved.maTaiKhoan !== null &&
          otherActive.some((tv) => tv.maTaiKhoan === resolved.maTaiKhoan)
        ) {
          throw new AppError(
            400,
            'TRUNG_SO_DIEN_THOAI_THANH_VIEN',
            'Số điện thoại này thuộc tài khoản đã có trong hợp đồng.',
          );
        }
        nextMaTaiKhoan = resolved.maTaiKhoan;
        ketQuaTaiKhoan = resolved.ketQua;
      }

      await tx.thanhVienHopDong.update({
        where: { maThanhVien: target.maThanhVien },
        data: {
          hoTen: reqRow.hoTen,
          ngaySinh: preserveMaskedOptional ? (reqRow.ngaySinh ?? target.ngaySinh) : reqRow.ngaySinh,
          soGiayTo: effectiveSoGiayTo,
          queQuan: preserveMaskedOptional ? (reqRow.queQuan ?? target.queQuan) : reqRow.queQuan,
          maTaiKhoan: nextMaTaiKhoan,
        },
      });
      savedMemberId = target.maThanhVien;
    }

    const updatedYeuCau = await tx.yeuCauThanhVien.update({
      where: { maYeuCau },
      data: {
        trangThai: TrangThaiDuyet.DA_DUYET,
        lyDoTuChoi: null,
        thoiDiemXuLy: new Date(),
      },
      include: YEU_CAU_INCLUDE,
    });

    const afterContract = await fetchFullContractInTx(tx, beforeContract.maHopDong);
    if (!afterContract) {
      throw new AppError(500, 'LOI_HE_THONG', 'Không thể đọc lại hợp đồng sau khi duyệt thành viên.');
    }

    const duLieuSau = buildAuditSnapshot(afterContract);
    await tx.nhatKyThayDoi.create({
      data: {
        maTaiKhoan,
        loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
        maDoiTuong: beforeContract.maHopDong,
        duLieuTruoc,
        duLieuSau,
        lyDo:
          reqRow.loaiYeuCau === LoaiYeuCauThanhVien.THEM
            ? 'Duyệt yêu cầu thêm thành viên từ khách thuê'
            : 'Duyệt yêu cầu cập nhật thành viên từ khách thuê',
      },
    });

    const activeAccountIds = afterContract.thanhVien
      .filter((tv) => tv.ngayRoi === null && tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    if (activeAccountIds.length > 0) {
      const phongLower = formatTenPhongDisplay(afterContract.phong.tenPhong, false);
      const verb =
        reqRow.loaiYeuCau === LoaiYeuCauThanhVien.THEM ? 'thêm thành viên' : 'cập nhật thông tin';
      await createNotificationInTx(tx, {
        maNhaTro: afterContract.phong.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `Đã duyệt yêu cầu thành viên ${phongLower}`,
        noiDung: `Chủ trọ đã duyệt yêu cầu ${verb} "${reqRow.hoTen}" tại ${phongLower}.`,
        maDoiTuong: beforeContract.maHopDong,
        recipientAccountIds: activeAccountIds,
      });
    }

    const savedMember = afterContract.thanhVien.find((tv) => tv.maThanhVien === savedMemberId)!;
    return {
      yeuCau: serializeYeuCau(updatedYeuCau, 'CHU_TRO', maTaiKhoan),
      thanhVien: {
        maThanhVien: savedMember.maThanhVien,
        maTaiKhoan: savedMember.maTaiKhoan,
        hoTen: savedMember.hoTen,
        soDienThoai: savedMember.taiKhoan?.soDienThoai ?? null,
        ngaySinh: savedMember.ngaySinh ? dateToIsoDateOnly(savedMember.ngaySinh) : null,
        soGiayTo: savedMember.soGiayTo,
        queQuan: savedMember.queQuan,
        laNguoiDungTen: savedMember.laNguoiDungTen,
        ngayRoi: savedMember.ngayRoi ? dateToIsoDateOnly(savedMember.ngayRoi) : null,
      },
      taiKhoanKhachThue: ketQuaTaiKhoan,
    };
  });
}

export async function rejectYeuCauThanhVien(
  maYeuCau: number,
  maTaiKhoan: number,
  input: RejectYeuCauThanhVienInput,
) {
  const ref = await prisma.yeuCauThanhVien.findUnique({
    where: { maYeuCau },
    select: { maHopDong: true },
  });
  if (!ref) {
    throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
  }

  return prisma.$transaction(async (tx) => {
    const lockedContracts = await tx.$queryRaw<
      Array<{ maHopDong: number; maNhaTro: number; tenPhong: string; chuSoHuu: number }>
    >`
      SELECT hd.maHopDong, p.maNhaTro, p.tenPhong, nt.maTaiKhoan AS chuSoHuu
      FROM HOPDONG hd
      INNER JOIN PHONG p ON p.maPhong = hd.maPhong
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE hd.maHopDong = ${ref.maHopDong}
      FOR UPDATE OF hd
    `;
    const locked = lockedContracts[0];
    if (!locked) {
      throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
    }
    if (locked.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền từ chối yêu cầu này.');
    }

    await tx.$queryRaw`
      SELECT maYeuCau
      FROM YEUCAUTHANHVIEN
      WHERE maYeuCau = ${maYeuCau}
      FOR UPDATE
    `;

    const reqRow = await tx.yeuCauThanhVien.findUnique({ where: { maYeuCau } });
    if (!reqRow || reqRow.maHopDong !== ref.maHopDong) {
      throw new AppError(404, 'KHONG_TIM_THAY_YEU_CAU', 'Không tìm thấy yêu cầu thành viên.');
    }
    if (reqRow.trangThai !== TrangThaiDuyet.CHO_DUYET) {
      throw new AppError(
        409,
        'YEU_CAU_DA_XU_LY',
        'Yêu cầu thành viên này đã được xử lý trước đó.',
      );
    }

    const updated = await tx.yeuCauThanhVien.update({
      where: { maYeuCau },
      data: {
        trangThai: TrangThaiDuyet.TU_CHOI,
        lyDoTuChoi: input.lyDoTuChoi,
        thoiDiemXuLy: new Date(),
      },
      include: YEU_CAU_INCLUDE,
    });

    const members = await tx.thanhVienHopDong.findMany({
      where: { maHopDong: ref.maHopDong, ngayRoi: null, maTaiKhoan: { not: null } },
      select: { maTaiKhoan: true },
    });
    const recipientIds = members.map((m) => m.maTaiKhoan as number);
    if (recipientIds.length > 0) {
      const phongLower = formatTenPhongDisplay(locked.tenPhong, false);
      await createNotificationInTx(tx, {
        maNhaTro: locked.maNhaTro,
        loaiThongBao: LoaiThongBao.HOP_DONG,
        tieuDe: `Từ chối yêu cầu thành viên ${phongLower}`,
        noiDung: `Chủ trọ đã từ chối yêu cầu "${reqRow.hoTen}" tại ${phongLower}. Lý do: ${input.lyDoTuChoi}.`,
        maDoiTuong: ref.maHopDong,
        recipientAccountIds: recipientIds,
      });
    }

    return {
      yeuCau: serializeYeuCau(updated, 'CHU_TRO', maTaiKhoan),
    };
  });
}
