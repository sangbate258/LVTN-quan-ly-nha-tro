import {
  BILLING_CONFIG,
  CachTinhDichVu,
  HinhThucThanhToan,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiDoiChieu,
  TrangThaiDuyet,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  type VietQrBank,
} from '@lvtn/shared';

import { todayIsoLocal, type NhatKyThayDoiDto } from './contract-api';
import { formatVnd, type RequestFn, type StatusMeta } from './property-api';
import { STATUS_TONES } from './theme';

export interface ChiSoRowDto {
  maChiSo: number;
  maPhong: number;
  maHopDong: number | null;
  loaiGhiNhan: LoaiGhiNhanChiSo;
  kyThang: string | null;
  ngayGhi: string;
  chiSoDien: number | null;
  chiSoNuoc: number | null;
  hinhAnhDien: string[];
  hinhAnhNuoc: string[];
  trangThai?: TrangThaiDuyet;
  maNguoiGui?: number | null;
  tenNguoiGui?: string | null;
  lyDoTuChoi?: string | null;
  thoiDiemDuyet?: string | null;
  coTheSua: boolean;
}

export interface ChiSoListItemDto {
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  maHopDong: number | null;
  nguoiDungTen: string | null;
  canDien: boolean;
  canNuoc: boolean;
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  daChot: boolean;
  banGhi: ChiSoRowDto | null;
}

export interface ChiSoListResponse {
  kyThang: string;
  soChoDuyet?: number;
  danhSach: ChiSoListItemDto[];
}

export interface ChiSoDetailDto extends ChiSoRowDto {
  tenPhong: string;
  tenNhaTro: string;
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  nhatKyThayDoi: NhatKyThayDoiDto[];
}

export interface ChiSoHistoryItemDto extends ChiSoRowDto {
  chiSoDienTruoc: number | null;
  chiSoNuocTruoc: number | null;
  tieuThuDien: number | null;
  tieuThuNuoc: number | null;
}

export interface PhieuSummaryDto {
  maPhieu: number;
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  maNhaTro: number;
  tenNhaTro: string;
  nguoiDungTen: string | null;
  coTaiKhoanNhanNhacNo: boolean;
  loaiPhieu: LoaiPhieu;
  kyThang: string;
  trangThai: TrangThaiPhieuBaoPhi;
  ngayPhatHanh: string | null;
  hanThanhToan: string | null;
  ghiChu: string | null;
  maThamChieu: string;
  tongTien: number;
  soDaTra: number;
  soConThieu: number;
  soTienDu: number;
  daQuaHan: boolean;
  thieuChiSo: boolean;
  khoanThieuChiSo: string[];
  daDieuChinh: boolean;
  coTheSuaDaPhatHanh: boolean;
}

export interface HopDongChuaCoPhieuDto {
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  nguoiDungTen: string | null;
}

export interface KyTruocConSotDto {
  kyThang: string;
  soChuaLap: number;
  soNhap: number;
  tongCanXuLy: number;
}

export interface PhieuListResponse {
  kyThang: string;
  danhSach: PhieuSummaryDto[];
  hopDongChuaCoPhieu: HopDongChuaCoPhieuDto[];
  kyTruocConSot?: KyTruocConSotDto[];
}

export interface HopDongPhieuListResponse {
  kyThangHienTai: string;
  coTheLapPhieuKyHienTai: boolean;
  canChotChiSo: boolean;
  danhSach: PhieuSummaryDto[];
}

export interface ChiTietPhieuDto {
  maChiTiet: number;
  maDichVu: number | null;
  maSuCo: number | null;
  maChiSo: number | null;
  chiSoCu: number | null;
  chiSoMoi: number | null;
  loaiKhoan: LoaiKhoan;
  cachTinh: CachTinhDichVu | null;
  loaiDichVu: LoaiDichVu | null;
  donViTinh: string | null;
  noiDung: string;
  soLuong: number;
  donGia: number;
  soTien: number;
  lyDoDieuChinh: string | null;
  thieuChiSo: boolean;
  hinhAnhCongTo: string[];
}

export interface ThanhToanDto {
  maThanhToan: number;
  maPhieu?: number;
  hinhThuc: HinhThucThanhToan;
  soTien: number;
  trangThai: TrangThaiThanhToan;
  thoiDiemTao: string;
  hinhAnhChungTu: string | null;
  tenNguoiTra: string | null;
  lyDoTuChoi: string | null;
  thoiDiemXacNhan: string | null;
  ghiChu: string | null;
}

