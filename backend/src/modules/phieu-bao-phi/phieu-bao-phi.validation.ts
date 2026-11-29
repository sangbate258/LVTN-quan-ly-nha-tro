import { BILLING_CONFIG, LoaiPhieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { z } from 'zod';
import { kyThangSchema } from '../chi-so/chi-so.validation.js';

const trimmedRequired = (maxLen: number, emptyMsg: string, maxMsg: string) =>
  z.string({ error: emptyMsg }).trim().min(1, emptyMsg).max(maxLen, maxMsg);

const trimmedOptional = (maxLen: number, label: string) =>
  z
    .union([z.string({ error: `${label} phải là chuỗi.` }), z.null()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined || val === null) return val;
      const trimmed = val.trim();
      if (trimmed.length === 0) return null;
      if (trimmed.length > maxLen) {
        ctx.addIssue({ code: 'custom', message: `${label} tối đa ${maxLen} ký tự.` });
        return z.NEVER;
      }
      return trimmed;
    });

const positiveId = (label: string) =>
  z.number({ error: `${label} không hợp lệ.` }).int().min(1, `${label} không hợp lệ.`);

const nonNegMoney = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên đồng.` })
    .int(`${label} phải là số nguyên đồng.`)
    .min(0, `${label} không được âm.`)
    .max(999_999_999_999, `${label} vượt quá giới hạn.`);

const signedMoney = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên đồng.` })
    .int(`${label} phải là số nguyên đồng.`)
    .min(-999_999_999_999, `${label} vượt quá giới hạn.`)
    .max(999_999_999_999, `${label} vượt quá giới hạn.`)
    .refine((v) => v !== 0, { message: `${label} phải khác 0.` });

export const listPhieuQuerySchema = z.object({
  kyThang: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    kyThangSchema.optional(),
  ),
  trangThai: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z
      .enum(
        [
          TrangThaiPhieuBaoPhi.NHAP,
          TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
          TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
        ],
        { error: 'Trạng thái phiếu không hợp lệ.' },
      )
      .optional(),
  ),
  loaiPhieu: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.enum([LoaiPhieu.DINH_KY, LoaiPhieu.THANH_LY], { error: 'Loại phiếu không hợp lệ.' }).optional(),
  ),
});

export const createManualPhieuSchema = z.object({
  kyThang: kyThangSchema,
});

const adjustmentAddItemSchema = z.object({
  noiDung: trimmedRequired(
    BILLING_CONFIG.NOI_DUNG_MAX_LENGTH,
    'Nội dung dòng điều chỉnh không được để trống.',
    `Nội dung tối đa ${BILLING_CONFIG.NOI_DUNG_MAX_LENGTH} ký tự.`,
  ),
  soTien: signedMoney('Số tiền điều chỉnh'),
  lyDoDieuChinh: trimmedRequired(
    BILLING_CONFIG.LY_DO_MAX_LENGTH,
    'Dòng điều chỉnh bắt buộc phải có lý do.',
    `Lý do điều chỉnh tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
  ),
});

export const updateDraftPhieuSchema = z
  .object({
    ghiChu: trimmedOptional(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
    dichVuCapNhat: z
      .array(
        z.object({
          maChiTiet: positiveId('Mã chi tiết'),
          soTien: nonNegMoney('Số tiền dịch vụ'),
          lyDoDieuChinh: trimmedOptional(BILLING_CONFIG.LY_DO_MAX_LENGTH, 'Lý do chỉnh dòng'),
        }),
      )
      .optional(),
    dieuChinhThem: z.array(adjustmentAddItemSchema).optional(),
    dieuChinhCapNhat: z
      .array(
        z.object({
          maChiTiet: positiveId('Mã chi tiết'),
          noiDung: trimmedRequired(
            BILLING_CONFIG.NOI_DUNG_MAX_LENGTH,
            'Nội dung không được để trống.',
            `Nội dung tối đa ${BILLING_CONFIG.NOI_DUNG_MAX_LENGTH} ký tự.`,
          ).optional(),
          soTien: signedMoney('Số tiền điều chỉnh').optional(),
          lyDoDieuChinh: trimmedRequired(
            BILLING_CONFIG.LY_DO_MAX_LENGTH,
            'Lý do điều chỉnh không được để trống.',
            `Lý do tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
          ).optional(),
        }),
      )
      .optional(),
    dieuChinhXoa: z
      .array(positiveId('Mã chi tiết'))
      .optional()
      .transform((ids) => (ids ? Array.from(new Set(ids)) : undefined)),
  })
  .strict();

export const adjustIssuedPhieuSchema = z
  .object({
    lyDo: trimmedRequired(
      BILLING_CONFIG.LY_DO_MAX_LENGTH,
      'Chỉnh sửa phiếu đã phát hành bắt buộc phải nhập lý do.',
      `Lý do tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
    ),
    ghiChu: trimmedOptional(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
    capNhatDong: z
      .array(
        z.object({
          maChiTiet: positiveId('Mã chi tiết'),
          soTien: signedMoney('Số tiền').or(z.literal(0)),
          lyDoDieuChinh: trimmedOptional(BILLING_CONFIG.LY_DO_MAX_LENGTH, 'Lý do dòng'),
        }),
      )
      .optional(),
    dieuChinhThem: z.array(adjustmentAddItemSchema).optional(),
    dieuChinhXoa: z
      .array(positiveId('Mã chi tiết'))
      .optional()
      .transform((ids) => (ids ? Array.from(new Set(ids)) : undefined)),
  })
  .strict();

export type CreateManualPhieuInput = z.infer<typeof createManualPhieuSchema>;
export type UpdateDraftPhieuInput = z.infer<typeof updateDraftPhieuSchema>;
export type AdjustIssuedPhieuInput = z.infer<typeof adjustIssuedPhieuSchema>;
