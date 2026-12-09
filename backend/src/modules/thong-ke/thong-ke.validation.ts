import { LoaiKhoanThuChi } from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';
import { emptyToUndefined } from '../../lib/validation.js';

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

export const dongTienQuerySchema = thongKeQuerySchema.extend({
  loai: z.preprocess(
    emptyToUndefined,
    z.enum(LoaiKhoanThuChi, { error: 'Loại giao dịch chỉ nhận Thu hoặc Chi.' }).optional(),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int('Giới hạn dòng không hợp lệ.')
      .min(1, 'Giới hạn dòng phải từ 1 đến 500.')
      .max(500, 'Giới hạn dòng tối đa 500.')
      .optional(),
  ),
});

export type DongTienQuery = z.infer<typeof dongTienQuerySchema>;