export interface ThongTinChuyenKhoanDto {
  maNganHang: string;
  tenNganHang: string;
  soTaiKhoan: string;
  tenChuTaiKhoan: string;
}

export interface PhieuDetailDto extends PhieuSummaryDto {
  vaiTroXem: 'CHU_TRO' | 'KHACH_THUE';
  ngayBatDauHopDong: string;
  dichVuCongToKySau?: string[];
  lanNhacNoGanNhat?: string | null;
  thongTinChuyenKhoan?: ThongTinChuyenKhoanDto | null;
  chiTietPhieu: ChiTietPhieuDto[];
  thanhToan: ThanhToanDto[];
  nhatKyThayDoi: NhatKyThayDoiDto[];
}

export interface PendingTransferReportDto extends ThanhToanDto {
  maPhieu: number;
  maThamChieu: string;
  kyThang: string;
  trangThaiPhieu: TrangThaiPhieuBaoPhi;
  tenPhong: string;
  khuDay: string;
  nguoiDungTen: string | null;
  tongTienPhieu: number;
  soDaTraPhieu: number;
  soConThieuPhieu: number;
}

export interface BankTransactionDto {
  maGiaoDich: number;
  maGiaoDichNganHang: string;
  soTien: number;
  thoiDiemGiaoDich: string;
  noiDungChuyenKhoan: string;
  maThamChieuGoiY: string | null;
  trangThaiDoiChieu: TrangThaiDoiChieu;
  lyDo: string | null;
  maThanhToan: number | null;
  thanhToanLienKet: {
    maThanhToan: number;
    maPhieu: number;
    maThamChieu: string;
    soTien: number;
    kyThang: string;
    tenPhong: string;
    tenNhaTro: string;
  } | null;
}

export interface BankTxListResponse {
  demTrangThai: {
    CAN_DOI_CHIEU: number;
    DA_KHOP: number;
    KHONG_GHI_NHAN: number;
  };
  danhSach: BankTransactionDto[];
}

export interface ReconcileSuggestionsDto {
  giaoDich: {
    maGiaoDich: number;
    maGiaoDichNganHang: string;
    soTien: number;
    thoiDiemGiaoDich: string;
    noiDungChuyenKhoan: string;
    lyDo: string | null;
  };
  thanhToanHopLe: {
    maThanhToan: number;
    maPhieu: number;
    maThamChieu: string;
    soTien: number;
    thoiDiemXacNhan: string | null;
    tenNguoiTra: string | null;
    kyThang: string;
    tenPhong: string;
    tenNhaTro: string;
    khopGoiY: boolean;
  }[];
  phieuHopLe: {
    maPhieu: number;
    maThamChieu: string;
    kyThang: string;
    tenPhong: string;
    tenNhaTro: string;
    nguoiDungTen: string | null;
    tongTien: number;
    soDaTra: number;
    soConThieu: number;
    khopMaThamChieu: boolean;
  }[];
}

export interface CongNoItemDto {
  maPhieu: number;
  maHopDong: number;
  maPhong: number;
  tenPhong: string;
  khuDay: string;
  nguoiDungTen: string | null;
  coTaiKhoanNhanNhacNo: boolean;
  kyThang: string;
  loaiPhieu: LoaiPhieu;
  maThamChieu: string;
  ngayPhatHanh: string | null;
  hanThanhToan: string | null;
  tongTien: number;
  soDaTra: number;
  soConThieu: number;
  daQuaHan: boolean;
  lanNhacNoGanNhat?: string | null;
}

export interface CongNoResponse {
  tongCongNo: number;
  soPhieuConNo: number;
  soPhieuQuaHan: number;
  tongQuaHan: number;
  danhSach: CongNoItemDto[];
}

export { BILLING_CONFIG, formatVnd };

export function currentKyThangVN(): string {
  return todayIsoLocal().slice(0, 7);
}

export type InvoicePollChange =
  | { kind: 'paid_full' }
  | { kind: 'adjusted_settled' }
  | { kind: 'partial_payment'; receivedAmount: number }
  | { kind: 'amount_changed' }
  | { kind: 'unchanged' };

