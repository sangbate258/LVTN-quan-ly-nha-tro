import { HOP_DONG_CONFIG, TrangThaiHopDong } from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';
import { isValidUploadPath } from '../../lib/upload.js';
import { hoTenSchema, normalizePhone } from '../tai-khoan/auth.validation.js';

export function optionalTrimmedText(maxLen: number, label: string) {
  return z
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
        ctx.addIssue({
          code: 'custom',
          message: `${label} tối đa ${maxLen} ký tự.`,
        });
        return z.NEVER;
      }
      return trimmed;
    });
}

export function isoDateOnlySchema(label: string) {
  return z
    .string({ error: `Vui lòng nhập ${label.toLowerCase()}.` })
    .trim()
    .refine(isValidIsoDateOnly, {
      message: `${label} phải có định dạng YYYY-MM-DD hợp lệ.`,
    });
}

export function optionalIsoDateOnlySchema(label: string) {
  return z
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
      if (!isValidIsoDateOnly(trimmed)) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} phải có định dạng YYYY-MM-DD hợp lệ.`,
        });
        return z.NEVER;
      }
      return trimmed;
    });
}

const optionalPhoneSchema = z
  .union([z.string({ error: 'Số điện thoại phải là chuỗi.' }), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null) {
      return val;
    }
    const trimmed = val.trim();
    if (trimmed.length === 0) {
      return null;
    }
    const normalized = normalizePhone(trimmed);
    if (!/^0\d{9}$/.test(normalized)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Số điện thoại không hợp lệ (cần 10 chữ số, bắt đầu bằng 0 hoặc +84).',
      });
      return z.NEVER;
    }
    return normalized;
  });

const moneyVndSchema = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên đồng.` })
    .int(`${label} phải là số nguyên đồng.`)
    .min(0, `${label} không được âm.`)
    .max(999_999_999_999, `${label} vượt quá giới hạn.`);

export const nonNegativeIntSchema = (label: string) =>
  z
    .number({ error: `${label} phải là số nguyên.` })
    .int(`${label} phải là số nguyên.`)
    .min(0, `${label} không được âm.`)
    .max(999_999_999, `${label} vượt quá giới hạn.`);

const positiveIdSchema = (label: string) =>
  z
    .number({ error: `${label} không hợp lệ.` })
    .int(`${label} phải là số nguyên dương.`)
    .min(1, `${label} phải là số nguyên dương.`);

const uploadPathSchema = z
  .string({ error: 'Đường dẫn hình ảnh phải là chuỗi.' })
  .trim()
  .refine(isValidUploadPath, {
    message: 'Đường dẫn hình ảnh không hợp lệ.',
  });

export const optionalUploadPathSchema = z
  .union([z.string({ error: 'Đường dẫn hình ảnh phải là chuỗi.' }), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null) {
      return val;
    }
    const trimmed = val.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (!isValidUploadPath(trimmed)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Đường dẫn hình ảnh không hợp lệ.',
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const imageListSchema = (label: string) =>
  z
    .array(uploadPathSchema, { error: `${label} phải là danh sách đường dẫn ảnh.` })
    .max(
      HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP,
      `${label} chỉ được đính kèm tối đa ${HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP} ảnh.`,
    );

const dichVuItemSchema = z.object({
  maDichVu: positiveIdSchema('Mã dịch vụ'),
  soSuat: z
    .number({ error: 'Số suất phải là số nguyên.' })
    .int('Số suất phải là số nguyên.')
    .min(HOP_DONG_CONFIG.SO_SUAT_MIN, `Số suất tối thiểu là ${HOP_DONG_CONFIG.SO_SUAT_MIN}.`)
    .max(HOP_DONG_CONFIG.SO_SUAT_MAX, `Số suất tối đa là ${HOP_DONG_CONFIG.SO_SUAT_MAX}.`)
    .optional(),
});

const dichVuListSchema = z
  .array(dichVuItemSchema, { error: 'Danh sách dịch vụ áp dụng không hợp lệ.' })
  .superRefine((items, ctx) => {
    const seen = new Set<number>();
    for (let i = 0; i < items.length; i += 1) {
      const id = items[i]!.maDichVu;
      if (seen.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: [i, 'maDichVu'],
          message: 'Không được chọn trùng cùng một dịch vụ trong hợp đồng.',
        });
      }
      seen.add(id);
    }
  });

const chiSoBanDauSchema = z.object({
  chiSoDien: nonNegativeIntSchema('Chỉ số điện ban đầu').nullable().optional(),
  chiSoNuoc: nonNegativeIntSchema('Chỉ số nước ban đầu').nullable().optional(),
  hinhAnhDien: optionalUploadPathSchema,
  hinhAnhNuoc: optionalUploadPathSchema,
});

const createMemberSchema = z.object({
  hoTen: hoTenSchema,
  soDienThoai: optionalPhoneSchema,
  ngaySinh: optionalIsoDateOnlySchema('Ngày sinh'),
  soGiayTo: optionalTrimmedText(HOP_DONG_CONFIG.SO_GIAY_TO_MAX_LENGTH, 'Số giấy tờ'),
  queQuan: optionalTrimmedText(HOP_DONG_CONFIG.QUE_QUAN_MAX_LENGTH, 'Quê quán'),
  laNguoiDungTen: z.boolean({ error: 'Trường người đứng tên phải là đúng hoặc sai.' }).default(false),
});

