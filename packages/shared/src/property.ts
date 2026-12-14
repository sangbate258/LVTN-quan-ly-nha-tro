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

export const KHU_DAY_TANG_SEPARATOR = ' - ';
export const TANG_TRET_LABEL = 'Tầng trệt';
export const MAX_SO_DAY_KHOI_TAO_PHONG = 50;
export const MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG = 50;
export const MAX_KHOI_TAO_PHONG_NHA_TRO = 200;
export const SO_NGUOI_TOI_DA_MAC_DINH = 2;

export interface GeneratedRoomPreviewItem {
  khuDay: string;
  tenPhong: string;
}

export interface ParsedKhuDay {
  day: string;
  tang: string | null;
}

/** Tách chuỗi khuDay dạng "Dãy A - Tầng 1" thành dãy và tầng; giữ nguyên nếu không có phân cách. */
export function parseKhuDay(khuDay: string): ParsedKhuDay {
  const trimmed = khuDay.trim();
  const sepIndex = trimmed.indexOf(KHU_DAY_TANG_SEPARATOR);
  if (sepIndex === -1) {
    return { day: trimmed, tang: null };
  }
  const day = trimmed.slice(0, sepIndex).trim();
  const tang = trimmed.slice(sepIndex + KHU_DAY_TANG_SEPARATOR.length).trim();
  if (!day || !tang) {
    return { day: trimmed, tang: null };
  }
  return { day, tang };
}

/** Kiểm tra một phòng thuộc khuDay có khớp bộ lọc (lọc cả theo Dãy hoặc chính xác theo Dãy - Tầng). */
export function matchesKhuDayFilter(roomKhuDay: string, filterKhuDay: string): boolean {
  const roomTrimmed = roomKhuDay.trim();
  const filterTrimmed = filterKhuDay.trim();
  if (!filterTrimmed) return true;
  if (roomTrimmed === filterTrimmed) return true;
  return parseKhuDay(roomTrimmed).day === filterTrimmed;
}

function getFloorOrder(segment: string): number | null {
  const norm = segment.trim().toLowerCase();
  if (norm === 'tầng trệt' || norm === 'trệt') return 0;
  const match = norm.match(/^(?:tầng|lầu)\s*(\d+)$/);
  if (match?.[1]) {
    return Number(match[1]);
  }
  return null;
}

function compareZoneSegment(a: string, b: string): number {
  const ordA = getFloorOrder(a);
  const ordB = getFloorOrder(b);
  if (ordA !== null && ordB !== null) {
    if (ordA !== ordB) return ordA - ordB;
  } else if (ordA !== null) {
    return -1;
  } else if (ordB !== null) {
    return 1;
  }
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

/** Sắp xếp khuDay tự nhiên, luôn ưu tiên "Tầng trệt" trước "Tầng 1", "Tầng 2"... */
export function compareKhuDayNatural(a: string, b: string): number {
  const parsedA = parseKhuDay(a);
  const parsedB = parseKhuDay(b);
  const cmpDay = compareZoneSegment(parsedA.day, parsedB.day);
  if (cmpDay !== 0) return cmpDay;
  if (parsedA.tang === null && parsedB.tang === null) return 0;
  if (parsedA.tang === null) return -1;
  if (parsedB.tang === null) return 1;
  return compareZoneSegment(parsedA.tang, parsedB.tang);
}

/** Diễn giải số tầng lầu nhập vào (0 = chỉ có tầng trệt; N >= 1 = tầng trệt + N tầng lầu). */
export function formatSoTangMoTa(soTangMoiDay: number): string {
  if (!Number.isInteger(soTangMoiDay) || soTangMoiDay < 0) return '';
  if (soTangMoiDay === 0) return 'Chỉ có tầng trệt';
  if (soTangMoiDay === 1) return 'Gồm tầng trệt và tầng 1';
  if (soTangMoiDay === 2) return 'Gồm tầng trệt, tầng 1 và tầng 2';
  return `Gồm tầng trệt và tầng 1 đến tầng ${soTangMoiDay} (${soTangMoiDay + 1} tầng)`;
}

/** Sinh danh sách phòng theo cấu trúc Dãy -> Tầng -> Phòng khi khởi tạo nhà trọ. */
export function taoDanhSachPhongTheoDayTang(
  soDay: number,
  soTangMoiDay: number,
  soPhongMoiTang: number,
): GeneratedRoomPreviewItem[] {
  if (
    !Number.isInteger(soDay) ||
    !Number.isInteger(soTangMoiDay) ||
    !Number.isInteger(soPhongMoiTang) ||
    soDay < 1 ||
    soDay > MAX_SO_DAY_KHOI_TAO_PHONG ||
    soTangMoiDay < 0 ||
    soTangMoiDay > MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG ||
    soPhongMoiTang < 1 ||
    soDay * (soTangMoiDay + 1) * soPhongMoiTang > MAX_KHOI_TAO_PHONG_NHA_TRO
  ) {
    return [];
  }

  const items: GeneratedRoomPreviewItem[] = [];

  for (let day = 1; day <= soDay; day += 1) {
    const letter = day <= 26 ? String.fromCharCode(64 + day) : null;
    const dayName = letter ? `Dãy ${letter}` : `Dãy ${day}`;
    const roomPrefix = letter ?? `D${day}-`;

    if (soTangMoiDay === 0) {
      for (let room = 1; room <= soPhongMoiTang; room += 1) {
        items.push({ khuDay: dayName, tenPhong: `${roomPrefix}${room}` });
      }
      continue;
    }

    const roomsPerDay = (soTangMoiDay + 1) * soPhongMoiTang;
    const roomPadWidth = roomsPerDay >= 100 ? 3 : 2;
    let nextRoomNumber = 1;

    for (let tang = 0; tang <= soTangMoiDay; tang += 1) {
      const tangLabel = tang === 0 ? TANG_TRET_LABEL : `Tầng ${tang}`;
      const khuDay = `${dayName}${KHU_DAY_TANG_SEPARATOR}${tangLabel}`;
      for (let room = 1; room <= soPhongMoiTang; room += 1) {
        const roomPad = String(nextRoomNumber).padStart(roomPadWidth, '0');
        items.push({ khuDay, tenPhong: `${roomPrefix}${roomPad}` });
        nextRoomNumber += 1;
      }
    }
  }

  return items;
}