export function classifyInvoicePollChange(
  prev: { tongTien: number; soDaTra: number; soConThieu: number },
  next: { tongTien: number; soDaTra: number; soConThieu: number },
): InvoicePollChange {
  if (prev.soConThieu > 0 && next.soConThieu <= 0) {
    return next.soDaTra > prev.soDaTra ? { kind: 'paid_full' } : { kind: 'adjusted_settled' };
  }
  if (next.soConThieu > 0 && next.soDaTra > prev.soDaTra) {
    return { kind: 'partial_payment', receivedAmount: next.soDaTra - prev.soDaTra };
  }
  if (next.soConThieu !== prev.soConThieu) {
    return { kind: 'amount_changed' };
  }
  return { kind: 'unchanged' };
}

export function shiftKyThang(kyThang: string, delta: number): string {
  const [y, m] = kyThang.split('-').map(Number);
  const total = (y ?? 2026) * 12 + ((m ?? 1) - 1) + delta;
  const nextY = Math.floor(total / 12);
  const nextM = (((total % 12) + 12) % 12) + 1;
  return `${nextY}-${String(nextM).padStart(2, '0')}`;
}

export function formatKyThangVi(kyThang: string): string {
  const [y, m] = kyThang.split('-');
  if (!y || !m) return kyThang;
  return `Tháng ${m}/${y}`;
}

export function parseSignedInt(raw: string): number | null {
  const cleaned = raw.trim().replace(/[.,\sđ₫]/gi, '');
  if (!/^-?\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isSafeInteger(num)) return null;
  return num === 0 ? 0 : num;
}

export function getPhieuStatusMeta(invoice: {
  trangThai: TrangThaiPhieuBaoPhi;
  soConThieu: number;
  soTienDu: number;
  daQuaHan: boolean;
  thieuChiSo: boolean;
  loaiPhieu: LoaiPhieu;
  tongTien: number;
}): StatusMeta {
  if (invoice.trangThai === TrangThaiPhieuBaoPhi.NHAP) {
    if (invoice.thieuChiSo) {
      return {
        label: 'Nháp (thiếu chỉ số)',
        ...STATUS_TONES.warning,
      };
    }
    return {
      label: 'Nháp',
      ...STATUS_TONES.neutral,
    };
  }
  if (invoice.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
    return {
      label: 'Đã chuyển thanh lý',
      ...STATUS_TONES.neutral,
    };
  }
  if (invoice.trangThai === TrangThaiPhieuBaoPhi.DA_BO) {
    return {
      label: 'Đã bỏ',
      ...STATUS_TONES.neutral,
    };
  }
  if (invoice.loaiPhieu === LoaiPhieu.THANH_LY && invoice.tongTien <= 0) {
    if (invoice.tongTien < 0 || invoice.soTienDu > 0) {
      return {
        label: invoice.tongTien < 0 ? 'Đã tất toán · Cần hoàn cọc' : 'Đã tất toán · Cần hoàn tiền',
        ...STATUS_TONES.info,
      };
    }
    return {
      label: 'Đã tất toán',
      ...STATUS_TONES.success,
    };
  }
  if (invoice.soTienDu > 0) {
    return {
      label: 'Dư – cần hoàn',
      ...STATUS_TONES.info,
    };
  }
  if (invoice.soConThieu === 0) {
    return {
      label: 'Đã thanh toán đủ',
      ...STATUS_TONES.success,
    };
  }
  if (invoice.daQuaHan) {
    return {
      label: 'Quá hạn thanh toán',
      ...STATUS_TONES.error,
    };
  }
  return {
    label: 'Chờ thanh toán',
    ...STATUS_TONES.warning,
  };
}

export function isLiquidationRefundInvoice(inv: {
  loaiPhieu: LoaiPhieu;
  tongTien: number;
  soTienDu?: number;
}): boolean {
  return (
    inv.loaiPhieu === LoaiPhieu.THANH_LY &&
    inv.tongTien <= 0 &&
    (inv.tongTien < 0 || (inv.soTienDu ?? 0) > 0)
  );
}

export function isLiquidationZeroSettlement(inv: {
  loaiPhieu: LoaiPhieu;
  tongTien: number;
  soTienDu?: number;
}): boolean {
  return inv.loaiPhieu === LoaiPhieu.THANH_LY && inv.tongTien === 0 && (inv.soTienDu ?? 0) === 0;
}

