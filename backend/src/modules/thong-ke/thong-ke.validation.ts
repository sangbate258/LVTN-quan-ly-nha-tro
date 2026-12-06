import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export const thongKeQuerySchema = z.object({
  maNhaTro: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int('Mã nhà trọ không hợp lệ.').min(1, 'Mã nhà trọ không hợp lệ.').optional(),
  ),
  tuNgay: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .refine(isValidIsoDateOnly, { message: 'Từ ngày không hợp lệ.' })
      .optional(),
  ),
  denNgay: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .refine(isValidIsoDateOnly, { message: 'Đến ngày không hợp lệ.' })
      .optional(),
  ),
});

export type ThongKeQuery = z.infer<typeof thongKeQuerySchema>;
