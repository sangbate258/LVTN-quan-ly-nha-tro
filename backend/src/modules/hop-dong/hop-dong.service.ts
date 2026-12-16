import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiHinhAnhHopDong,
  LoaiKhoan,
  LoaiPhieu,
  LoaiThongBao,
  LoaiYeuCauThanhVien,
  TrangThaiDichVu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhong,
  TrangThaiPhieuBaoPhi,
  findDuplicateContractMember,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma, type DichVu } from '../../../generated/prisma/client.js';
import {
  addMonthsKyThang,
  dateToIsoDateOnly,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { toVnd } from '../../lib/money.js';
import { hashPassword } from '../../lib/password.js';
import { prisma, registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import {
  normalizeMeterImages,
  safeUnlinkUploadFiles,
  toDbMeterImages,
} from '../../lib/upload.js';
import {
  getContractMinMeterMonth,
  resolvePreviousAndNextReadingsInTx,
} from '../chi-so/chi-so.service.js';
import { assertNhaTroOwnership } from '../nha-tro/nha-tro.service.js';
import { inferLineLoaiDichVu } from '../phieu-bao-phi/phieu-bao-phi.calc.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import type {
  CreateHopDongInput,
  UpdateBanGiaoNhanInput,
  UpdateHopDongInput,
} from './hop-dong.validation.js';

export type KetQuaTaiKhoanKhachThue =
  | {
      hoTen: string;
      soDienThoai: string;
      trangThai: 'TAO_MOI';
      matKhauBanDau: string;
    }
  | {
      hoTen: string;
      soDienThoai: string;
      trangThai: 'DA_LIEN_KET';
      taiKhoanHoTen: string;
      daCoVaiTroChuTro: boolean;
    };

export interface HopDongSummaryDto {
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  tenNhaTro: string;
  tenChuTro: string;
  soDienThoaiChuTro: string;
  ngayBatDau: string;
  ngayKetThuc: string | null;
  ngayChamDut: string | null;
  ngayDuKienTra: string | null;
  giaThue: number;
  tienCoc: number;
  trangThai: TrangThaiHopDong;
  nguoiDungTen: string | null;
  soThanhVienDangO: number;
}

export async function resolveMemberAccountInTx(
  tx: DbClient,
  member: { hoTen: string; soDienThoai?: string | null },
): Promise<{ maTaiKhoan: number | null; ketQua: KetQuaTaiKhoanKhachThue | null }> {
  const phone = member.soDienThoai ?? null;
  if (!phone) {
    return { maTaiKhoan: null, ketQua: null };
  }

  const existing = await tx.taiKhoan.findUnique({
    where: { soDienThoai: phone },
    select: {
      maTaiKhoan: true,
      hoTen: true,
      laChuTro: true,
    },
  });

  if (existing) {
    return {
      maTaiKhoan: existing.maTaiKhoan,
      ketQua: {
        hoTen: member.hoTen,
        soDienThoai: phone,
        trangThai: 'DA_LIEN_KET',
        taiKhoanHoTen: existing.hoTen,
        daCoVaiTroChuTro: existing.laChuTro,
      },
    };
  }

  // Mật khẩu ban đầu cố định 123456 theo quyết định của chủ dự án (xem CAN_SUA_LUAN_VAN.md).
  const matKhauBanDau = '123456';
  const matKhauBam = await hashPassword(matKhauBanDau);
  try {
    const created = await tx.taiKhoan.create({
      data: {
        soDienThoai: phone,
        matKhau: matKhauBam,
        hoTen: member.hoTen,
        laChuTro: false,
        daXacMinhSoDienThoai: false,
      },
      select: { maTaiKhoan: true },
    });

    return {
      maTaiKhoan: created.maTaiKhoan,
      ketQua: {
        hoTen: member.hoTen,
        soDienThoai: phone,
        trangThai: 'TAO_MOI',
        matKhauBanDau,
      },
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const concurrentRows = await tx.$queryRaw<
        Array<{ maTaiKhoan: number; hoTen: string; laChuTro: boolean | number }>
      >`
        SELECT maTaiKhoan, hoTen, laChuTro
        FROM TAIKHOAN
        WHERE soDienThoai = ${phone}
        FOR SHARE
      `;
      const concurrent = concurrentRows[0];
      if (concurrent) {
        return {
          maTaiKhoan: concurrent.maTaiKhoan,
          ketQua: {
            hoTen: member.hoTen,
            soDienThoai: phone,
            trangThai: 'DA_LIEN_KET',
            taiKhoanHoTen: concurrent.hoTen,
            daCoVaiTroChuTro: Boolean(concurrent.laChuTro),
          },
        };
      }
    }
    throw error;
  }
}

interface ValidatedContractServices {
  rows: Array<{ maDichVu: number; soSuat: number; dichVu: DichVu }>;
  hasMeteredDien: boolean;
  hasMeteredNuoc: boolean;
}

async function validateContractServicesInTx(
  tx: DbClient,
  maNhaTro: number,
  items: Array<{ maDichVu: number; soSuat?: number }>,
  existingServiceIds: Set<number> = new Set(),
): Promise<ValidatedContractServices> {
  if (items.length === 0) {
    return { rows: [], hasMeteredDien: false, hasMeteredNuoc: false };
  }

  const ids = items.map((item) => item.maDichVu);
  const found = await tx.dichVu.findMany({
    where: { maDichVu: { in: ids } },
  });
  const byId = new Map(found.map((dv) => [dv.maDichVu, dv]));

  let dienCount = 0;
  let nuocCount = 0;
  let hasMeteredDien = false;
  let hasMeteredNuoc = false;
  const rows: ValidatedContractServices['rows'] = [];

  for (const item of items) {
    const dv = byId.get(item.maDichVu);
    if (!dv || dv.maNhaTro !== maNhaTro) {
      throw new AppError(
        400,
        'DICH_VU_KHONG_HOP_LE',
        'Có dịch vụ không tồn tại hoặc không thuộc nhà trọ của phòng này.',
      );
    }

    // Dịch vụ đã Ngừng không được chọn mới cho hợp đồng (2.3.1.14), nhưng vẫn giữ được nếu đang áp dụng sẵn trên hợp đồng.
    if (dv.trangThai !== TrangThaiDichVu.DANG_DUNG && !existingServiceIds.has(dv.maDichVu)) {
      throw new AppError(
        400,
        'DICH_VU_DA_NGUNG',
        `Dịch vụ "${dv.tenDichVu}" đã ngừng sử dụng, không thể thêm vào hợp đồng.`,
      );
    }

    if (dv.loaiDichVu === LoaiDichVu.DIEN) {
      dienCount += 1;
      if (dienCount > 1) {
        throw new AppError(
          400,
          'QUA_MOT_DICH_VU_DIEN',
          'Mỗi hợp đồng chỉ được áp dụng tối đa một dịch vụ điện.',
        );
      }
      if (dv.cachTinh === CachTinhDichVu.THEO_CHI_SO) {
        hasMeteredDien = true;
      }
    } else if (dv.loaiDichVu === LoaiDichVu.NUOC) {
      nuocCount += 1;
      // Quyết định chủ dự án 29/11/2026 (CAN_SUA_LUAN_VAN.md): mỗi hợp đồng tối đa 1 dịch vụ NUOC.
      if (nuocCount > 1) {
        throw new AppError(
          400,
          'QUA_MOT_DICH_VU_NUOC',
          'Mỗi hợp đồng chỉ được áp dụng tối đa một dịch vụ nước.',
        );
      }
      if (dv.cachTinh === CachTinhDichVu.THEO_CHI_SO) {
        hasMeteredNuoc = true;
      }
    }

    const soSuat = dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT ? (item.soSuat ?? 1) : 1;
    rows.push({ maDichVu: dv.maDichVu, soSuat, dichVu: dv });
  }

  return { rows, hasMeteredDien, hasMeteredNuoc };
}

export function assertUniqueContractMembers(
  members: Array<{
    hoTen: string;
    soDienThoai?: string | null;
    soGiayTo?: string | null;
  }>,
) {
  const dup = findDuplicateContractMember(members);
  if (dup) {
    throw new AppError(400, dup.code, dup.message);
  }
}

function assertValidBirthDates(
  dates: Array<string | null | undefined>,
  today: string,
) {
  for (const d of dates) {
    if (d && d > today) {
      throw new AppError(
        400,
        'NGAY_SINH_KHONG_HOP_LE',
        'Ngày sinh thành viên không được ở tương lai.',
      );
    }
  }
}

export async function fetchFullContractInTx(tx: DbClient, maHopDong: number) {
  return tx.hopDong.findUnique({
    where: { maHopDong },
    include: {
      phong: {
        include: {
          nhaTro: {
            select: {
              maNhaTro: true,
              maTaiKhoan: true,
              tenNhaTro: true,
              diaChi: true,
              chuTro: { select: { hoTen: true, soDienThoai: true } },
            },
          },
        },
      },
      dichVuHopDong: {
        include: { dichVu: true },
        orderBy: { maDichVu: 'asc' },
      },
      thanhVien: {
        include: {
          taiKhoan: {
            select: {
              maTaiKhoan: true,
              soDienThoai: true,
              hoTen: true,
            },
          },
        },
        orderBy: { maThanhVien: 'asc' },
      },
      hinhAnh: {
        orderBy: { maHinhAnh: 'asc' },
      },
      chiSoDienNuoc: {
        where: {
          loaiGhiNhan: {
            in: [LoaiGhiNhanChiSo.BAN_DAU, LoaiGhiNhanChiSo.TRA_PHONG],
          },
        },
        orderBy: { maChiSo: 'desc' },
      },
      phieuBaoPhi: {
        where: { loaiPhieu: LoaiPhieu.THANH_LY },
        select: {
          maPhieu: true,
          kyThang: true,
          trangThai: true,
          ngayPhatHanh: true,
        },
        orderBy: { maPhieu: 'desc' },
        take: 1,
      },
    },
  });
}

type FullContractRow = NonNullable<Awaited<ReturnType<typeof fetchFullContractInTx>>>;

export function buildAuditSnapshot(contract: FullContractRow) {
  const banDau =
    contract.chiSoDienNuoc.find((cs) => cs.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) ?? null;
  return {
    ngayKetThuc: contract.ngayKetThuc ? dateToIsoDateOnly(contract.ngayKetThuc) : null,
    giaThue: toVnd(contract.giaThue),
    dieuKhoanKhac: contract.dieuKhoanKhac,
    ghiChuBanGiaoNhan: contract.ghiChuBanGiaoNhan,
    dichVu: [...contract.dichVuHopDong]
      .sort((a, b) => a.maDichVu - b.maDichVu)
      .map((item) => ({
        maDichVu: item.maDichVu,
        tenDichVu: item.dichVu.tenDichVu,
        soSuat: item.soSuat,
      })),
    chiSoBanDau: banDau
      ? {
          chiSoDien: banDau.chiSoDien,
          chiSoNuoc: banDau.chiSoNuoc,
          hinhAnhDien: normalizeMeterImages(banDau.hinhAnhDien),
          hinhAnhNuoc: normalizeMeterImages(banDau.hinhAnhNuoc),
        }
      : null,
    thanhVien: [...contract.thanhVien]
      .sort((a, b) => a.maThanhVien - b.maThanhVien)
      .map((tv) => ({
        maThanhVien: tv.maThanhVien,
        hoTen: tv.hoTen,
        soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
        ngaySinh: tv.ngaySinh ? dateToIsoDateOnly(tv.ngaySinh) : null,
        soGiayTo: tv.soGiayTo,
        queQuan: tv.queQuan,
        laNguoiDungTen: tv.laNguoiDungTen,
        ngayRoi: tv.ngayRoi ? dateToIsoDateOnly(tv.ngayRoi) : null,
      })),
    hinhAnhChungTu: contract.hinhAnh
      .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.CHUNG_TU)
      .map((img) => img.duongDan),
    hinhAnhBanGiaoNhan: contract.hinhAnh
      .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_NHAN)
      .map((img) => img.duongDan),
  };
}