export function getInvoiceRefundAmount(inv: {
  loaiPhieu: LoaiPhieu;
  tongTien: number;
  soTienDu: number;
}): number {
  if (isLiquidationRefundInvoice(inv)) {
    return inv.soTienDu > 0 ? inv.soTienDu : Math.abs(inv.tongTien);
  }
  return Math.max(0, inv.soTienDu);
}

export function getPaymentStatusMeta(trangThai: TrangThaiThanhToan): StatusMeta {
  if (trangThai === TrangThaiThanhToan.DA_XAC_NHAN) {
    return {
      label: 'Đã xác nhận',
      ...STATUS_TONES.success,
    };
  }
  if (trangThai === TrangThaiThanhToan.TU_CHOI) {
    return {
      label: 'Từ chối',
      ...STATUS_TONES.error,
    };
  }
  return {
    label: 'Chờ xác nhận',
    ...STATUS_TONES.warning,
  };
}

export function getDoiChieuStatusMeta(trangThai: TrangThaiDoiChieu): StatusMeta {
  if (trangThai === TrangThaiDoiChieu.DA_KHOP) {
    return {
      label: 'Đã thanh toán',
      ...STATUS_TONES.success,
    };
  }
  if (trangThai === TrangThaiDoiChieu.CAN_DOI_CHIEU) {
    return {
      label: 'Cần đối chiếu',
      ...STATUS_TONES.error,
    };
  }
  return {
    label: 'Không ghi nhận',
    ...STATUS_TONES.neutral,
  };
}

export function listChiSo(request: RequestFn, maNhaTro: number, kyThang: string) {
  return request<ChiSoListResponse>(
    `/api/nha-tro/${maNhaTro}/chi-so?kyThang=${encodeURIComponent(kyThang)}`,
  );
}

export function listChiSoByPhong(request: RequestFn, maPhong: number) {
  return request<{ danhSach: ChiSoHistoryItemDto[] }>(`/api/phong/${maPhong}/chi-so`);
}

export function listChiSoByHopDong(request: RequestFn, maHopDong: number) {
  return request<{ danhSach: ChiSoHistoryItemDto[] }>(`/api/hop-dong/${maHopDong}/chi-so`);
}

export function createChiSo(
  request: RequestFn,
  maPhong: number,
  body: {
    kyThang: string;
    ngayGhi?: string;
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  },
) {
  return request<ChiSoRowDto>(`/api/phong/${maPhong}/chi-so`, body);
}

export function getChiSoDetail(request: RequestFn, maChiSo: number) {
  return request<ChiSoDetailDto>(`/api/chi-so/${maChiSo}`);
}

export function updateChiSo(
  request: RequestFn,
  maChiSo: number,
  body: {
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
    lyDo?: string | null;
  },
) {
  return request<ChiSoRowDto>(`/api/chi-so/${maChiSo}`, body, 'PATCH');
}

export function submitTenantChiSo(
  request: RequestFn,
  maHopDong: number,
  body: {
    kyThang?: string;
    ngayGhi?: string;
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  },
) {
  return request<ChiSoRowDto>(`/api/hop-dong/${maHopDong}/chi-so`, body);
}

export function approveChiSo(
  request: RequestFn,
  maChiSo: number,
  body: {
    chiSoDien?: number | null;
    chiSoNuoc?: number | null;
    hinhAnhDien?: string[];
    hinhAnhNuoc?: string[];
  } = {},
) {
  return request<ChiSoRowDto>(`/api/chi-so/${maChiSo}/duyet`, body);
}

export function rejectChiSo(request: RequestFn, maChiSo: number, lyDoTuChoi: string) {
  return request<ChiSoRowDto>(`/api/chi-so/${maChiSo}/tu-choi`, { lyDoTuChoi });
}

export function listPhieuByNhaTro(
  request: RequestFn,
  maNhaTro: number,
  params: {
    kyThang?: string;
    trangThai?: TrangThaiPhieuBaoPhi;
    loaiPhieu?: LoaiPhieu;
  },
) {
  const qs = new URLSearchParams();
  if (params.kyThang) qs.set('kyThang', params.kyThang);
  if (params.trangThai) qs.set('trangThai', params.trangThai);
  if (params.loaiPhieu) qs.set('loaiPhieu', params.loaiPhieu);
  const str = qs.toString();
  return request<PhieuListResponse>(
    `/api/nha-tro/${maNhaTro}/phieu-bao-phi${str ? `?${str}` : ''}`,
  );
}

