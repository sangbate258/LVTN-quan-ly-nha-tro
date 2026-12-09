import { BILLING_CONFIG, TrangThaiDoiChieu } from '@lvtn/shared';
import { z } from 'zod';
import { isValidUploadPath } from '../../lib/upload.js';
import {
  emptyToUndefined,
  optionalTrimmedText,
  positiveId,
  trimmedRequired,
} from '../../lib/validation.js';

const positiveMoney = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên đồng.` })
    .int(`${label} phải là số nguyên đồng.`)
    .min(1, `${label} phải lớn hơn 0 đồng.`)
    .max(999_999_999_999, `${label} vượt quá giới hạn.`);

export const baoChuyenKhoanSchema = z.object({
  soTien: positiveMoney('Số tiền chuyển khoản'),
  hinhAnhChungTu: z
    .string({ error: 'Vui lòng đính kèm ảnh chứng từ chuyển khoản.' })
    .trim()
    .min(1, 'Vui lòng đính kèm ảnh chứng từ chuyển khoản.')
    .max(255, 'Đường dẫn ảnh chứng từ quá dài.')
    .refine((val) => isValidUploadPath(val, 'thanh-toan'), {
      message: 'Đường dẫn ảnh chứng từ không hợp lệ.',
    }),
  ghiChu: optionalTrimmedText(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type BaoChuyenKhoanInput = z.infer<typeof baoChuyenKhoanSchema>;

export const xacNhanThanhToanSchema = z
  .object({
    ghiChu: optionalTrimmedText(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
  })
  .strict();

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
  tenNguoiTra: optionalTrimmedText(100, 'Họ tên người trả'),
  ghiChu: optionalTrimmedText(BILLING_CONFIG.GHI_CHU_MAX_LENGTH, 'Ghi chú'),
});

export type ThuTienMatInput = z.infer<typeof thuTienMatSchema>;

export const listGiaoDichQuerySchema = z.object({
  trangThai: z.preprocess(
    emptyToUndefined,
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

export const batchRemindSchema = z
  .object({
    maPhieuList: z
      .array(positiveId('Mã phiếu báo phí'))
      .min(1, 'Vui lòng chọn ít nhất một phiếu.')
      .max(200, 'Chỉ có thể nhắc tối đa 200 phiếu mỗi lần.')
      .transform((ids) => Array.from(new Set(ids)))
      .optional(),
  })
  .strict();
