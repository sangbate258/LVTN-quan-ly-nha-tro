import {
  BenChiuChiPhi,
  LoaiKhoanThuChi,
  LoaiThongBao,
  TrangThaiHopDong,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';

import type { RequestFn, StatusMeta } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

export interface SuCoImageDto {
  maHinhAnh: number;
  duongDan: string;
}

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
  hinhAnh: SuCoImageDto[];
  daTinhVaoPhieu: boolean;
  maPhieuLienQuan: number | null;
  coTheHuy: boolean;
  coTheCapNhat: boolean;
  laNguoiTao: boolean;
}

export interface KhoanThuChiDto {
  maKhoanThuChi: number;
  maNhaTro: number;
  loai: LoaiKhoanThuChi;
  noiDung: string;
  soTien: number;
  ngayPhatSinh: string;
  ghiChu: string | null;
  ngayTao: string;
}

export interface ThuChiListResponse {
  danhSach: KhoanThuChiDto[];
  tongThuKhac: number;
  tongChiKhac: number;
  chenhLech: number;
}

export interface ThongKePhongDto {
  tongSoPhong: number;
  trong: number;
  daGiuCho: number;
  dangThue: number;
  tamNgung: number;
  tyLeLapDay: number;
}

export interface ThongKeHouseBreakdownDto {
  maNhaTro: number;
  tenNhaTro: string;
  thucThuPhieu: number;
  tienCocDaDung: number;
  hoanTienThanhLy: number;
  thuKhac: number;
  chiKhac: number;
  chiPhiSuCo: number;
  tongThu: number;
  tongChi: number;
  chenhLech: number;
  tongCongNo: number;
  tienCocDangGiu: number;
  soPhong: number;
  soPhongDangThue: number;
}

export interface ThongKeMonthlyTrendDto {
  kyThang: string;
  tongThu: number;
  tongChi: number;
  chenhLech: number;
}

export interface ThongKeRevenueMixDto {
  tienPhong: number;
  dien: number;
  nuoc: number;
  dichVuKhac: number;
  suCoVaKhac: number;
  tienCocDaDung: number;
  thuKhac: number;
}

export interface ThongKeResponseDto {
  boLoc: {
    maNhaTro: number | null;
    tenNhaTro: string | null;
    tuNgay: string | null;
    denNgay: string | null;
  };
  trongKy: {
    thucThuPhieu: number;
    thucThuTienMat: number;
    thucThuChuyenKhoan: number;
    tienCocDaDung: number;
    hoanTienThanhLy: number;
    thuKhac: number;
    chiKhac: number;
    chiPhiSuCo: number;
    tongThu: number;
    tongChi: number;
    chenhLech: number;
  };
  hienTai: {
    tongCongNo: number;
    soPhieuConNo: number;
    soPhieuQuaHan: number;
    tienCocDangGiu: number;
    soSuCoDangMo: number;
    thongKePhong: ThongKePhongDto;
  };
  coCauThu: ThongKeRevenueMixDto;
  xuHuong6Thang: ThongKeMonthlyTrendDto[];
  theoNhaTro: ThongKeHouseBreakdownDto[];
}

export type DongTienNguon = 'THANH_TOAN' | 'THANH_LY_COC' | 'THU_CHI_KHAC' | 'SU_CO';

export interface DongTienItemDto {
  id: string;
  loai: LoaiKhoanThuChi;
  nguon: DongTienNguon;
  ngay: string;
  thoiDiem: string;
  soTien: number;
  tieuDe: string;
  phuDe: string;
  maNhaTro: number;
  tenNhaTro: string;
  maDoiTuong: number;
}

export interface DongTienResponseDto {
  boLoc: {
    maNhaTro: number | null;
    tenNhaTro: string | null;
    tuNgay: string | null;
    denNgay: string | null;
    loai: LoaiKhoanThuChi | null;
  };
  tongThu: number;
  tongChi: number;
  chenhLech: number;
  tongGiaoDich: number;
  biCatGioiHan: boolean;
  danhSach: DongTienItemDto[];
}

export interface ThongBaoItemDto {
  maThongBao: number;
  maNhaTro: number;
  tenNhaTro: string;
  loaiThongBao: LoaiThongBao;
  tieuDe: string;
  noiDung: string;
  maDoiTuong: number | null;
  thoiDiemGui: string;
  daDoc: boolean;
  thoiDiemDoc: string | null;
}

export interface ThongBaoDetailDto extends ThongBaoItemDto {
  coQuyenDieuHuong: boolean;
  doiTuongVaiTro: VaiTro | null;
  lyDoMatQuyen: string | null;
}

export interface ThongBaoListResponse {
  danhSach: ThongBaoItemDto[];
  soChuaDoc: number;
}

export interface ThongBaoDaGuiDto {
  maThongBao: number;
  maNhaTro: number;
  tieuDe: string;
  noiDung: string;
  thoiDiemGui: string;
  soNguoiNhan: number;
  soDaDoc: number;
}