export function listPhieuByHopDong(request: RequestFn, maHopDong: number) {
  return request<HopDongPhieuListResponse>(`/api/hop-dong/${maHopDong}/phieu-bao-phi`);
}

export function createManualPhieu(request: RequestFn, maHopDong: number, kyThang: string) {
  return request<PhieuDetailDto>(`/api/hop-dong/${maHopDong}/phieu-bao-phi`, { kyThang });
}

export function getPhieuDetail(request: RequestFn, maPhieu: number) {
  return request<PhieuDetailDto>(`/api/phieu-bao-phi/${maPhieu}`);
}

export function updateDraftPhieu(
  request: RequestFn,
  maPhieu: number,
  body: {
    ghiChu?: string | null;
    dichVuCapNhat?: { maChiTiet: number; soTien: number; lyDoDieuChinh?: string | null }[];
    dieuChinhThem?: { noiDung: string; soTien: number; lyDoDieuChinh: string }[];
    dieuChinhCapNhat?: {
      maChiTiet: number;
      noiDung?: string;
      soTien?: number;
      lyDoDieuChinh?: string;
    }[];
    dieuChinhXoa?: number[];
  },
) {
  return request<PhieuDetailDto>(`/api/phieu-bao-phi/${maPhieu}/nhap`, body, 'PATCH');
}

export function deleteDraftPhieu(request: RequestFn, maPhieu: number) {
  return request<{ ok: boolean; maPhieu: number }>(
    `/api/phieu-bao-phi/${maPhieu}`,
    undefined,
    'DELETE',
  );
}

export function publishPhieu(request: RequestFn, maPhieu: number) {
  return request<PhieuDetailDto>(`/api/phieu-bao-phi/${maPhieu}/phat-hanh`, {});
}

export function adjustIssuedPhieu(
  request: RequestFn,
  maPhieu: number,
  body: {
    lyDo: string;
    ghiChu?: string | null;
    capNhatDong?: { maChiTiet: number; soTien: number; lyDoDieuChinh?: string | null }[];
    dieuChinhThem?: { noiDung: string; soTien: number; lyDoDieuChinh: string }[];
    dieuChinhXoa?: number[];
  },
) {
  return request<PhieuDetailDto>(`/api/phieu-bao-phi/${maPhieu}/dieu-chinh`, body, 'PATCH');
}

export function recordCashPayment(
  request: RequestFn,
  maPhieu: number,
  body: {
    soTien: number;
    tenNguoiTra?: string | null;
    ghiChu?: string | null;
  },
) {
  return request<ThanhToanDto>(`/api/phieu-bao-phi/${maPhieu}/thu-tien-mat`, body);
}

export function sendDebtReminder(request: RequestFn, maPhieu: number) {
  return request<{
    ok: boolean;
    maThongBao: number | null;
    soNguoiNhan: number;
    thoiDiemGui?: string;
  }>(`/api/phieu-bao-phi/${maPhieu}/nhac-thanh-toan`, {});
}

export function confirmTransferReport(
  request: RequestFn,
  maThanhToan: number,
  body: { ghiChu?: string | null },
) {
  return request<ThanhToanDto>(`/api/thanh-toan/${maThanhToan}/xac-nhan`, body);
}

export function rejectTransferReport(
  request: RequestFn,
  maThanhToan: number,
  lyDoTuChoi: string,
) {
  return request<ThanhToanDto>(`/api/thanh-toan/${maThanhToan}/tu-choi`, { lyDoTuChoi });
}

export function listPendingTransferReports(request: RequestFn, maNhaTro: number) {
  return request<{ danhSach: PendingTransferReportDto[] }>(
    `/api/nha-tro/${maNhaTro}/bao-chuyen-khoan-cho-duyet`,
  );
}

export function listBankTransactions(request: RequestFn, trangThai?: TrangThaiDoiChieu) {
  const qs = trangThai ? `?trangThai=${encodeURIComponent(trangThai)}` : '';
  return request<BankTxListResponse>(`/api/giao-dich-ngan-hang${qs}`);
}

export function getReconcileSuggestions(request: RequestFn, maGiaoDich: number) {
  return request<ReconcileSuggestionsDto>(`/api/giao-dich-ngan-hang/${maGiaoDich}/goi-y`);
}

