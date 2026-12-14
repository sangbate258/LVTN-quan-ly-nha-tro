import {
  BILLING_CONFIG,
  HOP_DONG_CONFIG,
  LoaiYeuCauThanhVien,
  TrangThaiDuyet,
  TrangThaiHopDong,
} from '@lvtn/shared';
import { z } from 'zod';
import { isValidIsoDateOnly } from '../../lib/date.js';
import { isValidUploadPath, type UploadFolder } from '../../lib/upload.js';
import {
  emptyToUndefined,
  isoDateOnlySchema,
  optionalTrimmedText,
  positiveId,
  trimmedRequired,
} from '../../lib/validation.js';
import { hoTenSchema, normalizePhone } from '../tai-khoan/auth.validation.js';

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
    .max(99_999_999, `${label} vượt quá giới hạn.`);

const uploadPathSchemaFor = (folder: UploadFolder) =>
  z
    .string({ error: 'Đường dẫn hình ảnh phải là chuỗi.' })
    .trim()
    .refine((val) => isValidUploadPath(val, folder), {
      message: 'Đường dẫn hình ảnh không hợp lệ.',
    });

export function optionalMeterImagesSchema(label: string) {
  return z
    .union([
      z
        .array(uploadPathSchemaFor('chi-so'), {
          error: `${label} phải là danh sách đường dẫn ảnh.`,
        })
        .max(
          BILLING_CONFIG.METER_MAX_IMAGES,
          `${label} chỉ được đính kèm tối đa ${BILLING_CONFIG.METER_MAX_IMAGES} ảnh.`,
        ),
      z.null(),
    ])
    .optional()
    .transform((val) => (val === null ? [] : val));
}

export const imageListSchema = (label: string) =>
  z
    .array(uploadPathSchemaFor('hop-dong'), {
      error: `${label} phải là danh sách đường dẫn ảnh.`,
    })
    .max(
      HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP,
      `${label} chỉ được đính kèm tối đa ${HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP} ảnh.`,
    );

const dichVuItemSchema = z.object({
  maDichVu: positiveId('Mã dịch vụ'),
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
  hinhAnhDien: optionalMeterImagesSchema('Ảnh công tơ điện ban đầu'),
  hinhAnhNuoc: optionalMeterImagesSchema('Ảnh công tơ nước ban đầu'),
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
    emptyToUndefined,
    z
      .enum([TrangThaiHopDong.DANG_HIEU_LUC, TrangThaiHopDong.DA_THANH_LY], {
        error: 'Trạng thái hợp đồng không hợp lệ.',
      })
      .optional(),
  ),
  maPhong: z.preprocess(
    (val) => (val === undefined || val === null || val === '' ? undefined : Number(val)),
    positiveId('Mã phòng').optional(),
  ),
});

export const createHopDongSchema = z.object({
  ngayBatDau: isoDateOnlySchema('Ngày bắt đầu hợp đồng'),
  ngayKetThuc: optionalIsoDateOnlySchema('Ngày kết thúc hợp đồng'),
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
  maThanhVien: positiveId('Mã thành viên'),
  hoTen: hoTenSchema.optional(),
  soDienThoai: optionalPhoneSchema,
  ngaySinh: optionalIsoDateOnlySchema('Ngày sinh'),
  soGiayTo: optionalTrimmedText(HOP_DONG_CONFIG.SO_GIAY_TO_MAX_LENGTH, 'Số giấy tờ'),
  queQuan: optionalTrimmedText(HOP_DONG_CONFIG.QUE_QUAN_MAX_LENGTH, 'Quê quán'),
  laNguoiDungTen: z.boolean().optional(),
});

const updateMemberListSchema = z
  .array(updateMemberSchema)
  .superRefine((items, ctx) => {
    const seen = new Set<number>();
    for (let i = 0; i < items.length; i += 1) {
      const id = items[i]!.maThanhVien;
      if (seen.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: [i, 'maThanhVien'],
          message: 'Không được cập nhật trùng cùng một thành viên trong một lần lưu.',
        });
      }
      seen.add(id);
    }
  });