export function getSuCoStatusMeta(trangThai: TrangThaiSuCo): StatusMeta {
  switch (trangThai) {
    case TrangThaiSuCo.MOI:
      return { label: 'Mới', ...STATUS_TONES.error };
    case TrangThaiSuCo.DANG_XU_LY:
      return { label: 'Đang xử lý', ...STATUS_TONES.warning };
    case TrangThaiSuCo.HOAN_TAT:
      return { label: 'Hoàn tất', ...STATUS_TONES.success };
    case TrangThaiSuCo.DA_HUY:
      return { label: 'Đã hủy', ...STATUS_TONES.neutral };
  }
}

export const BEN_CHIU_LABEL: Record<BenChiuChiPhi, string> = {
  [BenChiuChiPhi.CHU_TRO]: 'Chủ trọ chịu',
  [BenChiuChiPhi.KHACH_THUE]: 'Khách thuê chịu',
};

export const LOAI_THU_CHI_LABEL: Record<LoaiKhoanThuChi, string> = {
  [LoaiKhoanThuChi.THU]: 'Khoản thu',
  [LoaiKhoanThuChi.CHI]: 'Khoản chi',
};

export const LOAI_THONG_BAO_LABEL: Record<LoaiThongBao, string> = {
  [LoaiThongBao.CHUNG]: 'Thông báo chung',
  [LoaiThongBao.PHIEU_BAO_PHI]: 'Phiếu báo phí',
  [LoaiThongBao.THANH_TOAN]: 'Thanh toán',
  [LoaiThongBao.SU_CO]: 'Sự cố',
  [LoaiThongBao.HOP_DONG]: 'Hợp đồng',
  [LoaiThongBao.NHAC_NO]: 'Nhắc thanh toán',
};

export function listSuCoByNhaTro(
  request: RequestFn,
  maNhaTro: number,
  filters?: { trangThai?: TrangThaiSuCo; maPhong?: number },
) {
  const params = new URLSearchParams();
  if (filters?.trangThai) params.set('trangThai', filters.trangThai);
  if (filters?.maPhong) params.set('maPhong', String(filters.maPhong));
  const qs = params.toString();
  return request<{ danhSach: SuCoDto[] }>(
    `/api/nha-tro/${maNhaTro}/su-co${qs ? `?${qs}` : ''}`,
  );
}

export function listSuCoKhachThue(request: RequestFn, trangThai?: TrangThaiSuCo) {
  const qs = trangThai ? `?trangThai=${encodeURIComponent(trangThai)}` : '';
  return request<{ danhSach: SuCoDto[] }>(`/api/khach-thue/su-co${qs}`);
}

export function createSuCoAsLandlord(
  request: RequestFn,
  maNhaTro: number,
  body: { maPhong: number; moTa: string; hinhAnh?: string[] },
) {
  return request<SuCoDto>(`/api/nha-tro/${maNhaTro}/su-co`, body, 'POST');
}

export function createSuCoAsTenant(
  request: RequestFn,
  body: { maPhong: number; moTa: string; hinhAnh?: string[] },
) {
  return request<SuCoDto>('/api/khach-thue/su-co', body, 'POST');
}

export function getSuCoDetail(request: RequestFn, maSuCo: number) {
  return request<SuCoDto>(`/api/su-co/${maSuCo}`);
}

export function updateSuCo(
  request: RequestFn,
  maSuCo: number,
  body: {
    trangThai?: TrangThaiSuCo;
    nguyenNhan?: string | null;
    ketQua?: string | null;
    chiPhi?: number | null;
    benChiuChiPhi?: BenChiuChiPhi | null;
  },
) {
  return request<SuCoDto>(`/api/su-co/${maSuCo}`, body, 'PATCH');
}

export function cancelSuCo(request: RequestFn, maSuCo: number) {
  return request<SuCoDto>(`/api/su-co/${maSuCo}/huy`, {}, 'POST');
}

export function listThuChiByNhaTro(
  request: RequestFn,
  maNhaTro: number,
  filters?: { loai?: LoaiKhoanThuChi; tuNgay?: string; denNgay?: string },
) {
  const params = new URLSearchParams();
  if (filters?.loai) params.set('loai', filters.loai);
  if (filters?.tuNgay) params.set('tuNgay', filters.tuNgay);
  if (filters?.denNgay) params.set('denNgay', filters.denNgay);
  const qs = params.toString();
  return request<ThuChiListResponse>(
    `/api/nha-tro/${maNhaTro}/thu-chi${qs ? `?${qs}` : ''}`,
  );
}

export function createThuChi(
  request: RequestFn,
  maNhaTro: number,
  body: {
    loai: LoaiKhoanThuChi;
    noiDung: string;
    soTien: number;
    ngayPhatSinh: string;
    ghiChu?: string | null;
  },
) {
  return request<KhoanThuChiDto>(`/api/nha-tro/${maNhaTro}/thu-chi`, body, 'POST');
}

