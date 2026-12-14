import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiYeuCauThanhVien,
  TrangThaiDichVu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhong,
  TrangThaiPhieuBaoPhi,
} from '@lvtn/shared';

import type { PhieuDetailDto } from './billing-api';
import type { DichVuDto, RequestFn, StatusMeta } from './property-api';
import { STATUS_TONES } from './theme';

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

export interface ContractServiceItemDto {
  maDichVu: number;
  tenDichVu: string;
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
  donViTinh: string;
  donGia: number;
  trangThai: TrangThaiDichVu;
  soSuat: number;
}

export interface ChiSoBanDauDto {
  maChiSo: number;
  ngayGhi: string;
  chiSoDien: number | null;
  chiSoNuoc: number | null;
  hinhAnhDien: string[];
  hinhAnhNuoc: string[];
}

export interface ThanhVienHopDongDto {
  maThanhVien: number;
  maTaiKhoan: number | null;
  laBanThan: boolean;
  hoTen: string;
  soDienThoai: string | null;
  ngaySinh: string | null;
  soGiayTo: string | null;
  queQuan: string | null;
  laNguoiDungTen: boolean;
  ngayRoi: string | null;
}

export interface HinhAnhHopDongDto {
  maHinhAnh: number;
  duongDan: string;
}

export interface NhatKyThayDoiDto {
  maNhatKy: number;
  maTaiKhoan: number;
  tenNguoiThucHien: string;
  loaiDoiTuong?: LoaiDoiTuongNhatKy;
  lyDo: string | null;
  duLieuTruoc: unknown;
  duLieuSau: unknown;
  ngayTao: string;
}

export interface HopDongDetailDto {
  vaiTroXem: 'CHU_TRO' | 'KHACH_THUE';
  maHopDong: number;
  maPhong: number;
  phong: {
    maPhong: number;
    maNhaTro: number;
    tenPhong: string;
    khuDay: string;
    soNguoiToiDa: number;
    trangThai: TrangThaiPhong;
    tenNhaTro: string;
    diaChiNhaTro: string;
  };
  chuTro?: {
    hoTen: string;
    soDienThoai: string;
  };
  ngayBatDau: string;
  ngayKetThuc: string | null;
  giaThue: number;
  tienCoc: number;
  ngayNhanCoc: string | null;
  dieuKhoanKhac: string | null;
  ghiChuBanGiaoNhan: string | null;
  ngayChamDut: string | null;
  ngayDuKienTra: string | null;
  ngayBanGiaoTra: string | null;
  ghiChuBanGiaoTra: string | null;
  trangThai: TrangThaiHopDong;
  ngayTao: string;
  ngayCapNhat: string;
  coTheSuaChiSoDienBanDau: boolean;
  coTheSuaChiSoNuocBanDau: boolean;
  dichVu: ContractServiceItemDto[];
  chiSoBanDau: ChiSoBanDauDto | null;
  chiSoTraPhong: ChiSoBanDauDto | null;
  phieuThanhLy: {
    maPhieu: number;
    kyThang: string;
    trangThai: TrangThaiPhieuBaoPhi;
    ngayPhatHanh: string | null;
  } | null;
  coPhieuThanhLyNhap: boolean;
  thanhVien: ThanhVienHopDongDto[];
  hinhAnhChungTu: HinhAnhHopDongDto[];
  hinhAnhBanGiaoNhan: HinhAnhHopDongDto[];
  hinhAnhBanGiaoTra: HinhAnhHopDongDto[];
  nhatKyThayDoi: NhatKyThayDoiDto[];
}

