import { LoaiKhoanThuChi, OPERATIONS_CONFIG } from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';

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

const isoDateRequired = (label: string) =>
  z
    .string({ error: `Vui lòng chọn ${label.toLowerCase()}.` })
    .trim()
    .refine(isValidIsoDateOnly, {
      message: `${label} phải có định dạng YYYY-MM-DD hợp lệ.`,
    });

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export const createThuChiSchema = z.object({
  loai: z.enum(LoaiKhoanThuChi, {
    error: 'Loại khoản chỉ nhận Khoản thu hoặc Khoản chi.',
  }),
  noiDung: z
    .string({ error: 'Vui lòng nhập nội dung khoản thu chi.' })
    .trim()
    .min(1, 'Vui lòng nhập nội dung khoản thu chi.')
    .max(
      OPERATIONS_CONFIG.THU_CHI_NOI_DUNG_MAX_LENGTH,
      `Nội dung tối đa ${OPERATIONS_CONFIG.THU_CHI_NOI_DUNG_MAX_LENGTH} ký tự.`,
    ),
  soTien: z
    .number({ error: 'Số tiền phải là số nguyên đồng.' })
    .int('Số tiền phải là số nguyên đồng.')
    .min(1, 'Số tiền phải lớn hơn 0 đồng.')
    .max(999_999_999_999, 'Số tiền vượt quá giới hạn.'),
  ngayPhatSinh: isoDateRequired('Ngày phát sinh'),
  ghiChu: optionalTrimmedText(OPERATIONS_CONFIG.THU_CHI_GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type CreateThuChiInput = z.infer<typeof createThuChiSchema>;

export const updateThuChiSchema = z
  .object({
    loai: z
      .enum(LoaiKhoanThuChi, {
        error: 'Loại khoản chỉ nhận Khoản thu hoặc Khoản chi.',
      })
      .optional(),
    noiDung: z
      .string({ error: 'Nội dung phải là chuỗi.' })
      .trim()
      .min(1, 'Nội dung không được để trống.')
      .max(
        OPERATIONS_CONFIG.THU_CHI_NOI_DUNG_MAX_LENGTH,
        `Nội dung tối đa ${OPERATIONS_CONFIG.THU_CHI_NOI_DUNG_MAX_LENGTH} ký tự.`,
      )
      .optional(),
    soTien: z
      .number({ error: 'Số tiền phải là số nguyên đồng.' })
      .int('Số tiền phải là số nguyên đồng.')
      .min(1, 'Số tiền phải lớn hơn 0 đồng.')
      .max(999_999_999_999, 'Số tiền vượt quá giới hạn.')
      .optional(),
    ngayPhatSinh: isoDateRequired('Ngày phát sinh').optional(),
    ghiChu: optionalTrimmedText(OPERATIONS_CONFIG.THU_CHI_GHI_CHU_MAX_LENGTH, 'Ghi chú'),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Cần ít nhất một trường để cập nhật khoản thu chi.',
  );

export type UpdateThuChiInput = z.infer<typeof updateThuChiSchema>;

export const listThuChiQuerySchema = z.object({
  loai: z.preprocess(emptyToUndefined, z.enum(LoaiKhoanThuChi).optional()),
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

export type ListThuChiQuery = z.infer<typeof listThuChiQuerySchema>;