export async function getInitialMeterLockStatus(
  db: DbClient,
  maHopDong: number,
): Promise<{ dienLocked: boolean; nuocLocked: boolean }> {
  const lines = await db.chiTietPhieu.findMany({
    where: {
      loaiKhoan: LoaiKhoan.DICH_VU,
      chiSoCu: { not: null },
      phieuBaoPhi: {
        maHopDong,
        trangThai: {
          in: [
            TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
            TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
          ],
        },
      },
    },
    select: {
      noiDung: true,
      chiSoMoi: true,
      dichVu: { select: { loaiDichVu: true } },
      chiSoDienNuoc: { select: { chiSoDien: true, chiSoNuoc: true } },
    },
  });

  let dienLocked = false;
  let nuocLocked = false;
  for (const line of lines) {
    const loai = inferLineLoaiDichVu(line);
    if (loai === LoaiDichVu.DIEN) dienLocked = true;
    if (loai === LoaiDichVu.NUOC) nuocLocked = true;
  }
  return { dienLocked, nuocLocked };
}

export function serializeContractDetail(
  contract: FullContractRow,
  viewerId: number,
  vaiTroXem: 'CHU_TRO' | 'KHACH_THUE',
  auditLogs: Array<{
    maNhatKy: number;
    maTaiKhoan: number;
    loaiDoiTuong: string;
    duLieuTruoc: unknown;
    duLieuSau: unknown;
    lyDo: string | null;
    ngayTao: Date;
    taiKhoan: { hoTen: string };
  }>,
  initMeterLock: { dienLocked: boolean; nuocLocked: boolean } = {
    dienLocked: true,
    nuocLocked: true,
  },
) {
  const isLandlord = vaiTroXem === 'CHU_TRO';
  const visibleMembers = isLandlord
    ? contract.thanhVien
    : contract.thanhVien.filter((tv) => tv.ngayRoi === null);

  const sortedMembers = [...visibleMembers].sort((a, b) => {
    if ((a.ngayRoi === null) !== (b.ngayRoi === null)) {
      return a.ngayRoi === null ? -1 : 1;
    }
    if (a.laNguoiDungTen !== b.laNguoiDungTen) {
      return a.laNguoiDungTen ? -1 : 1;
    }
    return a.maThanhVien - b.maThanhVien;
  });

  const banDau =
    contract.chiSoDienNuoc.find((cs) => cs.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) ?? null;
  const traPhong =
    contract.chiSoDienNuoc.find((cs) => cs.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG) ?? null;
  const rawThanhLy = contract.phieuBaoPhi[0] ?? null;
  const hideDraftCheckoutFields =
    !isLandlord && rawThanhLy?.trangThai === TrangThaiPhieuBaoPhi.NHAP;
  const phieuThanhLy =
    rawThanhLy && (isLandlord || rawThanhLy.trangThai !== TrangThaiPhieuBaoPhi.NHAP)
      ? {
          maPhieu: rawThanhLy.maPhieu,
          kyThang: rawThanhLy.kyThang,
          trangThai: rawThanhLy.trangThai as TrangThaiPhieuBaoPhi,
          ngayPhatHanh: rawThanhLy.ngayPhatHanh
            ? dateToIsoDateOnly(rawThanhLy.ngayPhatHanh)
            : null,
        }
      : null;

  const canMutateActive =
    isLandlord &&
    contract.trangThai === TrangThaiHopDong.DANG_HIEU_LUC &&
    rawThanhLy === null;

  return {
    vaiTroXem,
    maHopDong: contract.maHopDong,
    maPhong: contract.maPhong,
    phong: {
      maPhong: contract.phong.maPhong,
      maNhaTro: contract.phong.maNhaTro,
      tenPhong: contract.phong.tenPhong,
      khuDay: contract.phong.khuDay,
      soNguoiToiDa: contract.phong.soNguoiToiDa,
      trangThai: contract.phong.trangThai as TrangThaiPhong,
      tenNhaTro: contract.phong.nhaTro.tenNhaTro,
      diaChiNhaTro: contract.phong.nhaTro.diaChi,
    },
    chuTro: {
      hoTen: contract.phong.nhaTro.chuTro.hoTen,
      soDienThoai: contract.phong.nhaTro.chuTro.soDienThoai,
    },
    ngayBatDau: dateToIsoDateOnly(contract.ngayBatDau),
    ngayKetThuc: contract.ngayKetThuc ? dateToIsoDateOnly(contract.ngayKetThuc) : null,
    giaThue: toVnd(contract.giaThue),
    tienCoc: toVnd(contract.tienCoc),
    ngayNhanCoc: contract.ngayNhanCoc ? dateToIsoDateOnly(contract.ngayNhanCoc) : null,
    dieuKhoanKhac: contract.dieuKhoanKhac,
    ghiChuBanGiaoNhan: contract.ghiChuBanGiaoNhan,
    ngayChamDut: contract.ngayChamDut ? dateToIsoDateOnly(contract.ngayChamDut) : null,
    ngayDuKienTra: contract.ngayDuKienTra ? dateToIsoDateOnly(contract.ngayDuKienTra) : null,
    ngayBanGiaoTra:
      !hideDraftCheckoutFields && contract.ngayBanGiaoTra
        ? dateToIsoDateOnly(contract.ngayBanGiaoTra)
        : null,
    ghiChuBanGiaoTra: hideDraftCheckoutFields ? null : contract.ghiChuBanGiaoTra,
    trangThai: contract.trangThai as TrangThaiHopDong,
    ngayTao: contract.ngayTao.toISOString(),
    ngayCapNhat: contract.ngayCapNhat.toISOString(),
    dichVu: contract.dichVuHopDong.map((item) => ({
      maDichVu: item.maDichVu,
      tenDichVu: item.dichVu.tenDichVu,
      loaiDichVu: item.dichVu.loaiDichVu as LoaiDichVu,
      cachTinh: item.dichVu.cachTinh as CachTinhDichVu,
      donViTinh: item.dichVu.donViTinh,
      donGia: toVnd(item.dichVu.donGia),
      trangThai: item.dichVu.trangThai as TrangThaiDichVu,
      soSuat: item.soSuat,
    })),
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
    chiSoTraPhong:
      !hideDraftCheckoutFields && traPhong
        ? {
            maChiSo: traPhong.maChiSo,
            ngayGhi: dateToIsoDateOnly(traPhong.ngayGhi),
            chiSoDien: traPhong.chiSoDien,
            chiSoNuoc: traPhong.chiSoNuoc,
            hinhAnhDien: normalizeMeterImages(traPhong.hinhAnhDien),
            hinhAnhNuoc: normalizeMeterImages(traPhong.hinhAnhNuoc),
          }
        : null,
    phieuThanhLy,
    coPhieuThanhLyNhap: rawThanhLy?.trangThai === TrangThaiPhieuBaoPhi.NHAP,
    coTheSuaChiSoDienBanDau: canMutateActive && !initMeterLock.dienLocked,
    coTheSuaChiSoNuocBanDau: canMutateActive && !initMeterLock.nuocLocked,
    thanhVien: sortedMembers.map((tv) => {
      const laBanThan = tv.maTaiKhoan !== null && tv.maTaiKhoan === viewerId;
      // Quy tắc 2.3.1.21 & 4.1.13: Khách thuê không xem ngày sinh, số giấy tờ, quê quán, SĐT của thành viên khác.
      const canSeePrivateFields = isLandlord || laBanThan;
      return {
        maThanhVien: tv.maThanhVien,
        maTaiKhoan: tv.maTaiKhoan,
        laBanThan,
        hoTen: tv.hoTen,
        soDienThoai: canSeePrivateFields ? (tv.taiKhoan?.soDienThoai ?? null) : null,
        ngaySinh: canSeePrivateFields && tv.ngaySinh ? dateToIsoDateOnly(tv.ngaySinh) : null,
        soGiayTo: canSeePrivateFields ? tv.soGiayTo : null,
        queQuan: canSeePrivateFields ? tv.queQuan : null,
        laNguoiDungTen: tv.laNguoiDungTen,
        ngayRoi: tv.ngayRoi ? dateToIsoDateOnly(tv.ngayRoi) : null,
      };
    }),
    hinhAnhChungTu: contract.hinhAnh
      .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.CHUNG_TU)
      .map((img) => ({ maHinhAnh: img.maHinhAnh, duongDan: img.duongDan })),
    hinhAnhBanGiaoNhan: contract.hinhAnh
      .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_NHAN)
      .map((img) => ({ maHinhAnh: img.maHinhAnh, duongDan: img.duongDan })),
    hinhAnhBanGiaoTra: hideDraftCheckoutFields
      ? []
      : contract.hinhAnh
          .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_TRA)
          .map((img) => ({ maHinhAnh: img.maHinhAnh, duongDan: img.duongDan })),
    nhatKyThayDoi: isLandlord
      ? auditLogs.map((log) => ({
          maNhatKy: log.maNhatKy,
          maTaiKhoan: log.maTaiKhoan,
          tenNguoiThucHien: log.taiKhoan.hoTen,
          loaiDoiTuong: log.loaiDoiTuong as LoaiDoiTuongNhatKy,
          lyDo: log.lyDo,
          duLieuTruoc: log.duLieuTruoc,
          duLieuSau: log.duLieuSau,
          ngayTao: log.ngayTao.toISOString(),
        }))
      : [],
  };
}