export interface HopDongSummaryDto {
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  tenNhaTro: string;
  tenChuTro?: string;
  soDienThoaiChuTro?: string;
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

export const HOP_DONG_STATUS_META: Record<TrangThaiHopDong, StatusMeta> = {
  [TrangThaiHopDong.DANG_HIEU_LUC]: {
    label: 'Đang hiệu lực',
    ...STATUS_TONES.success,
  },
  [TrangThaiHopDong.DA_THANH_LY]: {
    label: 'Đã thanh lý',
    ...STATUS_TONES.neutral,
  },
};

export function formatDateVi(isoOrDateOnly: string): string {
  const datePart = isoOrDateOnly.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoOrDateOnly;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isValidYmd(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Nhận DD/MM/YYYY hoặc YYYY-MM-DD và chuẩn hóa sang YYYY-MM-DD nếu hợp lệ theo lịch. */
export function parseDateViToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (!isValidYmd(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  const viMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (viMatch) {
    const d = Number(viMatch[1]);
    const m = Number(viMatch[2]);
    const y = Number(viMatch[3]);
    if (!isValidYmd(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return null;
}

export function todayIsoLocal(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback sang múi giờ UTC+7 khi thiết bị thiếu dữ liệu ICU.
  }
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vnNow.toISOString().slice(0, 10);
}

export function addMonthsIso(ymd: string, months: number): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3) return ymd;
  const [y, m, d] = parts;
  const targetMonthIndex = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function addDaysIso(ymd: string, days: number): string {
  const dt = new Date(`${ymd.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return ymd;
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00.000Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00.000Z`).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/** Bật/tắt một dịch vụ trong hợp đồng, bảo đảm tối đa 1 dịch vụ NUOC và 1 dịch vụ DIEN. */
export function toggleContractService(
  prev: Record<number, string>,
  target: DichVuDto,
  allServices: DichVuDto[],
  defaultWaterSlots = 1,
): { next: Record<number, string>; notice: string } {
  const next = { ...prev };
  if (Object.prototype.hasOwnProperty.call(next, target.maDichVu)) {
    delete next[target.maDichVu];
    return { next, notice: '' };
  }

  let notice = '';
  if (target.loaiDichVu === LoaiDichVu.NUOC) {
    const prevWater = allServices.find(
      (item) =>
        item.loaiDichVu === LoaiDichVu.NUOC &&
        item.maDichVu !== target.maDichVu &&
        Object.prototype.hasOwnProperty.call(next, item.maDichVu),
    );
    if (prevWater) {
      delete next[prevWater.maDichVu];
      notice = `Mỗi hợp đồng chỉ chọn tối đa 1 dịch vụ nước nên đã bỏ chọn "${prevWater.tenDichVu}".`;
    }
  }

  if (target.loaiDichVu === LoaiDichVu.DIEN) {
    const prevElec = allServices.find(
      (item) =>
        item.loaiDichVu === LoaiDichVu.DIEN &&
        item.maDichVu !== target.maDichVu &&
        Object.prototype.hasOwnProperty.call(next, item.maDichVu),
    );
    if (prevElec) {
      delete next[prevElec.maDichVu];
      notice = `Mỗi hợp đồng chỉ chọn tối đa 1 dịch vụ điện nên đã bỏ chọn "${prevElec.tenDichVu}".`;
    }
  }

  const defaultSlots =
    target.loaiDichVu === LoaiDichVu.NUOC && target.cachTinh === CachTinhDichVu.THEO_SO_SUAT
      ? String(Math.max(1, defaultWaterSlots))
      : '1';
  next[target.maDichVu] = prev[target.maDichVu] ?? defaultSlots;
  return { next, notice };
}

export interface CreateMemberPayload {
  hoTen: string;
  soDienThoai: string | null;
  ngaySinh: string | null;
  soGiayTo: string | null;
  queQuan: string | null;
  laNguoiDungTen: boolean;
}

export interface CreateHopDongPayload {
  ngayBatDau: string;
  ngayKetThuc: string | null;
  giaThue: number;
  tienCoc: number;
  ngayNhanCoc?: string | null;
  dieuKhoanKhac?: string | null;
  ghiChuBanGiaoNhan?: string | null;
  dichVu: { maDichVu: number; soSuat?: number }[];
  chiSoBanDau?: {
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  };
  thanhVien: CreateMemberPayload[];
  hinhAnhChungTu: string[];
  hinhAnhBanGiaoNhan: string[];
  xacNhanVuotSoNguoi?: boolean;
}

export interface UpdateMemberPayload {
  maThanhVien: number;
  hoTen?: string;
  soDienThoai?: string | null;
  ngaySinh?: string | null;
  soGiayTo?: string | null;
  queQuan?: string | null;
  laNguoiDungTen?: boolean;
}

export interface UpdateHopDongPayload {
  ngayKetThuc?: string | null;
  giaThue?: number;
  dieuKhoanKhac?: string | null;
  dichVu?: { maDichVu: number; soSuat?: number }[];
  chiSoBanDau?: {
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  };
  thanhVienCapNhat?: UpdateMemberPayload[];
  thanhVienRoi?: number[];
  thanhVienThem?: CreateMemberPayload[];
  hinhAnhChungTu?: string[];
  lyDo: string;
  xacNhanVuotSoNguoi?: boolean;
}

export function listHopDongByNhaTro(
  request: RequestFn,
  maNhaTro: number,
  filters?: { trangThai?: TrangThaiHopDong; maPhong?: number },
) {
  const params = new URLSearchParams();
  if (filters?.trangThai) params.set('trangThai', filters.trangThai);
  if (filters?.maPhong) params.set('maPhong', String(filters.maPhong));
  const qs = params.toString();
  return request<{ danhSach: HopDongSummaryDto[] }>(
    `/api/nha-tro/${maNhaTro}/hop-dong${qs ? `?${qs}` : ''}`,
  );
}

export function listHopDongKhachThue(request: RequestFn) {
  return request<{ danhSach: HopDongSummaryDto[] }>('/api/khach-thue/hop-dong');
}

export function createHopDong(
  request: RequestFn,
  maPhong: number,
  input: CreateHopDongPayload,
) {
  return request<{
    hopDong: HopDongDetailDto;
    ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue[];
  }>(`/api/phong/${maPhong}/hop-dong`, input);
}

export function getHopDongDetail(request: RequestFn, maHopDong: number) {
  return request<HopDongDetailDto>(`/api/hop-dong/${maHopDong}`);
}

export function updateHopDong(
  request: RequestFn,
  maHopDong: number,
  input: UpdateHopDongPayload,
) {
  return request<{
    hopDong: HopDongDetailDto;
    ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue[];
    daThayDoi: boolean;
  }>(`/api/hop-dong/${maHopDong}`, input, 'PATCH');
}

export function updateBanGiaoNhan(
  request: RequestFn,
  maHopDong: number,
  input: {
    ghiChuBanGiaoNhan: string | null;
    hinhAnhBanGiaoNhan: string[];
    lyDo?: string | null;
  },
) {
  return request<{ hopDong: HopDongDetailDto; daThayDoi: boolean }>(
    `/api/hop-dong/${maHopDong}/ban-giao-nhan`,
    input,
    'PATCH',
  );
}

export function endOfCurrentMonthIso(): string {
  const [yStr, mStr] = todayIsoLocal().split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export interface ThanhLyChuanBiDto {
  maHopDong: number;
  tenPhong: string;
  khuDay: string;
  tenNhaTro: string;
  tenChuTro?: string;
  soDienThoaiChuTro?: string;
  ngayBatDau: string;
  ngayKetThuc: string | null;
  ngayDuKienTra: string | null;
  ngayChamDut: string | null;
  giaThue: number;
  tienCoc: number;
  trangThai: TrangThaiHopDong;
  todayVN: string;
  coPhieuThanhLy: {
    maPhieu: number;
    kyThang: string;
    trangThai: TrangThaiPhieuBaoPhi;
    ngayPhatHanh: string | null;
  } | null;
  coTheLapThanhLy: boolean;
  lyDoChuaTheLap: string | null;
  banGiaoNhan: {
    ghiChuBanGiaoNhan: string | null;
    hinhAnhBanGiaoNhan: HinhAnhHopDongDto[];
    chiSoBanDau: ChiSoBanDauDto | null;
  };
  congTo: {
    coDienCongTo: boolean;
    coNuocCongTo: boolean;
    tenDichVuDien: string | null;
    tenDichVuNuoc: string | null;
    donGiaDien: number | null;
    donGiaNuoc: number | null;
    chiSoDienCuHopDong: number | null;
    chiSoNuocCuHopDong: number | null;
    chiSoDienToiThieu: number | null;
    chiSoNuocToiThieu: number | null;
  };
  kyThangThanhLy: string | null;
  thangChamDutDaCoPhieuThuong: boolean;
  boQuaThangNhapLieu: boolean;
  tienPhongDuKien: {
    noiDung: string;
    donGia: number;
    soTien: number;
  } | null;
  dichVuCoDinhDuKien: {
    maDichVu: number;
    noiDung: string;
    soLuong: number;
    donGia: number;
    soTien: number;
  }[];
  suCoChuaTinh: {
    maSuCo: number;
    moTa: string;
    chiPhi: number;
    ngayHoanTat: string | null;
  }[];
  congNoCu: {
    tongTien: number;
    unpaidInvoices: {
      maPhieu: number;
      kyThang: string;
      soConThieu: number;
    }[];
  };
  soPhieuNhapSeBiXoa: number;
  soBaoChuyenKhoanChoDuyet: number;
}

export function submitTenantCheckoutRequest(
  request: RequestFn,
  maHopDong: number,
  ngayDuKienTra: string,
) {
  return request<HopDongDetailDto>(`/api/hop-dong/${maHopDong}/yeu-cau-tra-phong`, {
    ngayDuKienTra,
  });
}

export function setLandlordTerminationDate(
  request: RequestFn,
  maHopDong: number,
  ngayChamDut: string,
) {
  return request<HopDongDetailDto>(`/api/hop-dong/${maHopDong}/ngay-cham-dut`, {
    ngayChamDut,
  });
}

export function cancelCheckoutNotice(request: RequestFn, maHopDong: number) {
  return request<HopDongDetailDto>(`/api/hop-dong/${maHopDong}/huy-bao-tra`, {});
}

export function getThanhLyChuanBi(request: RequestFn, maHopDong: number) {
  return request<ThanhLyChuanBiDto>(`/api/hop-dong/${maHopDong}/thanh-ly/chuan-bi`);
}

export function createThanhLyDraft(
  request: RequestFn,
  maHopDong: number,
  body: {
    ngayBanGiaoTra?: string | null;
    ghiChuBanGiaoTra?: string | null;
    hinhAnhBanGiaoTra?: string[];
    chiSoDienCuoi?: number | null;
    chiSoNuocCuoi?: number | null;
    hinhAnhDienCuoi?: string[];
    hinhAnhNuocCuoi?: string[];
  },
) {
  return request<PhieuDetailDto>(`/api/hop-dong/${maHopDong}/thanh-ly`, body);
}

export interface SelectedTenantContractState {
  userId: number;
  maHopDong: number;
  tenNhaTro: string;
}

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

export interface NhaTroYeuCauThanhVienListResponse {
  soChoDuyet: number;
  danhSach: YeuCauThanhVienDto[];
}

export interface ApproveYeuCauThanhVienResponse {
  yeuCau: YeuCauThanhVienDto;
  thanhVien: {
    maThanhVien: number;
    maTaiKhoan: number | null;
    hoTen: string;
    soDienThoai: string | null;
    ngaySinh: string | null;
    soGiayTo: string | null;
    queQuan: string | null;
    laNguoiDungTen: boolean;
    ngayRoi: string | null;
  };
  taiKhoanKhachThue: KetQuaTaiKhoanKhachThue | null;
}

export function listYeuCauThanhVienByHopDong(request: RequestFn, maHopDong: number) {
  return request<{ danhSach: YeuCauThanhVienDto[] }>(
    `/api/hop-dong/${maHopDong}/yeu-cau-thanh-vien`,
  );
}

export function listYeuCauThanhVienByNhaTro(
  request: RequestFn,
  maNhaTro: number,
  trangThai?: TrangThaiDuyet,
) {
  const qs = trangThai ? `?trangThai=${encodeURIComponent(trangThai)}` : '';
  return request<NhaTroYeuCauThanhVienListResponse>(
    `/api/nha-tro/${maNhaTro}/yeu-cau-thanh-vien${qs}`,
  );
}

export function createYeuCauThanhVien(
  request: RequestFn,
  maHopDong: number,
  body: {
    loaiYeuCau: LoaiYeuCauThanhVien;
    maThanhVienMucTieu?: number;
    hoTen: string;
    soDienThoai?: string | null;
    ngaySinh?: string | null;
    soGiayTo?: string | null;
    queQuan?: string | null;
  },
) {
  return request<{ yeuCau: YeuCauThanhVienDto }>(
    `/api/hop-dong/${maHopDong}/yeu-cau-thanh-vien`,
    body,
  );
}

export function cancelYeuCauThanhVien(request: RequestFn, maYeuCau: number) {
  return request<{ ok: boolean }>(`/api/yeu-cau-thanh-vien/${maYeuCau}`, undefined, 'DELETE');
}

export function approveYeuCauThanhVien(
  request: RequestFn,
  maYeuCau: number,
  xacNhanVuotSoNguoi = false,
) {
  return request<ApproveYeuCauThanhVienResponse>(`/api/yeu-cau-thanh-vien/${maYeuCau}/duyet`, {
    xacNhanVuotSoNguoi,
  });
}

export function rejectYeuCauThanhVien(
  request: RequestFn,
  maYeuCau: number,
  lyDoTuChoi: string,
) {
  return request<{ yeuCau: YeuCauThanhVienDto }>(`/api/yeu-cau-thanh-vien/${maYeuCau}/tu-choi`, {
    lyDoTuChoi,
  });
}

let selectedTenantContractState: SelectedTenantContractState | null = null;
type SelectedTenantContractListener = (state: SelectedTenantContractState | null) => void;
const selectedTenantContractListeners = new Set<SelectedTenantContractListener>();

export function getSelectedTenantContract(userId: number | null): SelectedTenantContractState | null {
  if (userId === null || !selectedTenantContractState || selectedTenantContractState.userId !== userId) {
    return null;
  }
  return selectedTenantContractState;
}

export function setSelectedTenantContract(
  userId: number | null,
  contract: Pick<HopDongSummaryDto, 'maHopDong' | 'tenNhaTro'> | null,
): void {
  if (userId === null || !contract) {
    if (selectedTenantContractState === null) return;
    selectedTenantContractState = null;
  } else {
    if (
      selectedTenantContractState &&
      selectedTenantContractState.userId === userId &&
      selectedTenantContractState.maHopDong === contract.maHopDong &&
      selectedTenantContractState.tenNhaTro === contract.tenNhaTro
    ) {
      return;
    }
    selectedTenantContractState = {
      userId,
      maHopDong: contract.maHopDong,
      tenNhaTro: contract.tenNhaTro,
    };
  }
  for (const listener of selectedTenantContractListeners) {
    listener(selectedTenantContractState);
  }
}

export function subscribeSelectedTenantContract(listener: SelectedTenantContractListener): () => void {
  selectedTenantContractListeners.add(listener);
  return () => {
    selectedTenantContractListeners.delete(listener);
  };
}
