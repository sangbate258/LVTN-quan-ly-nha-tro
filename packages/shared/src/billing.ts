export enum LoaiPhieu {
  DINH_KY = 'DINH_KY',
  THANH_LY = 'THANH_LY',
}

export enum TrangThaiPhieuBaoPhi {
  NHAP = 'NHAP',
  DA_PHAT_HANH = 'DA_PHAT_HANH',
  DA_CHUYEN_THANH_LY = 'DA_CHUYEN_THANH_LY',
  DA_BO = 'DA_BO',
}

export enum LoaiKhoan {
  TIEN_PHONG = 'TIEN_PHONG',
  DICH_VU = 'DICH_VU',
  SU_CO = 'SU_CO',
  CONG_NO_CU = 'CONG_NO_CU',
  KHAU_TRU_COC = 'KHAU_TRU_COC',
  DIEU_CHINH = 'DIEU_CHINH',
}

export enum HinhThucThanhToan {
  CHUYEN_KHOAN = 'CHUYEN_KHOAN',
  TIEN_MAT = 'TIEN_MAT',
}

export enum TrangThaiThanhToan {
  CHO_XAC_NHAN = 'CHO_XAC_NHAN',
  DA_XAC_NHAN = 'DA_XAC_NHAN',
  TU_CHOI = 'TU_CHOI',
}

export enum TrangThaiDoiChieu {
  DA_KHOP = 'DA_KHOP',
  CAN_DOI_CHIEU = 'CAN_DOI_CHIEU',
  KHONG_GHI_NHAN = 'KHONG_GHI_NHAN',
}

export enum TrangThaiSuCo {
  MOI = 'MOI',
  DANG_XU_LY = 'DANG_XU_LY',
  HOAN_TAT = 'HOAN_TAT',
  DA_HUY = 'DA_HUY',
}

export enum BenChiuChiPhi {
  CHU_TRO = 'CHU_TRO',
  KHACH_THUE = 'KHACH_THUE',
}

export const BILLING_CONFIG = {
  KY_THANG_REGEX: /^\d{4}-(0[1-9]|1[0-2])$/,
  LY_DO_MAX_LENGTH: 255,
  GHI_CHU_MAX_LENGTH: 255,
  NOI_DUNG_MAX_LENGTH: 255,
  METER_MAX_IMAGES: 5,
  EXISTING_DEBT_LABEL: 'Công nợ tồn trước khi dùng ứng dụng',
} as const;

export function formatMaThamChieu(maPhieu: number): string {
  return `PBP${String(maPhieu).padStart(6, '0')}`;
}

export function extractAllMaPhieuFromContent(noiDung: string): number[] {
  const regex = /(?:^|[^A-Z0-9])PBP0*(\d+)(?=$|[^0-9])/gi;
  const seen = new Set<number>();
  const result: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(noiDung)) !== null) {
    if (!match[1]) continue;
    const num = Number(match[1]);
    if (Number.isSafeInteger(num) && num > 0 && !seen.has(num)) {
      seen.add(num);
      result.push(num);
    }
  }
  return result;
}

export function extractMaPhieuFromContent(noiDung: string): number | null {
  return extractAllMaPhieuFromContent(noiDung)[0] ?? null;
}

export function buildVietQrImageUrl({
  bankBin,
  accountNo,
  amount,
  addInfo,
  accountName,
  template = 'compact2',
}: {
  bankBin: string;
  accountNo: string;
  amount: number;
  addInfo: string;
  accountName: string;
  template?: 'compact2' | 'compact' | 'qr_only' | 'print';
}): string {
  const safeAmount = Math.max(0, Math.round(amount));
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo,
    accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(accountNo)}-${template}.png?${params.toString()}`;
}
