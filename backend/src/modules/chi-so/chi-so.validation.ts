import { BILLING_CONFIG } from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly, isValidKyThang } from '../../lib/date.js';
import { emptyToUndefined, optionalTrimmedText, positiveId, trimmedRequired } from '../../lib/validation.js';
import { optionalMeterImagesSchema } from '../hop-dong/hop-dong.validation.js';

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
        .max(99_999_999, `${label} vượt quá giới hạn.`),
      z.null(),
    ])
    .optional();

export const listChiSoQuerySchema = z.object({
  kyThang: z.preprocess(emptyToUndefined, kyThangSchema.optional()),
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
  hinhAnhDien: optionalMeterImagesSchema('Ảnh công tơ điện'),
  hinhAnhNuoc: optionalMeterImagesSchema('Ảnh công tơ nước'),
});

export const updateChiSoSchema = z
  .object({
    chiSoDien: optionalMeterInt('Chỉ số điện'),
    chiSoNuoc: optionalMeterInt('Chỉ số nước'),
    hinhAnhDien: optionalMeterImagesSchema('Ảnh công tơ điện'),
    hinhAnhNuoc: optionalMeterImagesSchema('Ảnh công tơ nước'),
    lyDo: optionalTrimmedText(BILLING_CONFIG.LY_DO_MAX_LENGTH, 'Lý do chỉnh sửa chỉ số'),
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

export const batchUpsertChiSoSchema = z
  .object({
    kyThang: kyThangSchema,
    ngayGhi: z
      .string({ error: 'Ngày ghi không hợp lệ.' })
      .trim()
      .refine(isValidIsoDateOnly, { message: 'Ngày ghi phải có định dạng YYYY-MM-DD.' })
      .optional(),
    lyDo: optionalTrimmedText(BILLING_CONFIG.LY_DO_MAX_LENGTH, 'Lý do'),
    danhSach: z
      .array(
        z
          .object({
            maPhong: positiveId('Mã phòng'),
            chiSoDien: optionalMeterInt('Chỉ số điện'),
            chiSoNuoc: optionalMeterInt('Chỉ số nước'),
          })
          .strict(),
      )
      .min(1, 'Vui lòng nhập chỉ số ít nhất một phòng.')
      .max(200, 'Chỉ có thể chốt tối đa 200 phòng mỗi lần.'),
  })
  .strict();

export type BatchUpsertChiSoInput = z.infer<typeof batchUpsertChiSoSchema>;

export const submitTenantChiSoSchema = z
  .object({
    kyThang: kyThangSchema.optional(),
    ngayGhi: z
      .string({ error: 'Ngày ghi không hợp lệ.' })
      .trim()
      .refine(isValidIsoDateOnly, { message: 'Ngày ghi phải có định dạng YYYY-MM-DD.' })
      .optional(),
    chiSoDien: optionalMeterInt('Chỉ số điện'),
    chiSoNuoc: optionalMeterInt('Chỉ số nước'),
    hinhAnhDien: optionalMeterImagesSchema('Ảnh công tơ điện'),
    hinhAnhNuoc: optionalMeterImagesSchema('Ảnh công tơ nước'),
  })
  .strict();

export const approveChiSoSchema = z
  .object({
    chiSoDien: optionalMeterInt('Chỉ số điện'),
    chiSoNuoc: optionalMeterInt('Chỉ số nước'),
    hinhAnhDien: optionalMeterImagesSchema('Ảnh công tơ điện'),
    hinhAnhNuoc: optionalMeterImagesSchema('Ảnh công tơ nước'),
  })
  .strict();

export const rejectChiSoSchema = z
  .object({
    lyDoTuChoi: trimmedRequired(
      BILLING_CONFIG.LY_DO_MAX_LENGTH,
      'Vui lòng nhập lý do từ chối.',
      `Lý do từ chối tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
    ),
  })
  .strict();

export type SubmitTenantChiSoInput = z.infer<typeof submitTenantChiSoSchema>;
export type ApproveChiSoInput = z.infer<typeof approveChiSoSchema>;
export type RejectChiSoInput = z.infer<typeof rejectChiSoSchema>;
