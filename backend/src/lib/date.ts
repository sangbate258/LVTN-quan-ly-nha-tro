import { BILLING_CONFIG } from '@lvtn/shared';

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Trả về ngày hôm nay theo múi giờ Việt Nam dưới dạng YYYY-MM-DD. */
export function todayVietnamDateOnly(now = new Date()): string {
  return VN_DATE_FORMATTER.format(now);
}

/** Kiểm tra chuỗi ngày YYYY-MM-DD hợp lệ theo đúng lịch (từ chối 2026-02-30). */
export function isValidIsoDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Chuyển chuỗi YYYY-MM-DD đã kiểm tra sang Date UTC 00:00:00 để lưu cột @db.Date. */
export function isoDateOnlyToDate(ymd: string): Date {
  if (!isValidIsoDateOnly(ymd)) {
    throw new Error(`Ngày không hợp lệ: ${ymd}`);
  }
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Chuyển Date từ cột @db.Date sang chuỗi YYYY-MM-DD. */
export function dateToIsoDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Cộng/trừ số ngày trên chuỗi YYYY-MM-DD bằng lịch UTC. */
export function addDaysDateOnly(ymd: string, days: number): string {
  const dt = isoDateOnlyToDate(ymd);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dateToIsoDateOnly(dt);
}

/** Lấy ngày trong tháng (1–31) từ chuỗi YYYY-MM-DD. */
export function dayOfMonthDateOnly(ymd: string): number {
  return Number(ymd.slice(8, 10));
}

/** Kiểm tra chuỗi kỳ tháng YYYY-MM (01..12) hợp lệ. */
export function isValidKyThang(value: string): boolean {
  return BILLING_CONFIG.KY_THANG_REGEX.test(value);
}

/** Cộng/trừ số tháng trên chuỗi YYYY-MM. */
export function addMonthsKyThang(kyThang: string, delta: number): string {
  const [y, m] = kyThang.split('-').map(Number);
  const total = (y! * 12 + (m! - 1)) + delta;
  const nextY = Math.floor(total / 12);
  const nextM = ((total % 12) + 12) % 12 + 1;
  return `${nextY}-${String(nextM).padStart(2, '0')}`;
}

/** Tổng số ngày trong tháng của kỳ YYYY-MM. */
export function daysInMonthKyThang(kyThang: string): number {
  const [y, m] = kyThang.split('-').map(Number);
  return new Date(Date.UTC(y!, m!, 0)).getUTCDate();
}

/** Định dạng chuỗi kỳ tháng YYYY-MM sang 'Tháng MM/YYYY' để hiển thị cho người dùng. */
export function formatKyThangVi(kyThang: string): string {
  const [y, m] = kyThang.split('-');
  if (!y || !m) return kyThang;
  return `Tháng ${m}/${y}`;
}

/** Định dạng chuỗi ngày YYYY-MM-DD sang DD/MM/YYYY để hiển thị cho người dùng. */
export function formatDateVi(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

/** Parse thời điểm giao dịch (ISO có offset hoặc 'YYYY-MM-DD[ T]HH:mm:ss' theo +07:00 của SePay). */
export function parseVietnamDateTime(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const localMatch = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)$/.exec(trimmed);
  if (localMatch) {
    const [, ymd, hms] = localMatch;
    if (!ymd || !hms || !isValidIsoDateOnly(ymd)) return null;
    const dt = new Date(`${ymd}T${hms}+07:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}