export function updateThuChi(
  request: RequestFn,
  maKhoanThuChi: number,
  body: {
    loai?: LoaiKhoanThuChi;
    noiDung?: string;
    soTien?: number;
    ngayPhatSinh?: string;
    ghiChu?: string | null;
  },
) {
  return request<KhoanThuChiDto>(`/api/thu-chi/${maKhoanThuChi}`, body, 'PATCH');
}

export function deleteThuChi(request: RequestFn, maKhoanThuChi: number) {
  return request<{ deleted: boolean; maKhoanThuChi: number }>(
    `/api/thu-chi/${maKhoanThuChi}`,
    undefined,
    'DELETE',
  );
}

export function getThongKe(
  request: RequestFn,
  filters?: { maNhaTro?: number | null; tuNgay?: string | null; denNgay?: string | null },
) {
  const params = new URLSearchParams();
  if (filters?.maNhaTro) params.set('maNhaTro', String(filters.maNhaTro));
  if (filters?.tuNgay) params.set('tuNgay', filters.tuNgay);
  if (filters?.denNgay) params.set('denNgay', filters.denNgay);
  const qs = params.toString();
  return request<ThongKeResponseDto>(`/api/thong-ke${qs ? `?${qs}` : ''}`);
}

export function getDongTien(
  request: RequestFn,
  filters?: {
    maNhaTro?: number | null;
    tuNgay?: string | null;
    denNgay?: string | null;
    loai?: LoaiKhoanThuChi | null;
    limit?: number;
  },
) {
  const params = new URLSearchParams();
  if (filters?.maNhaTro) params.set('maNhaTro', String(filters.maNhaTro));
  if (filters?.tuNgay) params.set('tuNgay', filters.tuNgay);
  if (filters?.denNgay) params.set('denNgay', filters.denNgay);
  if (filters?.loai) params.set('loai', filters.loai);
  if (filters?.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return request<DongTienResponseDto>(`/api/thong-ke/dong-tien${qs ? `?${qs}` : ''}`);
}

export function listThongBao(
  request: RequestFn,
  filters?: { chiChuaDoc?: boolean; maNhaTro?: number; limit?: number },
) {
  const params = new URLSearchParams();
  if (filters?.chiChuaDoc) params.set('chiChuaDoc', 'true');
  if (filters?.maNhaTro) params.set('maNhaTro', String(filters.maNhaTro));
  if (filters?.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return request<ThongBaoListResponse>(`/api/thong-bao${qs ? `?${qs}` : ''}`);
}

export function getThongBaoDetail(request: RequestFn, maThongBao: number) {
  return request<ThongBaoDetailDto>(`/api/thong-bao/${maThongBao}`);
}

export function markThongBaoRead(request: RequestFn, maThongBao: number) {
  return request<{ maThongBao: number; daDoc: boolean; thoiDiemDoc: string | null }>(
    `/api/thong-bao/${maThongBao}/doc`,
    {},
    'PATCH',
  );
}

export function markAllThongBaoRead(request: RequestFn) {
  return request<{ updatedCount: number }>('/api/thong-bao/doc-tat-ca', {}, 'POST');
}

export function listThongBaoDaGui(request: RequestFn, maNhaTro: number) {
  return request<{ danhSach: ThongBaoDaGuiDto[] }>(
    `/api/nha-tro/${maNhaTro}/thong-bao`,
  );
}

export function sendThongBaoChung(
  request: RequestFn,
  maNhaTro: number,
  body: {
    tieuDe: string;
    noiDung: string;
    phamVi: 'TAT_CA_PHONG' | 'THEO_PHONG';
    danhSachMaPhong?: number[];
  },
) {
  return request<{
    maThongBao: number;
    maNhaTro: number;
    tieuDe: string;
    noiDung: string;
    soNguoiNhan: number;
    thoiDiemGui: string;
  }>(`/api/nha-tro/${maNhaTro}/thong-bao`, body, 'POST');
}

type UnreadListener = (count: number) => void;
const unreadListeners = new Set<UnreadListener>();

export function subscribeUnreadCount(listener: UnreadListener): () => void {
  unreadListeners.add(listener);
  return () => {
    unreadListeners.delete(listener);
  };
}

export function emitUnreadCount(count: number): void {
  const safe = Math.max(0, Math.round(count));
  for (const listener of unreadListeners) {
    listener(safe);
  }
}

export function groupCashItemsByDay<T extends { loai: LoaiKhoanThuChi; soTien: number }>(
  items: T[],
  getDate: (item: T) => string,
): { ngay: string; thu: number; chi: number; items: T[] }[] {
  const groups: { ngay: string; thu: number; chi: number; items: T[] }[] = [];
  const byDay = new Map<string, { ngay: string; thu: number; chi: number; items: T[] }>();
  for (const item of items) {
    const ngay = getDate(item);
    let group = byDay.get(ngay);
    if (!group) {
      group = { ngay, thu: 0, chi: 0, items: [] };
      byDay.set(ngay, group);
      groups.push(group);
    }
    if (item.loai === LoaiKhoanThuChi.THU) {
      group.thu += item.soTien;
    } else {
      group.chi += item.soTien;
    }
    group.items.push(item);
  }
  return groups;
}