export async function fetchLandlordAuditLogs(tx: DbClient, maHopDong: number) {
  return tx.nhatKyThayDoi.findMany({
    where: {
      loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
      maDoiTuong: maHopDong,
    },
    include: {
      taiKhoan: { select: { hoTen: true } },
    },
    orderBy: [{ ngayTao: 'desc' }, { maNhatKy: 'desc' }],
  });
}

export async function createHopDong(
  maPhong: number,
  maTaiKhoan: number,
  input: CreateHopDongInput,
  now = new Date(),
) {
  const today = todayVietnamDateOnly(now);

  if (input.ngayBatDau > today) {
    throw new AppError(
      400,
      'NGAY_BAT_DAU_O_TUONG_LAI',
      'Ngày bắt đầu hợp đồng không được sau ngày hiện tại. Nếu khách hẹn nhận phòng vào ngày sau, vui lòng dùng chức năng "Đánh dấu giữ chỗ".',
    );
  }

  if (input.ngayKetThuc && input.ngayKetThuc <= input.ngayBatDau) {
    throw new AppError(
      400,
      'NGAY_KET_THUC_KHONG_HOP_LE',
      'Ngày kết thúc phải sau ngày bắt đầu hợp đồng.',
    );
  }

  if (input.tienCoc > 0 && input.ngayNhanCoc && input.ngayNhanCoc > today) {
    throw new AppError(
      400,
      'NGAY_NHAN_COC_KHONG_HOP_LE',
      'Ngày nhận cọc không được sau ngày hiện tại.',
    );
  }

  assertValidBirthDates(
    input.thanhVien.map((m) => m.ngaySinh),
    today,
  );
  assertUniqueContractMembers(input.thanhVien);

  const signerCount = input.thanhVien.filter((m) => m.laNguoiDungTen).length;
  if (signerCount !== 1) {
    throw new AppError(
      400,
      'NGUOI_DUNG_TEN_KHONG_HOP_LE',
      'Hợp đồng phải có đúng một thành viên là người đứng tên.',
    );
  }

  return prisma.$transaction(async (tx) => {
    // Khóa và đọc trạng thái hiện tại của PHONG ngay câu lệnh đầu tiên để chống race condition (REPEATABLE READ).
    const lockedRooms = await tx.$queryRaw<
      Array<{
        maPhong: number;
        maNhaTro: number;
        trangThai: string;
        soNguoiToiDa: number;
        chuSoHuu: number;
      }>
    >`SELECT p.maPhong, p.maNhaTro, p.trangThai, p.soNguoiToiDa, nt.maTaiKhoan AS chuSoHuu
      FROM PHONG p
      INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
      WHERE p.maPhong = ${maPhong}
      FOR UPDATE OF p`;

    const phong = lockedRooms[0];
    if (!phong) {
      throw new AppError(404, 'KHONG_TIM_THAY_PHONG', 'Không tìm thấy phòng.');
    }
    if (phong.chuSoHuu !== maTaiKhoan) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập phòng này.');
    }
    if (
      phong.trangThai !== TrangThaiPhong.TRONG &&
      phong.trangThai !== TrangThaiPhong.DA_GIU_CHO
    ) {
      throw new AppError(
        409,
        'TRANG_THAI_PHONG_KHONG_HOP_LE',
        'Chỉ có thể lập hợp đồng cho phòng đang ở trạng thái Trống hoặc Đã giữ chỗ.',
      );
    }

    const activeCount = await tx.hopDong.count({
      where: { maPhong, trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
    });
    if (activeCount > 0) {
      throw new AppError(
        409,
        'PHONG_DA_CO_HOP_DONG',
        'Phòng này đang có hợp đồng còn hiệu lực.',
      );
    }

    if (input.thanhVien.length > phong.soNguoiToiDa && !input.xacNhanVuotSoNguoi) {
      throw new AppError(
        409,
        'CANH_BAO_VUOT_SO_NGUOI',
        `Số thành viên (${input.thanhVien.length}) đang vượt quá số người ở tối đa của phòng (${phong.soNguoiToiDa} người). Bạn có chắc chắn muốn tiếp tục lưu hợp đồng?`,
        {
          soThanhVien: input.thanhVien.length,
          soNguoiToiDa: phong.soNguoiToiDa,
        },
      );
    }

    const { rows: serviceRows, hasMeteredDien, hasMeteredNuoc } =
      await validateContractServicesInTx(tx, phong.maNhaTro, input.dichVu);

    if (hasMeteredDien && input.chiSoBanDau?.chiSoDien == null) {
      throw new AppError(
        400,
        'THIEU_CHI_SO_BAN_DAU',
        'Vui lòng nhập chỉ số điện ban đầu vì hợp đồng có dịch vụ điện tính theo công tơ.',
      );
    }
    if (hasMeteredNuoc && input.chiSoBanDau?.chiSoNuoc == null) {
      throw new AppError(
        400,
        'THIEU_CHI_SO_BAN_DAU',
        'Vui lòng nhập chỉ số nước ban đầu vì hợp đồng có dịch vụ nước tính theo công tơ.',
      );
    }

    const createdHopDong = await tx.hopDong.create({
      data: {
        maPhong,
        ngayBatDau: isoDateOnlyToDate(input.ngayBatDau),
        ngayKetThuc: input.ngayKetThuc ? isoDateOnlyToDate(input.ngayKetThuc) : null,
        giaThue: input.giaThue,
        tienCoc: input.tienCoc,
        ngayNhanCoc:
          input.tienCoc > 0 && input.ngayNhanCoc
            ? isoDateOnlyToDate(input.ngayNhanCoc)
            : null,
        dieuKhoanKhac: input.dieuKhoanKhac ?? null,
        ghiChuBanGiaoNhan: input.ghiChuBanGiaoNhan ?? null,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
      select: { maHopDong: true },
    });

    if (serviceRows.length > 0) {
      await tx.dichVuHopDong.createMany({
        data: serviceRows.map((item) => ({
          maHopDong: createdHopDong.maHopDong,
          maDichVu: item.maDichVu,
          soSuat: item.soSuat,
        })),
      });
    }

    const imageRows = [
      ...input.hinhAnhChungTu.map((duongDan) => ({
        maHopDong: createdHopDong.maHopDong,
        loaiHinhAnh: LoaiHinhAnhHopDong.CHUNG_TU,
        duongDan,
      })),
      ...input.hinhAnhBanGiaoNhan.map((duongDan) => ({
        maHopDong: createdHopDong.maHopDong,
        loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_NHAN,
        duongDan,
      })),
    ];
    if (imageRows.length > 0) {
      await tx.hinhAnhHopDong.createMany({ data: imageRows });
    }

    const chiSoDien = input.chiSoBanDau?.chiSoDien ?? null;
    const chiSoNuoc = input.chiSoBanDau?.chiSoNuoc ?? null;
    const hinhAnhDien = input.chiSoBanDau?.hinhAnhDien ?? [];
    const hinhAnhNuoc = input.chiSoBanDau?.hinhAnhNuoc ?? [];

    if (
      hasMeteredDien ||
      hasMeteredNuoc ||
      chiSoDien !== null ||
      chiSoNuoc !== null ||
      hinhAnhDien.length > 0 ||
      hinhAnhNuoc.length > 0
    ) {
      // Hợp đồng bắt đầu ở tháng trước tháng nhập: ngày đọc chỉ số ban đầu là ngày nhập (2.3.1.15).
      const isPastMonth = input.ngayBatDau.slice(0, 7) < today.slice(0, 7);
      const ngayGhiBanDau = isoDateOnlyToDate(isPastMonth ? today : input.ngayBatDau);

      await tx.chiSoDienNuoc.create({
        data: {
          maPhong,
          maHopDong: createdHopDong.maHopDong,
          loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU,
          kyThang: null,
          ngayGhi: ngayGhiBanDau,
          chiSoDien,
          chiSoNuoc,
          hinhAnhDien: toDbMeterImages(hinhAnhDien),
          hinhAnhNuoc: toDbMeterImages(hinhAnhNuoc),
        },
      });
    }

    const ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue[] = [];
    for (const member of input.thanhVien) {
      const resolved = await resolveMemberAccountInTx(tx, member);
      if (resolved.ketQua) {
        ketQuaTaiKhoan.push(resolved.ketQua);
      }
      await tx.thanhVienHopDong.create({
        data: {
          maHopDong: createdHopDong.maHopDong,
          maTaiKhoan: resolved.maTaiKhoan,
          hoTen: member.hoTen,
          ngaySinh: member.ngaySinh ? isoDateOnlyToDate(member.ngaySinh) : null,
          soGiayTo: member.soGiayTo ?? null,
          queQuan: member.queQuan ?? null,
          laNguoiDungTen: member.laNguoiDungTen,
          ngayRoi: null,
        },
      });
    }

    await tx.phong.update({
      where: { maPhong },
      data: {
        trangThai: TrangThaiPhong.DANG_THUE,
        ghiChuGiuCho: null,
      },
    });

    const full = await fetchFullContractInTx(tx, createdHopDong.maHopDong);
    if (!full) {
      throw new AppError(500, 'LOI_HE_THONG', 'Không thể đọc lại hợp đồng vừa tạo.');
    }

    // Kịch bản 4.1.4 TC 1: Không gửi thông báo bàn giao riêng khi lập hợp đồng.
    return {
      hopDong: serializeContractDetail(full, maTaiKhoan, 'CHU_TRO', [], {
        dienLocked: false,
        nuocLocked: false,
      }),
      ketQuaTaiKhoan,
    };
  });
}

function serializeSummaryRow(row: {
  maHopDong: number;
  maPhong: number;
  ngayBatDau: Date;
  ngayKetThuc: Date | null;
  ngayChamDut: Date | null;
  ngayDuKienTra: Date | null;
  giaThue: Prisma.Decimal;
  tienCoc: Prisma.Decimal;
  trangThai: string;
  phong: {
    tenPhong: string;
    khuDay: string;
    nhaTro: {
      tenNhaTro: string;
      chuTro: { hoTen: string; soDienThoai: string };
    };
  };
  thanhVien: Array<{ hoTen: string; laNguoiDungTen: boolean }>;
}): HopDongSummaryDto {
  return {
    maHopDong: row.maHopDong,
    maPhong: row.maPhong,
    tenPhong: row.phong.tenPhong,
    khuDay: row.phong.khuDay,
    tenNhaTro: row.phong.nhaTro.tenNhaTro,
    tenChuTro: row.phong.nhaTro.chuTro.hoTen,
    soDienThoaiChuTro: row.phong.nhaTro.chuTro.soDienThoai,
    ngayBatDau: dateToIsoDateOnly(row.ngayBatDau),
    ngayKetThuc: row.ngayKetThuc ? dateToIsoDateOnly(row.ngayKetThuc) : null,
    ngayChamDut: row.ngayChamDut ? dateToIsoDateOnly(row.ngayChamDut) : null,
    ngayDuKienTra: row.ngayDuKienTra ? dateToIsoDateOnly(row.ngayDuKienTra) : null,
    giaThue: toVnd(row.giaThue),
    tienCoc: toVnd(row.tienCoc),
    trangThai: row.trangThai as TrangThaiHopDong,
    nguoiDungTen: row.thanhVien.find((tv) => tv.laNguoiDungTen)?.hoTen ?? null,
    soThanhVienDangO: row.thanhVien.length,
  };
}

export async function listHopDongByNhaTro(
  maNhaTro: number,
  maTaiKhoan: number,
  query: { trangThai?: TrangThaiHopDong; maPhong?: number },
) {
  await assertNhaTroOwnership(maNhaTro, maTaiKhoan);

  const rows = await prisma.hopDong.findMany({
    where: {
      phong: { maNhaTro },
      ...(query.trangThai ? { trangThai: query.trangThai } : {}),
      ...(query.maPhong ? { maPhong: query.maPhong } : {}),
    },
    include: {
      phong: {
        select: {
          tenPhong: true,
          khuDay: true,
          nhaTro: {
            select: {
              tenNhaTro: true,
              chuTro: { select: { hoTen: true, soDienThoai: true } },
            },
          },
        },
      },
      thanhVien: {
        where: { ngayRoi: null },
        select: { hoTen: true, laNguoiDungTen: true },
      },
    },
    orderBy: [{ maHopDong: 'desc' }],
  });

  return {
    danhSach: rows.map(serializeSummaryRow),
  };
}

export async function listHopDongKhachThue(maTaiKhoan: number) {
  const rows = await prisma.hopDong.findMany({
    where: {
      // Khách thuê chỉ xem hợp đồng mà mình là thành viên chưa rời (`ngayRoi IS NULL`).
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
          tenPhong: true,
          khuDay: true,
          nhaTro: {
            select: {
              tenNhaTro: true,
              chuTro: { select: { hoTen: true, soDienThoai: true } },
            },
          },
        },
      },
      thanhVien: {
        where: { ngayRoi: null },
        select: { hoTen: true, laNguoiDungTen: true },
      },
    },
    orderBy: [{ trangThai: 'asc' }, { maHopDong: 'desc' }],
  });

  return {
    danhSach: rows.map(serializeSummaryRow),
  };
}

