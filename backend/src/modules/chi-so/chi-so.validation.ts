import { BILLING_CONFIG } from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly, isValidKyThang } from '../../lib/date.js';
import { isValidUploadPath } from '../../lib/upload.js';

export const kyThangSchema = z
  .string({ error: 'Vui lòng chọn kỳ tháng (YYYY-MM).' })
  .trim()
  .refine(isValidKyThang, {
    message: 'Kỳ tháng phải có định dạng YYYY-MM hợp lệ (ví dụ: 2026-11).',
  });

const optionalMeterInt = (label: string) =>
  z
    .union([
      z
        .number({ error: `${label} phải là số nguyên.` })
        .int(`${label} phải là số nguyên.`)
        .min(0, `${label} không được âm.`)
        .max(999_999_999, `${label} vượt quá giới hạn.`),
      z.null(),
    ])
    .optional();

const optionalUploadPath = z
  .union([z.string({ error: 'Đường dẫn ảnh phải là chuỗi.' }), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null) return val;
    const trimmed = val.trim();
    if (trimmed.length === 0) return null;
    if (!isValidUploadPath(trimmed)) {
      ctx.addIssue({ code: 'custom', message: 'Đường dẫn hình ảnh không hợp lệ.' });
      return z.NEVER;
    }
    return trimmed;
  });

export const listChiSoQuerySchema = z.object({
  kyThang: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    kyThangSchema.optional(),
  ),
});

export const createChiSoSchema = z.object({
  kyThang: kyThangSchema,
  ngayGhi: z
    .string({ error: 'Ngày ghi không hợp lệ.' })
    .trim()
    .refine(isValidIsoDateOnly, { message: 'Ngày ghi phải có định dạng YYYY-MM-DD.' })
    .optional(),
  chiSoDien: optionalMeterInt('Chỉ số điện'),
  chiSoNuoc: optionalMeterInt('Chỉ số nước'),
  hinhAnhDien: optionalUploadPath,
  hinhAnhNuoc: optionalUploadPath,
});

export const updateChiSoSchema = z
  .object({
    chiSoDien: optionalMeterInt('Chỉ số điện'),
    chiSoNuoc: optionalMeterInt('Chỉ số nước'),
    hinhAnhDien: optionalUploadPath,
    hinhAnhNuoc: optionalUploadPath,
    lyDo: z
      .union([z.string({ error: 'Lý do phải là chuỗi.' }), z.null()])
      .optional()
      .transform((val, ctx) => {
        if (val === undefined || val === null) return val;
        const trimmed = val.trim();
        if (trimmed.length === 0) return null;
        if (trimmed.length > BILLING_CONFIG.LY_DO_MAX_LENGTH) {
          ctx.addIssue({
            code: 'custom',
            message: `Lý do tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
          });
          return z.NEVER;
        }
        return trimmed;
      }),
  })
  .strict()
  .refine(
    (d) =>
      d.chiSoDien !== undefined ||
      d.chiSoNuoc !== undefined ||
      d.hinhAnhDien !== undefined ||
      d.hinhAnhNuoc !== undefined,
    { message: 'Vui lòng nhập ít nhất một thông tin chỉ số hoặc ảnh công tơ cần sửa.' },
  );

export type CreateChiSoInput = z.infer<typeof createChiSoSchema>;
export type UpdateChiSoInput = z.infer<typeof updateChiSoSchema>;
