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
