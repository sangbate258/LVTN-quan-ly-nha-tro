export enum TrangThaiPhong {
  TRONG = 'TRONG',
  DA_GIU_CHO = 'DA_GIU_CHO',
  DANG_THUE = 'DANG_THUE',
  TAM_NGUNG = 'TAM_NGUNG',
}

export enum LoaiDichVu {
  DIEN = 'DIEN',
  NUOC = 'NUOC',
  KHAC = 'KHAC',
}

export enum CachTinhDichVu {
  THEO_CHI_SO = 'THEO_CHI_SO',
  THEO_SO_SUAT = 'THEO_SO_SUAT',
  CO_DINH_THANG = 'CO_DINH_THANG',
}

export enum TrangThaiDichVu {
  DANG_DUNG = 'DANG_DUNG',
  NGUNG = 'NGUNG',
}

export const NHA_TRO_CONFIG = {
  NGAY_LAP_PHIEU_MIN: 1,
  NGAY_LAP_PHIEU_MAX: 28,
  SO_NGAY_HAN_THANH_TOAN_MAC_DINH: 5,
} as const;

export interface VietQrBank {
  readonly bin: string;
  readonly code: string;
  readonly shortName: string;
  readonly name: string;
}

export const VIETQR_BANKS: readonly VietQrBank[] = [
  { bin: '970436', code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam' },
  { bin: '970418', code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  { bin: '970415', code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam' },
  { bin: '970405', code: 'VBA', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam' },
  { bin: '970407', code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam' },
  { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'Ngân hàng TMCP Quân đội' },
  { bin: '970416', code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu' },
  { bin: '970432', code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', code: 'TPB', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong' },
  { bin: '970403', code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970441', code: 'VIB', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam' },
  { bin: '970437', code: 'HDB', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh' },
  { bin: '970443', code: 'SHB', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội' },
  { bin: '970448', code: 'OCB', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông' },
  { bin: '970426', code: 'MSB', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam' },
  { bin: '970440', code: 'SEAB', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á' },
  { bin: '970449', code: 'LPB', shortName: 'LPBank', name: 'Ngân hàng TMCP Lộc Phát Việt Nam' },
  { bin: '970431', code: 'EIB', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam' },
  { bin: '970428', code: 'NAB', shortName: 'Nam A Bank', name: 'Ngân hàng TMCP Nam Á' },
  { bin: '970409', code: 'BAB', shortName: 'Bac A Bank', name: 'Ngân hàng TMCP Bắc Á' },
  { bin: '970425', code: 'ABB', shortName: 'ABBANK', name: 'Ngân hàng TMCP An Bình' },
  { bin: '970433', code: 'VIETBANK', shortName: 'VietBank', name: 'Ngân hàng TMCP Việt Nam Thương Tín' },
  { bin: '970454', code: 'VCCB', shortName: 'BVBank', name: 'Ngân hàng TMCP Bản Việt' },
  { bin: '970452', code: 'KLB', shortName: 'KienLongBank', name: 'Ngân hàng TMCP Kiên Long' },
  { bin: '970430', code: 'PGB', shortName: 'PGBank', name: 'Ngân hàng TMCP Thịnh vượng và Phát triển' },
  { bin: '970412', code: 'PVCB', shortName: 'PVcomBank', name: 'Ngân hàng TMCP Đại Chúng Việt Nam' },
  { bin: '970419', code: 'NCB', shortName: 'NCB', name: 'Ngân hàng TMCP Quốc Dân' },
  { bin: '970427', code: 'VAB', shortName: 'VietABank', name: 'Ngân hàng TMCP Việt Á' },
  { bin: '970400', code: 'SGICB', shortName: 'SaigonBank', name: 'Ngân hàng TMCP Sài Gòn Công Thương' },
  { bin: '970438', code: 'BVB', shortName: 'BaoVietBank', name: 'Ngân hàng TMCP Bảo Việt' },
  { bin: '970424', code: 'SHBVN', shortName: 'Shinhan Bank', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam' },
  { bin: '970457', code: 'WVN', shortName: 'Woori Bank', name: 'Ngân hàng TNHH MTV Woori Việt Nam' },
  { bin: '546034', code: 'CAKE', shortName: 'CAKE by VPBank', name: 'Ngân hàng số CAKE by VPBank' },
  { bin: '963388', code: 'TIMO', shortName: 'Timo', name: 'Ngân hàng số Timo by Ban Viet Bank' },
  { bin: '970446', code: 'COOPBANK', shortName: 'Co-opBank', name: 'Ngân hàng Hợp tác xã Việt Nam' },
] as const;

const VIETQR_BANK_BY_BIN = new Map<string, VietQrBank>(
  VIETQR_BANKS.map((bank) => [bank.bin, bank]),
);

export function findVietQrBankByBin(bin: string): VietQrBank | undefined {
  return VIETQR_BANK_BY_BIN.get(bin);
}

export function isValidVietQrBankBin(bin: string): boolean {
  return VIETQR_BANK_BY_BIN.has(bin);
}

export function taoTenPhong(tenGoc: string, soLuong: number): string[] {
  const trimmed = tenGoc.trim();
  if (soLuong === 1) return [trimmed || '1'];

  const cumSo = trimmed.match(/[0-9]+$/)?.[0];
  if (!cumSo) {
    const laMaDay = /^[A-Za-z]+$/.test(trimmed);
    const coPhanTachCuoi = /[-_/.\s]$/.test(trimmed);
    const tienTo = !trimmed || laMaDay || coPhanTachCuoi ? trimmed : `${trimmed} `;
    return Array.from({ length: soLuong }, (_, i) => `${tienTo}${i + 1}`);
  }

  const tienTo = trimmed.slice(0, -cumSo.length);
  const giaTri = BigInt(cumSo);
  const batDau = giaTri === 0n ? 1n : giaTri;
  const doDai = giaTri === 0n && tienTo ? cumSo.length + 1 : cumSo.length;

  return Array.from({ length: soLuong }, (_, i) => {
    const soPhong = String(batDau + BigInt(i)).padStart(doDai, '0');
    return `${tienTo}${soPhong}`;
  });
}

/** Hiển thị tên phòng tự nhiên, tránh lặp 'Phòng Phòng 1' khi tên đã bắt đầu bằng 'Phòng'. */
export function formatTenPhongDisplay(tenPhong: string, capitalize = true): string {
  const norm = tenPhong.trim().normalize('NFC');
  if (!norm) return capitalize ? 'Phòng' : 'phòng';
  if (/^phòng(?:\s|$|\d)/i.test(norm)) {
    const rest = norm.slice(5);
    return capitalize ? `Phòng${rest}` : `phòng${rest}`;
  }
  return capitalize ? `Phòng ${norm}` : `phòng ${norm}`;
}