import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';

export const thongKeQuerySchema = z.object({
  maNhaTro: z.coerce.number().int('Mã nhà trọ không hợp lệ.').min(1, 'Mã nhà trọ không hợp lệ.').optional(),
  tuNgay: z
    .string()
    .trim()
    .refine(isValidIsoDateOnly, { message: 'Từ ngày phải có định dạng YYYY-MM-DD.' })
    .optional(),
  denNgay: z
    .string()
    .trim()
    .refine(isValidIsoDateOnly, { message: 'Đến ngày phải có định dạng YYYY-MM-DD.' })
    .optional(),
});

export type ThongKeQuery = z.infer<typeof thongKeQuerySchema>;