export async function getHopDongDetail(maHopDong: number, maTaiKhoan: number) {
  const contract = await fetchFullContractInTx(prisma, maHopDong);
  if (!contract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }

  const isLandlord = contract.phong.nhaTro.maTaiKhoan === maTaiKhoan;
  const isActiveTenant = contract.thanhVien.some(
    (tv) => tv.maTaiKhoan === maTaiKhoan && tv.ngayRoi === null,
  );

  if (!isLandlord && !isActiveTenant) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập hợp đồng này.');
  }

  const vaiTroXem = isLandlord ? 'CHU_TRO' : 'KHACH_THUE';
  const [auditLogs, initMeterLock] = isLandlord
    ? await Promise.all([
        fetchLandlordAuditLogs(prisma, maHopDong),
        getInitialMeterLockStatus(prisma, maHopDong),
      ])
    : [[], { dienLocked: true, nuocLocked: true }];

  return serializeContractDetail(contract, maTaiKhoan, vaiTroXem, auditLogs, initMeterLock);
}

export async function lockActiveContractForLandlord(
  tx: DbClient,
  maHopDong: number,
  maTaiKhoan: number,
): Promise<FullContractRow> {
  // Khóa PHONG trước HOPDONG theo thứ tự toàn cục (tránh deadlock khi updateHopDong ghi CHISODIENNUOC)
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

  const lockedRows = await tx.$queryRaw<
    Array<{ maHopDong: number; trangThai: string; chuSoHuu: number }>
  >`SELECT hd.maHopDong, hd.trangThai, nt.maTaiKhoan AS chuSoHuu
    FROM HOPDONG hd
    INNER JOIN PHONG p ON p.maPhong = hd.maPhong
    INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
    WHERE hd.maHopDong = ${maHopDong}
    FOR UPDATE OF hd`;

  const locked = lockedRows[0];
  if (!locked) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (locked.chuSoHuu !== maTaiKhoan) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền chỉnh sửa hợp đồng này.');
  }
  if (locked.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    throw new AppError(
      409,
      'HOP_DONG_DA_THANH_LY',
      'Hợp đồng đã thanh lý nên không thể chỉnh sửa.',
    );
  }
  const contract = await fetchFullContractInTx(tx, maHopDong);
  if (!contract) {
    throw new AppError(404, 'KHONG_TIM_THAY_HOP_DONG', 'Không tìm thấy hợp đồng.');
  }
  if (contract.phieuBaoPhi.length > 0) {
    throw new AppError(
      409,
      'DA_CO_PHIEU_THANH_LY',
      'Hợp đồng đã có phiếu thanh lý nên không thể chỉnh sửa. Nếu phiếu thanh lý còn ở trạng thái Nháp, hãy xóa phiếu nháp trước.',
    );
  }
  return contract;
}

