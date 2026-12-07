import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from './errors.js';

const VND_NUMBER_FORMATTER = new Intl.NumberFormat('vi-VN');

/** Định dạng số tiền nguyên đồng kiểu 1.500.000 đ để ghi nội dung thông báo. */
export function formatVndPlain(amount: number): string {
  return `${VND_NUMBER_FORMATTER.format(amount)} đ`;
}

/** Chuyển giá trị tiền Decimal(15,0) từ Prisma sang số nguyên đồng (không dùng tính toán số thực). */
export function toVnd(value: Prisma.Decimal | number | string | bigint): number {
  const num = Number(value.toString());
  if (!Number.isSafeInteger(num)) {
    throw new AppError(500, 'SO_TIEN_VUOT_GIOI_HAN', 'Giá trị tiền vượt quá giới hạn xử lý.');
  }
  return num;
}

/** Đọc và kiểm tra ID số nguyên dương từ tham số đường dẫn Express 5. */
export function parsePositiveIntParam(raw: string | string[] | undefined, fieldLabel: string): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim() ?? '';
  if (!/^[1-9]\d*$/.test(trimmed)) {
    throw new AppError(400, 'ID_KHONG_HOP_LE', `${fieldLabel} không hợp lệ.`);
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num)) {
    throw new AppError(400, 'ID_KHONG_HOP_LE', `${fieldLabel} không hợp lệ.`);
  }
  return num;
}
