import {
  BenChiuChiPhi,
  OPERATIONS_CONFIG,
  TrangThaiSuCo,
} from '@lvtn/shared';
import { z } from 'zod';
import { isValidUploadPath } from '../../lib/upload.js';

const optionalTrimmedText = (maxLen: number, label: string) =>
  z
    .union([z.string({ error: `${label} phải là chuỗi.` }), z.null()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined || val === null) {
        return val;
      }
      const trimmed = val.trim();
      if (trimmed.length === 0) {
        return null;
      }
      if (trimmed.length > maxLen) {
        ctx.addIssue({ code: 'custom', message: `${label} tối đa ${maxLen} ký tự.` });
        return z.NEVER;
      }
      return trimmed;
    });

export const createSuCoSchema = z.object({
  maPhong: z
    .number({ error: 'Vui lòng chọn phòng xảy ra sự cố.' })
    .int('Mã phòng không hợp lệ.')
    .min(1, 'Mã phòng không hợp lệ.'),
  moTa: z
    .string({ error: 'Vui lòng nhập mô tả sự cố.' })
    .trim()
    .min(1, 'Vui lòng nhập mô tả sự cố.')
    .max(
      OPERATIONS_CONFIG.SU_CO_MO_TA_MAX_LENGTH,
      `Mô tả sự cố tối đa ${OPERATIONS_CONFIG.SU_CO_MO_TA_MAX_LENGTH} ký tự.`,
    ),
  hinhAnh: z
    .array(
      z
        .string({ error: 'Đường dẫn ảnh sự cố không hợp lệ.' })
        .trim()
        .refine(isValidUploadPath, { message: 'Đường dẫn ảnh sự cố không hợp lệ.' }),
    )
    .max(
      OPERATIONS_CONFIG.SU_CO_MAX_IMAGES,
      `Tối đa ${OPERATIONS_CONFIG.SU_CO_MAX_IMAGES} ảnh đính kèm cho mỗi sự cố.`,
    )
    .optional(),
});

export type CreateSuCoInput = z.infer<typeof createSuCoSchema>;

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export const listSuCoQuerySchema = z.object({
  trangThai: z.preprocess(emptyToUndefined, z.enum(TrangThaiSuCo).optional()),
  maPhong: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional()),
  benChiuChiPhi: z.preprocess(emptyToUndefined, z.enum(BenChiuChiPhi).optional()),
});

export type ListSuCoQuery = z.infer<typeof listSuCoQuerySchema>;

export const updateSuCoSchema = z.object({
  trangThai: z
    .enum([TrangThaiSuCo.DANG_XU_LY, TrangThaiSuCo.HOAN_TAT, TrangThaiSuCo.MOI, TrangThaiSuCo.DA_HUY])
    .optional(),
  nguyenNhan: optionalTrimmedText(OPERATIONS_CONFIG.SU_CO_TEXT_MAX_LENGTH, 'Nguyên nhân'),
  ketQua: optionalTrimmedText(OPERATIONS_CONFIG.SU_CO_TEXT_MAX_LENGTH, 'Kết quả xử lý'),
  chiPhi: z
    .union([
      z
        .number({ error: 'Chi phí phải là số nguyên đồng.' })
        .int('Chi phí phải là số nguyên đồng.')
        .min(0, 'Chi phí không được âm.')
        .max(999_999_999_999, 'Chi phí vượt quá giới hạn.'),
      z.null(),
    ])
    .optional(),
  benChiuChiPhi: z.union([z.enum(BenChiuChiPhi), z.null()]).optional(),
});

export type UpdateSuCoInput = z.infer<typeof updateSuCoSchema>;