export function reconcileBankTransaction(
  request: RequestFn,
  maGiaoDich: number,
  body:
    | { huongXuLy: 'KHONG_GHI_NHAN'; lyDo: string }
    | { huongXuLy: 'KHOP_DA_XAC_NHAN'; maThanhToan: number }
    | { huongXuLy: 'XAC_NHAN_VAO_PHIEU'; maPhieu: number },
) {
  return request<{
    maGiaoDich: number;
    trangThaiDoiChieu: TrangThaiDoiChieu;
    maThanhToan: number | null;
    lyDo: string | null;
  }>(`/api/giao-dich-ngan-hang/${maGiaoDich}/doi-chieu`, body);
}

export interface VietQrDto {
  maPhieu: number;
  maThamChieu: string;
  noiDungChuyenKhoan: string;
  tongTien: number;
  soDaTra: number;
  soConThieu: number;
  maNganHang: string;
  nganHang: VietQrBank | null;
  soTaiKhoan: string;
  tenChuTaiKhoan: string;
  qrUrl: string;
}

export function listPhieuKhachThue(request: RequestFn) {
  return request<{ danhSach: PhieuSummaryDto[] }>('/api/khach-thue/phieu-bao-phi');
}

export function getPhieuVietQr(request: RequestFn, maPhieu: number) {
  return request<VietQrDto>(`/api/phieu-bao-phi/${maPhieu}/vietqr`);
}

export function reportTransferProof(
  request: RequestFn,
  maPhieu: number,
  body: {
    soTien: number;
    hinhAnhChungTu: string;
    ghiChu?: string | null;
  },
) {
  return request<ThanhToanDto>(`/api/phieu-bao-phi/${maPhieu}/bao-chuyen-khoan`, body);
}

export function listCongNo(request: RequestFn, maNhaTro: number) {
  return request<CongNoResponse>(`/api/nha-tro/${maNhaTro}/cong-no`);
}

export interface BatchChiSoResult {
  ok: boolean;
  kyThang: string;
  soTaoMoi: number;
  soCapNhat: number;
  tongDaLuu: number;
}

export function upsertChiSoBatch(
  request: RequestFn,
  maNhaTro: number,
  body: {
    kyThang: string;
    ngayGhi?: string;
    lyDo?: string | null;
    danhSach: { maPhong: number; chiSoDien?: number | null; chiSoNuoc?: number | null }[];
  },
) {
  return request<BatchChiSoResult>(`/api/nha-tro/${maNhaTro}/chi-so/hang-loat`, body);
}

export interface BatchCreatePhieuResult {
  ok: boolean;
  kyThang: string;
  soDaTao: number;
  maPhieuList: number[];
  boQua: { maHopDong: number; tenPhong: string; lyDo: string }[];
}

export function createPhieuBatch(
  request: RequestFn,
  maNhaTro: number,
  body: { kyThang: string; maHopDongList?: number[] },
) {
  return request<BatchCreatePhieuResult>(`/api/nha-tro/${maNhaTro}/phieu-bao-phi/lap-hang-loat`, body);
}

export interface BatchPublishPhieuResult {
  ok: boolean;
  kyThang: string;
  soDaPhatHanh: number;
  tongTienPhatHanh: number;
  daPhatHanh: { maPhieu: number; tenPhong: string; tongTien: number }[];
  boQua: { maPhieu: number; tenPhong: string; code: string; lyDo: string }[];
}

export function publishPhieuBatch(
  request: RequestFn,
  maNhaTro: number,
  body: { kyThang: string; maPhieuList?: number[] },
) {
  return request<BatchPublishPhieuResult>(
    `/api/nha-tro/${maNhaTro}/phieu-bao-phi/phat-hanh-hang-loat`,
    body,
  );
}

export interface BatchRemindResult {
  ok: boolean;
  soPhieuDaNhac: number;
  soNguoiNhan: number;
  maPhieuDaNhac: number[];
  thoiDiemGui: string;
}

export function sendDebtReminderBatch(
  request: RequestFn,
  maNhaTro: number,
  maPhieuList?: number[],
) {
  return request<BatchRemindResult>(
    `/api/nha-tro/${maNhaTro}/cong-no/nhac-hang-loat`,
    maPhieuList ? { maPhieuList } : {},
  );
}
