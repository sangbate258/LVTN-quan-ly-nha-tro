import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  TrangThaiPhong,
  type VietQrBank,
} from '@lvtn/shared';

import type { HttpMethod } from '@/lib/api';

export type RequestFn = <T>(path: string, body?: object, method?: HttpMethod) => Promise<T>;

export interface BankAccountDto {
  daThietLap: boolean;
  maNganHang: string | null;
  nganHang: VietQrBank | null;
  soTaiKhoan: string | null;
  tenChuTaiKhoan: string | null;
}

export interface WebhookConfigDto {
  daThietLapNganHang: boolean;
  daKetNoi: boolean;
  webhookUrl: string | null;
}

export interface WebhookConnectDto {
  daKetNoi: boolean;
  webhookUrl: string;
  khoaXacThucWebhook: string;
}

export interface NhaTroDto {
  maNhaTro: number;
  maTaiKhoan: number;
  tenNhaTro: string;
  diaChi: string;
  ngayLapPhieu: number;
  soNgayHanThanhToan: number;
  soPhong: number;
}

export interface PhongDto {
  maPhong: number;
  maNhaTro: number;
  tenPhong: string;
  khuDay: string | null;
  dienTich: number | null;
  soNguoiToiDa: number;
  giaThueNiemYet: number;
  trangThai: TrangThaiPhong;
  ghiChu: string | null;
  ghiChuGiuCho: string | null;
}

export interface ActiveContractSummaryDto {
  maHopDong: number;
  ngayBatDau: string;
  ngayKetThuc: string;
  ngayChamDut: string | null;
  giaThue: number;
  tienCoc: number;
  trangThai: string;
  nguoiDungTen: string | null;
  soThanhVien: number;
}

export interface PhongDetailDto extends PhongDto {
  hopDongHienTai: ActiveContractSummaryDto | null;
}

export interface PhongListResponse {
  danhSach: PhongDto[];
  khuDayList: string[];
  thongKeTrangThai: {
    TRONG: number;
    DA_GIU_CHO: number;
    DANG_THUE: number;
    TAM_NGUNG: number;
    tongSo: number;
  };
}

export interface DichVuDto {
  maDichVu: number;
  maNhaTro: number;
  tenDichVu: string;
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
  donViTinh: string;
  donGia: number;
  trangThai: TrangThaiDichVu;
}

export interface StatusMeta {
  label: string;
  bg: string;
  border: string;
  text: string;
}

export const PHONG_STATUS_META: Record<TrangThaiPhong, StatusMeta> = {
  [TrangThaiPhong.TRONG]: {
    label: 'Trống',
    bg: '#ECFDF5',
    border: '#047857',
    text: '#065F46',
  },
  [TrangThaiPhong.DA_GIU_CHO]: {
    label: 'Đã giữ chỗ',
    bg: '#FFFBEB',
    border: '#B45309',
    text: '#92400E',
  },
  [TrangThaiPhong.DANG_THUE]: {
    label: 'Đang thuê',
    bg: '#EFF6FF',
    border: '#1746A2',
    text: '#1746A2',
  },
  [TrangThaiPhong.TAM_NGUNG]: {
    label: 'Tạm ngừng',
    bg: '#F1F5F9',
    border: '#475569',
    text: '#334155',
  },
};

export const DICH_VU_STATUS_META: Record<TrangThaiDichVu, StatusMeta> = {
  [TrangThaiDichVu.DANG_DUNG]: {
    label: 'Đang dùng',
    bg: '#ECFDF5',
    border: '#047857',
    text: '#065F46',
  },
  [TrangThaiDichVu.NGUNG]: {
    label: 'Ngừng sử dụng',
    bg: '#F1F5F9',
    border: '#475569',
    text: '#334155',
  },
};

export const LOAI_DICH_VU_LABEL: Record<LoaiDichVu, string> = {
  [LoaiDichVu.DIEN]: 'Điện',
  [LoaiDichVu.NUOC]: 'Nước',
  [LoaiDichVu.KHAC]: 'Dịch vụ khác',
};

export const CACH_TINH_LABEL: Record<CachTinhDichVu, string> = {
  [CachTinhDichVu.THEO_CHI_SO]: 'Theo chỉ số công tơ',
  [CachTinhDichVu.THEO_SO_SUAT]: 'Theo số suất',
  [CachTinhDichVu.CO_DINH_THANG]: 'Cố định hằng tháng',
};

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
}