async function syncContractInitialMetersInTx(
  tx: DbClient,
  beforeContract: FullContractRow,
  input: UpdateHopDongInput,
  hasMeteredDien: boolean,
  hasMeteredNuoc: boolean,
  today: string,
): Promise<void> {
  const existingBanDau =
    beforeContract.chiSoDienNuoc.find((cs) => cs.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) ?? null;
  const requestedDien = input.chiSoBanDau?.chiSoDien;
  const requestedNuoc = input.chiSoBanDau?.chiSoNuoc;
  const nextDien = requestedDien !== undefined ? requestedDien : (existingBanDau?.chiSoDien ?? null);
  const nextNuoc = requestedNuoc !== undefined ? requestedNuoc : (existingBanDau?.chiSoNuoc ?? null);

  if (hasMeteredDien && nextDien === null) {
    throw new AppError(
      400,
      'THIEU_CHI_SO_BAN_DAU',
      'Vui lòng nhập chỉ số điện ban đầu khi áp dụng dịch vụ điện tính theo công tơ.',
    );
  }
  if (hasMeteredNuoc && nextNuoc === null) {
    throw new AppError(
      400,
      'THIEU_CHI_SO_BAN_DAU',
      'Vui lòng nhập chỉ số nước ban đầu khi áp dụng dịch vụ nước tính theo công tơ.',
    );
  }

  if (input.chiSoBanDau === undefined) return;

  const minContractMonth = getContractMinMeterMonth(beforeContract);
  const isDienModified =
    requestedDien !== undefined && requestedDien !== (existingBanDau?.chiSoDien ?? null);
  const isNuocModified =
    requestedNuoc !== undefined && requestedNuoc !== (existingBanDau?.chiSoNuoc ?? null);

  if (existingBanDau) {
    const isDienLockedEdit = existingBanDau.chiSoDien !== null && isDienModified;
    const isNuocLockedEdit = existingBanDau.chiSoNuoc !== null && isNuocModified;
    if (isDienLockedEdit || isNuocLockedEdit) {
      const lock = await getInitialMeterLockStatus(tx, beforeContract.maHopDong);
      if ((isDienLockedEdit && lock.dienLocked) || (isNuocLockedEdit && lock.nuocLocked)) {
        throw new AppError(
          409,
          'CHI_SO_DA_DUNG_TREN_PHIEU',
          'Chỉ số ban đầu đã được dùng trên phiếu báo phí đã phát hành nên không thể sửa.',
        );
      }
    }
  }

  if (isDienModified || isNuocModified) {
    const upperBound = await resolvePreviousAndNextReadingsInTx(
      tx,
      beforeContract.maPhong,
      addMonthsKyThang(minContractMonth, -1),
      {
        targetHopDongId: beforeContract.maHopDong,
        ...(existingBanDau ? { excludeMaChiSo: existingBanDau.maChiSo } : {}),
        minContractMonth,
      },
    );
    if (isDienModified && nextDien !== null && upperBound.chiSoDienSau !== null && nextDien > upperBound.chiSoDienSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số điện ban đầu (${nextDien}) không được lớn hơn chỉ số kỳ sau đã chốt (${upperBound.chiSoDienSau}).`,
      );
    }
    if (isNuocModified && nextNuoc !== null && upperBound.chiSoNuocSau !== null && nextNuoc > upperBound.chiSoNuocSau) {
      throw new AppError(
        400,
        'CHI_SO_LON_HON_KY_SAU',
        `Chỉ số nước ban đầu (${nextNuoc}) không được lớn hơn chỉ số kỳ sau đã chốt (${upperBound.chiSoNuocSau}).`,
      );
    }
  }

  if (existingBanDau) {
    const nextImgsDien =
      input.chiSoBanDau.hinhAnhDien !== undefined
        ? input.chiSoBanDau.hinhAnhDien
        : normalizeMeterImages(existingBanDau.hinhAnhDien);
    const nextImgsNuoc =
      input.chiSoBanDau.hinhAnhNuoc !== undefined
        ? input.chiSoBanDau.hinhAnhNuoc
        : normalizeMeterImages(existingBanDau.hinhAnhNuoc);
    const removedInitialImgs = [
      ...normalizeMeterImages(existingBanDau.hinhAnhDien),
      ...normalizeMeterImages(existingBanDau.hinhAnhNuoc),
    ].filter((p) => !nextImgsDien.includes(p) && !nextImgsNuoc.includes(p));

    await tx.chiSoDienNuoc.update({
      where: { maChiSo: existingBanDau.maChiSo },
      data: {
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        ...(input.chiSoBanDau.hinhAnhDien !== undefined
          ? { hinhAnhDien: toDbMeterImages(input.chiSoBanDau.hinhAnhDien) }
          : {}),
        ...(input.chiSoBanDau.hinhAnhNuoc !== undefined
          ? { hinhAnhNuoc: toDbMeterImages(input.chiSoBanDau.hinhAnhNuoc) }
          : {}),
      },
    });
    if (removedInitialImgs.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(removedInitialImgs));
    }
  } else {
    await tx.chiSoDienNuoc.create({
      data: {
        maPhong: beforeContract.maPhong,
        maHopDong: beforeContract.maHopDong,
        loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU,
        kyThang: null,
        ngayGhi: isoDateOnlyToDate(today),
        chiSoDien: nextDien,
        chiSoNuoc: nextNuoc,
        hinhAnhDien: toDbMeterImages(input.chiSoBanDau.hinhAnhDien),
        hinhAnhNuoc: toDbMeterImages(input.chiSoBanDau.hinhAnhNuoc),
      },
    });
  }
}

async function syncContractMembersInTx(
  tx: DbClient,
  beforeContract: FullContractRow,
  input: UpdateHopDongInput,
  today: string,
): Promise<KetQuaTaiKhoanKhachThue[]> {
  const maHopDong = beforeContract.maHopDong;
  const memberById = new Map(beforeContract.thanhVien.map((tv) => [tv.maThanhVien, tv]));
  const leavingIds = new Set(input.thanhVienRoi ?? []);
  const updatesById = new Map((input.thanhVienCapNhat ?? []).map((u) => [u.maThanhVien, u]));

  const projectedActive = [
    ...beforeContract.thanhVien
      .filter((tv) => tv.ngayRoi === null && !leavingIds.has(tv.maThanhVien))
      .map((tv) => {
        const upd = updatesById.get(tv.maThanhVien);
        return {
          hoTen: upd?.hoTen ?? tv.hoTen,
          soDienThoai:
            upd?.soDienThoai !== undefined
              ? upd.soDienThoai
              : (tv.taiKhoan?.soDienThoai ?? null),
          soGiayTo: upd?.soGiayTo !== undefined ? upd.soGiayTo : tv.soGiayTo,
        };
      }),
    ...(input.thanhVienThem ?? []).map((m) => ({
      hoTen: m.hoTen,
      soDienThoai: m.soDienThoai ?? null,
      soGiayTo: m.soGiayTo ?? null,
    })),
  ];
  assertUniqueContractMembers(projectedActive);

  for (const id of leavingIds) {
    const existing = memberById.get(id);
    if (!existing) {
      throw new AppError(400, 'THANH_VIEN_KHONG_HOP_LE', 'Thành viên không thuộc hợp đồng này.');
    }
    if (existing.ngayRoi !== null) {
      throw new AppError(409, 'THANH_VIEN_DA_ROI', `Thành viên "${existing.hoTen}" đã rời hợp đồng trước đó.`);
    }
    await tx.thanhVienHopDong.update({
      where: { maThanhVien: id },
      data: {
        ngayRoi: isoDateOnlyToDate(today),
        laNguoiDungTen: false,
      },
    });
  }

  if (leavingIds.size > 0) {
    const leavingAccountIds = Array.from(
      new Set(
        Array.from(leavingIds)
          .map((id) => memberById.get(id)?.maTaiKhoan ?? null)
          .filter((id): id is number => id !== null),
      ),
    );
    await tx.yeuCauThanhVien.updateMany({
      where: {
        maHopDong,
        trangThai: TrangThaiDuyet.CHO_DUYET,
        OR: [
          { maThanhVienMucTieu: { in: Array.from(leavingIds) } },
          ...(leavingAccountIds.length > 0 ? [{ maNguoiGui: { in: leavingAccountIds } }] : []),
        ],
      },
      data: {
        trangThai: TrangThaiDuyet.TU_CHOI,
        lyDoTuChoi: 'Thành viên liên quan đã rời hợp đồng',
        thoiDiemXuLy: new Date(),
      },
    });
  }

  const ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue[] = [];

  const newlyLinkedMembers: Array<{ maThanhVien: number; maTaiKhoan: number }> = [];
  for (const upd of input.thanhVienCapNhat ?? []) {
    if (leavingIds.has(upd.maThanhVien)) {
      throw new AppError(
        400,
        'THANH_VIEN_VUA_SUA_VUA_ROI',
        'Không thể vừa cập nhật vừa đánh dấu rời cho cùng một thành viên.',
      );
    }
    const existing = memberById.get(upd.maThanhVien);
    if (!existing) {
      throw new AppError(400, 'THANH_VIEN_KHONG_HOP_LE', 'Thành viên không thuộc hợp đồng này.');
    }
    if (existing.ngayRoi !== null) {
      throw new AppError(
        409,
        'THANH_VIEN_DA_ROI',
        `Thành viên "${existing.hoTen}" đã rời hợp đồng, không thể chỉnh sửa.`,
      );
    }

    let nextMaTaiKhoan = existing.maTaiKhoan;
    const nextHoTen = upd.hoTen ?? existing.hoTen;

    if (upd.soDienThoai !== undefined) {
      if (existing.maTaiKhoan !== null) {
        const currentPhone = existing.taiKhoan?.soDienThoai ?? null;
        if (upd.soDienThoai !== currentPhone) {
          throw new AppError(
            400,
            'KHONG_THE_DOI_SDT_DA_LIEN_KET',
            `Không thể thay đổi hoặc gỡ số điện thoại của thành viên "${existing.hoTen}" đã liên kết tài khoản.`,
          );
        }
      } else if (upd.soDienThoai !== null) {
        const resolved = await resolveMemberAccountInTx(tx, {
          hoTen: nextHoTen,
          soDienThoai: upd.soDienThoai,
        });
        nextMaTaiKhoan = resolved.maTaiKhoan;
        if (resolved.maTaiKhoan !== null) {
          newlyLinkedMembers.push({
            maThanhVien: upd.maThanhVien,
            maTaiKhoan: resolved.maTaiKhoan,
          });
        }
        if (resolved.ketQua) {
          ketQuaTaiKhoan.push(resolved.ketQua);
        }
      }
    }

    await tx.thanhVienHopDong.update({
      where: { maThanhVien: upd.maThanhVien },
      data: {
        ...(upd.hoTen !== undefined ? { hoTen: upd.hoTen } : {}),
        ...(upd.ngaySinh !== undefined
          ? { ngaySinh: upd.ngaySinh ? isoDateOnlyToDate(upd.ngaySinh) : null }
          : {}),
        ...(upd.soGiayTo !== undefined ? { soGiayTo: upd.soGiayTo } : {}),
        ...(upd.queQuan !== undefined ? { queQuan: upd.queQuan } : {}),
        ...(upd.laNguoiDungTen !== undefined ? { laNguoiDungTen: upd.laNguoiDungTen } : {}),
        maTaiKhoan: nextMaTaiKhoan,
      },
    });
  }

  for (const linked of newlyLinkedMembers) {
    await tx.yeuCauThanhVien.updateMany({
      where: {
        maHopDong,
        maThanhVienMucTieu: linked.maThanhVien,
        loaiYeuCau: LoaiYeuCauThanhVien.SUA,
        trangThai: TrangThaiDuyet.CHO_DUYET,
        OR: [{ maNguoiGui: null }, { maNguoiGui: { not: linked.maTaiKhoan } }],
      },
      data: {
        trangThai: TrangThaiDuyet.TU_CHOI,
        lyDoTuChoi: 'Thành viên mục tiêu đã được liên kết tài khoản riêng',
        thoiDiemXuLy: new Date(),
      },
    });
  }

  for (const added of input.thanhVienThem ?? []) {
    const resolved = await resolveMemberAccountInTx(tx, added);
    if (resolved.ketQua) {
      ketQuaTaiKhoan.push(resolved.ketQua);
    }
    await tx.thanhVienHopDong.create({
      data: {
        maHopDong,
        maTaiKhoan: resolved.maTaiKhoan,
        hoTen: added.hoTen,
        ngaySinh: added.ngaySinh ? isoDateOnlyToDate(added.ngaySinh) : null,
        soGiayTo: added.soGiayTo ?? null,
        queQuan: added.queQuan ?? null,
        laNguoiDungTen: added.laNguoiDungTen,
        ngayRoi: null,
      },
    });
  }

  const activeMembersAfter = await tx.thanhVienHopDong.findMany({
    where: { maHopDong, ngayRoi: null },
    include: { taiKhoan: { select: { soDienThoai: true } } },
  });

  if (activeMembersAfter.length === 0) {
    throw new AppError(
      400,
      'KHONG_CON_THANH_VIEN',
      'Hợp đồng phải có ít nhất một thành viên đang ở.',
    );
  }

  assertUniqueContractMembers(
    activeMembersAfter.map((tv) => ({
      hoTen: tv.hoTen,
      soDienThoai: tv.taiKhoan?.soDienThoai ?? null,
      soGiayTo: tv.soGiayTo,
    })),
  );

  const seenAccountIds = new Set<number>();
  for (const tv of activeMembersAfter) {
    if (tv.maTaiKhoan !== null) {
      if (seenAccountIds.has(tv.maTaiKhoan)) {
        throw new AppError(
          400,
          'TRUNG_SO_DIEN_THOAI_THANH_VIEN',
          'Mỗi tài khoản chỉ được xuất hiện một lần trong danh sách thành viên đang ở.',
        );
      }
      seenAccountIds.add(tv.maTaiKhoan);
    }
  }

  const signerCount = activeMembersAfter.filter((tv) => tv.laNguoiDungTen).length;
  if (signerCount !== 1) {
    throw new AppError(
      400,
      'NGUOI_DUNG_TEN_KHONG_HOP_LE',
      'Hợp đồng phải có đúng một thành viên đang ở là người đứng tên.',
    );
  }

  const beforeActiveCount = beforeContract.thanhVien.filter((tv) => tv.ngayRoi === null).length;
  if (
    activeMembersAfter.length > beforeActiveCount &&
    activeMembersAfter.length > beforeContract.phong.soNguoiToiDa &&
    !input.xacNhanVuotSoNguoi
  ) {
    throw new AppError(
      409,
      'CANH_BAO_VUOT_SO_NGUOI',
      `Số thành viên đang ở (${activeMembersAfter.length}) vượt quá số người tối đa của phòng (${beforeContract.phong.soNguoiToiDa} người). Bạn có chắc chắn muốn lưu thay đổi?`,
      {
        soThanhVien: activeMembersAfter.length,
        soNguoiToiDa: beforeContract.phong.soNguoiToiDa,
      },
    );
  }

  return ketQuaTaiKhoan;
}

async function recordContractAuditAndNotifyInTx(
  tx: DbClient,
  maTaiKhoan: number,
  duLieuTruoc: ReturnType<typeof buildAuditSnapshot>,
  notification: { tieuDe: (phongLower: string) => string; noiDung: (phongLower: string) => string; lyDo: string | null },
  maHopDong: number,
) {
  const afterContract = await fetchFullContractInTx(tx, maHopDong);
  if (!afterContract) {
    throw new AppError(500, 'LOI_HE_THONG', 'Không thể đọc lại hợp đồng sau cập nhật.');
  }

  const duLieuSau = buildAuditSnapshot(afterContract);
  const daThayDoi = JSON.stringify(duLieuTruoc) !== JSON.stringify(duLieuSau);

  if (daThayDoi) {
    await tx.nhatKyThayDoi.create({
      data: {
        maTaiKhoan,
        loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
        maDoiTuong: maHopDong,
        duLieuTruoc,
        duLieuSau,
        lyDo: notification.lyDo,
      },
    });

    const activeAccountIds = afterContract.thanhVien
      .filter((tv) => tv.ngayRoi === null && tv.maTaiKhoan !== null)
      .map((tv) => tv.maTaiKhoan as number);

    const phongLower = formatTenPhongDisplay(afterContract.phong.tenPhong, false);
    await createNotificationInTx(tx, {
      maNhaTro: afterContract.phong.maNhaTro,
      loaiThongBao: LoaiThongBao.HOP_DONG,
      tieuDe: notification.tieuDe(phongLower),
      noiDung: notification.noiDung(phongLower),
      maDoiTuong: maHopDong,
      recipientAccountIds: activeAccountIds,
    });
  }

  const [auditLogs, initMeterLock] = await Promise.all([
    fetchLandlordAuditLogs(tx, maHopDong),
    getInitialMeterLockStatus(tx, maHopDong),
  ]);
  return {
    hopDong: serializeContractDetail(afterContract, maTaiKhoan, 'CHU_TRO', auditLogs, initMeterLock),
    daThayDoi,
  };
}

export async function updateHopDong(
  maHopDong: number,
  maTaiKhoan: number,
  input: UpdateHopDongInput,
  now = new Date(),
) {
  const today = todayVietnamDateOnly(now);

  assertValidBirthDates(
    [
      ...(input.thanhVienCapNhat?.map((m) => m.ngaySinh) ?? []),
      ...(input.thanhVienThem?.map((m) => m.ngaySinh) ?? []),
    ],
    today,
  );

  return prisma.$transaction(async (tx) => {
    const beforeContract = await lockActiveContractForLandlord(tx, maHopDong, maTaiKhoan);
    const duLieuTruoc = buildAuditSnapshot(beforeContract);

    const nextNgayKetThuc =
      input.ngayKetThuc !== undefined
        ? input.ngayKetThuc
        : beforeContract.ngayKetThuc
          ? dateToIsoDateOnly(beforeContract.ngayKetThuc)
          : null;
    const ngayBatDauStr = dateToIsoDateOnly(beforeContract.ngayBatDau);
    if (nextNgayKetThuc && nextNgayKetThuc <= ngayBatDauStr) {
      throw new AppError(
        400,
        'NGAY_KET_THUC_KHONG_HOP_LE',
        'Ngày kết thúc phải sau ngày bắt đầu hợp đồng.',
      );
    }

    const existingServiceIds = new Set(beforeContract.dichVuHopDong.map((d) => d.maDichVu));
    let hasMeteredDien = beforeContract.dichVuHopDong.some(
      (d) =>
        d.dichVu.loaiDichVu === LoaiDichVu.DIEN &&
        d.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO,
    );
    let hasMeteredNuoc = beforeContract.dichVuHopDong.some(
      (d) =>
        d.dichVu.loaiDichVu === LoaiDichVu.NUOC &&
        d.dichVu.cachTinh === CachTinhDichVu.THEO_CHI_SO,
    );

    if (input.dichVu !== undefined) {
      const validated = await validateContractServicesInTx(
        tx,
        beforeContract.phong.maNhaTro,
        input.dichVu,
        existingServiceIds,
      );
      hasMeteredDien = validated.hasMeteredDien;
      hasMeteredNuoc = validated.hasMeteredNuoc;

      await tx.dichVuHopDong.deleteMany({ where: { maHopDong } });
      if (validated.rows.length > 0) {
        await tx.dichVuHopDong.createMany({
          data: validated.rows.map((item) => ({
            maHopDong,
            maDichVu: item.maDichVu,
            soSuat: item.soSuat,
          })),
        });
      }
    }

    await syncContractInitialMetersInTx(
      tx,
      beforeContract,
      input,
      hasMeteredDien,
      hasMeteredNuoc,
      today,
    );
    const ketQuaTaiKhoan = await syncContractMembersInTx(tx, beforeContract, input, today);

    await tx.hopDong.update({
      where: { maHopDong },
      data: {
        ...(input.ngayKetThuc !== undefined
          ? { ngayKetThuc: input.ngayKetThuc ? isoDateOnlyToDate(input.ngayKetThuc) : null }
          : {}),
        ...(input.giaThue !== undefined ? { giaThue: input.giaThue } : {}),
        ...(input.dieuKhoanKhac !== undefined ? { dieuKhoanKhac: input.dieuKhoanKhac } : {}),
        ...(input.ghiChuBanGiaoNhan !== undefined
          ? { ghiChuBanGiaoNhan: input.ghiChuBanGiaoNhan }
          : {}),
      },
    });

    const removedContractImgs: string[] = [];
    if (input.hinhAnhChungTu !== undefined) {
      const prevChungTu = beforeContract.hinhAnh
        .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.CHUNG_TU)
        .map((img) => img.duongDan);
      removedContractImgs.push(
        ...prevChungTu.filter((p) => !input.hinhAnhChungTu!.includes(p)),
      );
      await tx.hinhAnhHopDong.deleteMany({
        where: { maHopDong, loaiHinhAnh: LoaiHinhAnhHopDong.CHUNG_TU },
      });
      if (input.hinhAnhChungTu.length > 0) {
        await tx.hinhAnhHopDong.createMany({
          data: input.hinhAnhChungTu.map((duongDan) => ({
            maHopDong,
            loaiHinhAnh: LoaiHinhAnhHopDong.CHUNG_TU,
            duongDan,
          })),
        });
      }
    }

    if (input.hinhAnhBanGiaoNhan !== undefined) {
      const prevBanGiaoNhan = beforeContract.hinhAnh
        .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_NHAN)
        .map((img) => img.duongDan);
      removedContractImgs.push(
        ...prevBanGiaoNhan.filter((p) => !input.hinhAnhBanGiaoNhan!.includes(p)),
      );
      await tx.hinhAnhHopDong.deleteMany({
        where: { maHopDong, loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_NHAN },
      });
      if (input.hinhAnhBanGiaoNhan.length > 0) {
        await tx.hinhAnhHopDong.createMany({
          data: input.hinhAnhBanGiaoNhan.map((duongDan) => ({
            maHopDong,
            loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_NHAN,
            duongDan,
          })),
        });
      }
    }
    if (removedContractImgs.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(removedContractImgs));
    }

    const result = await recordContractAuditAndNotifyInTx(
      tx,
      maTaiKhoan,
      duLieuTruoc,
      {
        tieuDe: (phongLower) => `Cập nhật hợp đồng ${phongLower}`,
        noiDung: (phongLower) =>
          `Chủ trọ vừa cập nhật hợp đồng ${phongLower}. Lý do: ${input.lyDo}.`,
        lyDo: input.lyDo,
      },
      maHopDong,
    );

    return {
      ...result,
      ketQuaTaiKhoan,
    };
  });
}

export async function updateBanGiaoNhan(
  maHopDong: number,
  maTaiKhoan: number,
  input: UpdateBanGiaoNhanInput,
) {
  return prisma.$transaction(async (tx) => {
    const beforeContract = await lockActiveContractForLandlord(tx, maHopDong, maTaiKhoan);
    const duLieuTruoc = buildAuditSnapshot(beforeContract);

    await tx.hopDong.update({
      where: { maHopDong },
      data: {
        ghiChuBanGiaoNhan: input.ghiChuBanGiaoNhan,
      },
    });

    const prevBanGiaoNhan = beforeContract.hinhAnh
      .filter((img) => img.loaiHinhAnh === LoaiHinhAnhHopDong.BAN_GIAO_NHAN)
      .map((img) => img.duongDan);
    const removedBanGiaoNhan = prevBanGiaoNhan.filter(
      (p) => !input.hinhAnhBanGiaoNhan.includes(p),
    );
    await tx.hinhAnhHopDong.deleteMany({
      where: { maHopDong, loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_NHAN },
    });
    if (input.hinhAnhBanGiaoNhan.length > 0) {
      await tx.hinhAnhHopDong.createMany({
        data: input.hinhAnhBanGiaoNhan.map((duongDan) => ({
          maHopDong,
          loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_NHAN,
          duongDan,
        })),
      });
    }
    if (removedBanGiaoNhan.length > 0) {
      registerPostCommitHook(() => safeUnlinkUploadFiles(removedBanGiaoNhan));
    }

    return recordContractAuditAndNotifyInTx(
      tx,
      maTaiKhoan,
      duLieuTruoc,
      {
        tieuDe: (phongLower) => `Cập nhật bàn giao nhận ${phongLower}`,
        noiDung: (phongLower) => `Chủ trọ đã cập nhật biên bản bàn giao nhận ${phongLower}.`,
        lyDo: input.lyDo ?? 'Cập nhật biên bản bàn giao nhận phòng',
      },
      maHopDong,
    );
  });
}