export const listHopDongQuerySchema = z.object({
  trangThai: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z
      .enum([TrangThaiHopDong.DANG_HIEU_LUC, TrangThaiHopDong.DA_THANH_LY], {
        error: 'Trạng thái hợp đồng không hợp lệ.',
      })
      .optional(),
  ),
  maPhong: z.preprocess(
    (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
    positiveIdSchema('Mã phòng').optional(),
  ),
});

export const createHopDongSchema = z.object({
  ngayBatDau: isoDateOnlySchema('Ngày bắt đầu hợp đồng'),
  ngayKetThuc: isoDateOnlySchema('Ngày kết thúc hợp đồng'),
  giaThue: moneyVndSchema('Giá thuê'),
  tienCoc: moneyVndSchema('Tiền cọc'),
  ngayNhanCoc: optionalIsoDateOnlySchema('Ngày nhận cọc'),
  dieuKhoanKhac: optionalTrimmedText(5000, 'Điều khoản khác'),
  ghiChuBanGiaoNhan: optionalTrimmedText(5000, 'Ghi chú bàn giao nhận phòng'),
  dichVu: dichVuListSchema.default([]),
  chiSoBanDau: chiSoBanDauSchema.optional(),
  thanhVien: z
    .array(createMemberSchema, { error: 'Vui lòng nhập danh sách thành viên.' })
    .min(1, 'Hợp đồng phải có ít nhất một thành viên.'),
  hinhAnhChungTu: imageListSchema('Ảnh chứng từ hợp đồng').default([]),
  hinhAnhBanGiaoNhan: imageListSchema('Ảnh bàn giao nhận phòng').default([]),
  xacNhanVuotSoNguoi: z.boolean().default(false),
});

const updateMemberSchema = z.object({
  maThanhVien: positiveIdSchema('Mã thành viên'),
  hoTen: hoTenSchema.optional(),
  soDienThoai: optionalPhoneSchema,
  ngaySinh: optionalIsoDateOnlySchema('Ngày sinh'),
  soGiayTo: optionalTrimmedText(HOP_DONG_CONFIG.SO_GIAY_TO_MAX_LENGTH, 'Số giấy tờ'),
  queQuan: optionalTrimmedText(HOP_DONG_CONFIG.QUE_QUAN_MAX_LENGTH, 'Quê quán'),
  laNguoiDungTen: z.boolean().optional(),
});

export const updateHopDongSchema = z
  .object({
    ngayKetThuc: isoDateOnlySchema('Ngày kết thúc hợp đồng').optional(),
    giaThue: moneyVndSchema('Giá thuê').optional(),
    dieuKhoanKhac: optionalTrimmedText(5000, 'Điều khoản khác'),
    ghiChuBanGiaoNhan: optionalTrimmedText(5000, 'Ghi chú bàn giao nhận phòng'),
    dichVu: dichVuListSchema.optional(),
    chiSoBanDau: chiSoBanDauSchema.optional(),
    thanhVienCapNhat: z.array(updateMemberSchema).optional(),
    thanhVienRoi: z
      .array(positiveIdSchema('Mã thành viên rời'))
      .optional()
      .transform((ids) => (ids ? Array.from(new Set(ids)) : undefined)),
    thanhVienThem: z.array(createMemberSchema).optional(),
    hinhAnhChungTu: imageListSchema('Ảnh chứng từ hợp đồng').optional(),
    hinhAnhBanGiaoNhan: imageListSchema('Ảnh bàn giao nhận phòng').optional(),
    lyDo: optionalTrimmedText(HOP_DONG_CONFIG.LY_DO_MAX_LENGTH, 'Lý do thay đổi'),
    xacNhanVuotSoNguoi: z.boolean().default(false),
  })
  .strict()
  .refine(
    (data) =>
      data.ngayKetThuc !== undefined ||
      data.giaThue !== undefined ||
      data.dieuKhoanKhac !== undefined ||
      data.ghiChuBanGiaoNhan !== undefined ||
      data.dichVu !== undefined ||
      data.chiSoBanDau !== undefined ||
      (data.thanhVienCapNhat !== undefined && data.thanhVienCapNhat.length > 0) ||
      (data.thanhVienRoi !== undefined && data.thanhVienRoi.length > 0) ||
      (data.thanhVienThem !== undefined && data.thanhVienThem.length > 0) ||
      data.hinhAnhChungTu !== undefined ||
      data.hinhAnhBanGiaoNhan !== undefined,
    {
      message: 'Vui lòng thay đổi ít nhất một thông tin của hợp đồng.',
    },
  );

export const updateBanGiaoNhanSchema = z
  .object({
    ghiChuBanGiaoNhan: optionalTrimmedText(5000, 'Ghi chú bàn giao nhận phòng').transform(
      (v) => v ?? null,
    ),
    hinhAnhBanGiaoNhan: imageListSchema('Ảnh bàn giao nhận phòng').default([]),
    lyDo: optionalTrimmedText(HOP_DONG_CONFIG.LY_DO_MAX_LENGTH, 'Lý do chỉnh sửa'),
  })
  .strict();

export type CreateHopDongInput = z.infer<typeof createHopDongSchema>;
export type UpdateHopDongInput = z.infer<typeof updateHopDongSchema>;
export type UpdateBanGiaoNhanInput = z.infer<typeof updateBanGiaoNhanSchema>;
