import { BILLING_CONFIG, TrangThaiDoiChieu } from '@lvtn/shared';
import { z } from 'zod';
import { isValidUploadPath } from '../../lib/upload.js';

const positiveMoney = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên đồng.` })
    .int(`${label} phải là số nguyên đồng.`)
    .min(1, `${label} phải lớn hơn 0 đồng.`)
    .max(999_999_999_999, `${label} vượt quá giới hạn.`);

const positiveId = (label: string) =>
  z.number({ error: `${label} không hợp lệ.` }).int().min(1, `${label} không hợp lệ.`);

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

export const baoChuyenKhoanSchema = z.object({
  soTien: positiveMoney('Số tiền chuyển khoản'),
  hinhAnhChungTu: z
    .string({ error: 'Vui lòng đính kèm ảnh chứng từ chuyển khoản.' })
    .trim()
    .min(1, 'Vui lòng đính kèm ảnh chứng từ chuyển khoản.')
    .max(255, 'Đường dẫn ảnh chứng từ quá dài.')
    .refine(isValidUploadPath, {
      message: 'Đường dẫn ảnh chứng từ không hợp lệ.',
    }),
  ghiChu: trimmedOptional(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type BaoChuyenKhoanInput = z.infer<typeof baoChuyenKhoanSchema>;

export const xacNhanThanhToanSchema = z.object({
  soTienThucNhan: positiveMoney('Số tiền thực nhận').optional(),
  ghiChu: trimmedOptional(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type XacNhanThanhToanInput = z.infer<typeof xacNhanThanhToanSchema>;

export const tuChoiThanhToanSchema = z.object({
  lyDoTuChoi: trimmedRequired(
    BILLING_CONFIG.LY_DO_MAX_LENGTH,
    'Vui lòng nhập lý do từ chối báo chuyển khoản.',
    `Lý do từ chối tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
  ),
});

export type TuChoiThanhToanInput = z.infer<typeof tuChoiThanhToanSchema>;

export const thuTienMatSchema = z.object({
  soTien: positiveMoney('Số tiền mặt thu'),
  tenNguoiTra: trimmedOptional(100, 'Họ tên người trả'),
  ghiChu: trimmedOptional(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type ThuTienMatInput = z.infer<typeof thuTienMatSchema>;

export const listGiaoDichQuerySchema = z.object({
  trangThai: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z
      .enum(
        [
          TrangThaiDoiChieu.CAN_DOI_CHIEU,
          TrangThaiDoiChieu.DA_KHOP,
          TrangThaiDoiChieu.KHONG_GHI_NHAN,
        ],
        { error: 'Trạng thái đối chiếu không hợp lệ.' },
      )
      .optional(),
  ),
});

export type ListGiaoDichQueryInput = z.infer<typeof listGiaoDichQuerySchema>;

export const doiChieuGiaoDichSchema = z.discriminatedUnion('huongXuLy', [
  z.object({
    huongXuLy: z.literal('KHONG_GHI_NHAN'),
    lyDo: trimmedRequired(
      BILLING_CONFIG.LY_DO_MAX_LENGTH,
      'Vui lòng nhập lý do không ghi nhận giao dịch.',
      `Lý do tối đa ${BILLING_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
    ),
  }),
  z.object({
    huongXuLy: z.literal('KHOP_DA_XAC_NHAN'),
    maThanhToan: positiveId('Mã thanh toán'),
  }),
  z.object({
    huongXuLy: z.literal('XAC_NHAN_VAO_PHIEU'),
    maPhieu: positiveId('Mã phiếu báo phí'),
  }),
]);

export type DoiChieuGiaoDichInput = z.infer<typeof doiChieuGiaoDichSchema>;