export const updateHopDongSchema = z
  .object({
    ngayKetThuc: optionalIsoDateOnlySchema('Ngày kết thúc hợp đồng'),
    giaThue: moneyVndSchema('Giá thuê').optional(),
    dieuKhoanKhac: optionalTrimmedText(5000, 'Điều khoản khác'),
    ghiChuBanGiaoNhan: optionalTrimmedText(5000, 'Ghi chú bàn giao nhận phòng'),
    dichVu: dichVuListSchema.optional(),
    chiSoBanDau: chiSoBanDauSchema.optional(),
    thanhVienCapNhat: updateMemberListSchema.optional(),
    thanhVienRoi: z
      .array(positiveId('Mã thành viên rời'))
      .optional()
      .transform((ids) => (ids ? Array.from(new Set(ids)) : undefined)),
    thanhVienThem: z.array(createMemberSchema).optional(),
    hinhAnhChungTu: imageListSchema('Ảnh chứng từ hợp đồng').optional(),
    hinhAnhBanGiaoNhan: imageListSchema('Ảnh bàn giao nhận phòng').optional(),
    lyDo: trimmedRequired(
      HOP_DONG_CONFIG.LY_DO_MAX_LENGTH,
      'Vui lòng nhập lý do cập nhật hợp đồng.',
      `Lý do cập nhật hợp đồng tối đa ${HOP_DONG_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
    ),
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

export const listYeuCauThanhVienQuerySchema = z.object({
  trangThai: z.preprocess(
    emptyToUndefined,
    z.nativeEnum(TrangThaiDuyet, { error: 'Trạng thái duyệt không hợp lệ.' }).optional(),
  ),
});

export const createYeuCauThanhVienSchema = z
  .object({
    loaiYeuCau: z.nativeEnum(LoaiYeuCauThanhVien, {
      error: 'Loại yêu cầu thành viên không hợp lệ.',
    }),
    maThanhVienMucTieu: positiveId('Mã thành viên mục tiêu').optional(),
    hoTen: hoTenSchema,
    soDienThoai: optionalPhoneSchema,
    ngaySinh: optionalIsoDateOnlySchema('Ngày sinh'),
    soGiayTo: optionalTrimmedText(HOP_DONG_CONFIG.SO_GIAY_TO_MAX_LENGTH, 'Số giấy tờ'),
    queQuan: optionalTrimmedText(HOP_DONG_CONFIG.QUE_QUAN_MAX_LENGTH, 'Quê quán'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.loaiYeuCau === LoaiYeuCauThanhVien.SUA && !data.maThanhVienMucTieu) {
      ctx.addIssue({
        code: 'custom',
        path: ['maThanhVienMucTieu'],
        message: 'Vui lòng chọn thành viên cần đề xuất chỉnh sửa.',
      });
    }
    if (data.loaiYeuCau === LoaiYeuCauThanhVien.THEM && data.maThanhVienMucTieu !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['maThanhVienMucTieu'],
        message: 'Yêu cầu thêm thành viên không được chọn thành viên mục tiêu.',
      });
    }
  });

export const approveYeuCauThanhVienSchema = z
  .object({
    xacNhanVuotSoNguoi: z.boolean().optional().default(false),
  })
  .strict();

export const rejectYeuCauThanhVienSchema = z
  .object({
    lyDoTuChoi: trimmedRequired(
      HOP_DONG_CONFIG.LY_DO_MAX_LENGTH,
      'Vui lòng nhập lý do từ chối.',
      `Lý do từ chối tối đa ${HOP_DONG_CONFIG.LY_DO_MAX_LENGTH} ký tự.`,
    ),
  })
  .strict();

export type CreateYeuCauThanhVienInput = z.infer<typeof createYeuCauThanhVienSchema>;
export type ApproveYeuCauThanhVienInput = z.infer<typeof approveYeuCauThanhVienSchema>;
export type RejectYeuCauThanhVienInput = z.infer<typeof rejectYeuCauThanhVienSchema>;