export function parseNonNegativeInt(raw: string): number | null {
  const cleaned = raw.trim().replace(/[.,\s]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : null;
}

export function parsePositiveDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function normalizeCardHolderPreview(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getBankAccount(request: RequestFn) {
  return request<BankAccountDto>('/api/account/bank');
}

export function updateBankAccount(
  request: RequestFn,
  input: {
    reAuthToken: string;
    maNganHang: string;
    soTaiKhoan: string;
    tenChuTaiKhoan: string;
  },
) {
  return request<BankAccountDto>('/api/account/bank', input, 'PUT');
}

export function getWebhookConfig(request: RequestFn) {
  return request<WebhookConfigDto>('/api/account/webhook');
}

export function connectWebhook(request: RequestFn, reAuthToken: string) {
  return request<WebhookConnectDto>('/api/account/webhook/connect', { reAuthToken });
}

export function disconnectWebhook(request: RequestFn, reAuthToken: string) {
  return request<{ daKetNoi: boolean }>('/api/account/webhook/disconnect', { reAuthToken });
}

export function listNhaTro(request: RequestFn) {
  return request<{ danhSach: NhaTroDto[] }>('/api/nha-tro');
}

export function getNhaTro(request: RequestFn, maNhaTro: number) {
  return request<NhaTroDto>(`/api/nha-tro/${maNhaTro}`);
}

export function createNhaTro(
  request: RequestFn,
  input: {
    tenNhaTro: string;
    diaChi: string;
    ngayLapPhieu: number;
    soNgayHanThanhToan: number;
  },
) {
  return request<NhaTroDto>('/api/nha-tro', input);
}

export function updateNhaTro(
  request: RequestFn,
  maNhaTro: number,
  input: Partial<{
    tenNhaTro: string;
    diaChi: string;
    ngayLapPhieu: number;
    soNgayHanThanhToan: number;
  }>,
) {
  return request<NhaTroDto>(`/api/nha-tro/${maNhaTro}`, input, 'PATCH');
}

export function deleteNhaTro(request: RequestFn, maNhaTro: number) {
  return request<{ ok: boolean; maNhaTro: number }>(`/api/nha-tro/${maNhaTro}`, undefined, 'DELETE');
}

export function listPhong(
  request: RequestFn,
  maNhaTro: number,
  filters?: { trangThai?: TrangThaiPhong; khuDay?: string; tuKhoa?: string },
) {
  const params = new URLSearchParams();
  if (filters?.trangThai) params.set('trangThai', filters.trangThai);
  if (filters?.khuDay) params.set('khuDay', filters.khuDay);
  if (filters?.tuKhoa?.trim()) params.set('tuKhoa', filters.tuKhoa.trim());
  const qs = params.toString();
  return request<PhongListResponse>(`/api/nha-tro/${maNhaTro}/phong${qs ? `?${qs}` : ''}`);
}

export function createPhong(
  request: RequestFn,
  maNhaTro: number,
  input: {
    tenPhong: string;
    khuDay?: string | null;
    dienTich?: number | null;
    soNguoiToiDa: number;
    giaThueNiemYet: number;
    ghiChu?: string | null;
    soLuong: number;
  },
) {
  return request<{ soLuongDaTao: number; danhSachPhong: PhongDto[] }>(
    `/api/nha-tro/${maNhaTro}/phong`,
    input,
  );
}

export function getPhongDetail(request: RequestFn, maPhong: number) {
  return request<PhongDetailDto>(`/api/phong/${maPhong}`);
}

export function updatePhong(
  request: RequestFn,
  maPhong: number,
  input: Partial<{
    tenPhong: string;
    khuDay: string | null;
    dienTich: number | null;
    soNguoiToiDa: number;
    giaThueNiemYet: number;
    ghiChu: string | null;
  }>,
) {
  return request<PhongDto>(`/api/phong/${maPhong}`, input, 'PATCH');
}

export function giuChoPhong(
  request: RequestFn,
  maPhong: number,
  ghiChuGiuCho: string | null,
) {
  return request<PhongDto>(`/api/phong/${maPhong}/giu-cho`, { ghiChuGiuCho });
}

export function boGiuChoPhong(request: RequestFn, maPhong: number) {
  return request<PhongDto>(`/api/phong/${maPhong}/bo-giu-cho`, {});
}

export function tamNgungPhong(request: RequestFn, maPhong: number) {
  return request<PhongDto>(`/api/phong/${maPhong}/tam-ngung`, {});
}

export function moLaiPhong(request: RequestFn, maPhong: number) {
  return request<PhongDto>(`/api/phong/${maPhong}/mo-lai`, {});
}

export function listDichVu(
  request: RequestFn,
  maNhaTro: number,
  trangThai?: TrangThaiDichVu,
) {
  const qs = trangThai ? `?trangThai=${encodeURIComponent(trangThai)}` : '';
  return request<{ danhSach: DichVuDto[] }>(`/api/nha-tro/${maNhaTro}/dich-vu${qs}`);
}

export function createDichVu(
  request: RequestFn,
  maNhaTro: number,
  input: {
    tenDichVu: string;
    loaiDichVu: LoaiDichVu;
    cachTinh: CachTinhDichVu;
    donViTinh: string;
    donGia: number;
  },
) {
  return request<DichVuDto>(`/api/nha-tro/${maNhaTro}/dich-vu`, input);
}

export function updateDonGia(request: RequestFn, maDichVu: number, donGia: number) {
  return request<DichVuDto>(`/api/dich-vu/${maDichVu}/don-gia`, { donGia }, 'PATCH');
}

export function ngungDichVu(request: RequestFn, maDichVu: number) {
  return request<DichVuDto>(`/api/dich-vu/${maDichVu}/ngung`, {});
}
