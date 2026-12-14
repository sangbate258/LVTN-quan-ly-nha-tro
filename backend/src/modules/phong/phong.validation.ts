import {
  KHU_DAY_TANG_SEPARATOR,
  TrangThaiPhong,
  collapseSpaces,
  normalizeCompareText,
} from '@lvtn/shared';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { emptyToUndefined, optionalTrimmedText, positiveId } from '../../lib/validation.js';

const tenPhongField = z
  .string({ error: 'Vui lòng nhập tên phòng.' })
  .trim()
  .min(1, 'Tên phòng không được để trống.')
  .max(50, 'Tên phòng tối đa 50 ký tự.');

const khuDayField = z
  .string({ error: 'Vui lòng nhập khu hoặc dãy.' })
  .trim()
  .min(1, 'Khu hoặc dãy không được để trống.')
  .max(50, 'Khu hoặc dãy tối đa 50 ký tự.');

const dienTichField = z
  .number({ error: 'Diện tích phải là số.' })
  .finite('Diện tích không hợp lệ.')
  .positive('Diện tích phải lớn hơn 0.')
  .max(9999.99, 'Diện tích tối đa 9999.99 m².')
  .refine((val) => Number(val.toFixed(2)) === val, {
    message: 'Diện tích tối đa 2 chữ số thập phân.',
  })
  .nullable()
  .optional();

const soNguoiToiDaField = z
  .number({ error: 'Số người ở tối đa phải là số nguyên.' })
  .int('Số người ở tối đa phải là số nguyên.')
  .min(1, 'Số người ở tối đa phải từ 1 trở lên.')
  .max(999, 'Số người ở tối đa là 999.');

const giaThueNiemYetField = z
  .number({ error: 'Giá thuê niêm yết phải là số nguyên.' })
  .int('Giá thuê niêm yết phải là số nguyên đồng.')
  .min(0, 'Giá thuê niêm yết không được âm.')
  .max(999_999_999_999, 'Giá thuê niêm yết vượt quá giới hạn.');

const ghiChuField = optionalTrimmedText(255, 'Ghi chú phòng');

export const listPhongQuerySchema = z.object({
  trangThai: z.preprocess(
    emptyToUndefined,
    z
      .enum(
        [
          TrangThaiPhong.TRONG,
          TrangThaiPhong.DA_GIU_CHO,
          TrangThaiPhong.DANG_THUE,
          TrangThaiPhong.TAM_NGUNG,
        ],
        { error: 'Trạng thái phòng không hợp lệ.' },
      )
      .optional(),
  ),
  khuDay: z
    .string()
    .optional()
    .transform((val) => {
      const trimmed = val?.trim();
      return trimmed && trimmed.length > 0 ? trimmed : undefined;
    }),
  tuKhoa: z
    .string()
    .optional()
    .transform((val) => {
      const trimmed = val?.trim();
      return trimmed && trimmed.length > 0 ? trimmed : undefined;
    }),
});

export const createPhongSchema = z
  .object({
    tenPhong: tenPhongField,
    khuDay: khuDayField,
    danhSachKhuDay: z
      .array(khuDayField, { error: 'Danh sách khu hoặc tầng không hợp lệ.' })
      .min(1, 'Danh sách khu hoặc tầng phải có ít nhất 1 mục.')
      .max(50, 'Chỉ có thể tạo tối đa 50 tầng mỗi lần.')
      .optional(),
    laDayMoi: z.boolean().optional(),
    laTangMoi: z.boolean().optional(),
    dienTich: dienTichField,
    soNguoiToiDa: soNguoiToiDaField,
    giaThueNiemYet: giaThueNiemYetField,
    ghiChu: ghiChuField,
    soLuong: z
      .number({ error: 'Số lượng phòng tạo phải là số nguyên.' })
      .int('Số lượng phòng tạo phải là số nguyên.')
      .min(1, 'Số lượng phòng tạo phải từ 1 trở lên.')
      .max(200, 'Chỉ được tạo tối đa 200 phòng mỗi lần.')
      .default(1),
  })
  .superRefine((data, ctx) => {
    if (data.danhSachKhuDay) {
      if (data.danhSachKhuDay.length * data.soLuong > 200) {
        ctx.addIssue({
          code: 'custom',
          path: ['soLuong'],
          message: 'Tổng số phòng tạo cùng lúc tối đa 200 phòng.',
        });
      }
      const seen = new Set<string>();
      for (let i = 0; i < data.danhSachKhuDay.length; i += 1) {
        const key = normalizeCompareText(data.danhSachKhuDay[i]!);
        if (seen.has(key)) {
          ctx.addIssue({
            code: 'custom',
            path: ['danhSachKhuDay', i],
            message: 'Các tầng cần tạo không được trùng tên.',
          });
        }
        seen.add(key);
      }
    }
  });

export type CreatePhongInput = z.infer<typeof createPhongSchema>;

const updatePhongBodySchema = z
  .object({
    tenPhong: tenPhongField.optional(),
    khuDay: khuDayField.optional(),
    dienTich: dienTichField,
    soNguoiToiDa: soNguoiToiDaField.optional(),
    giaThueNiemYet: giaThueNiemYetField.optional(),
    ghiChu: ghiChuField,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một thông tin cần cập nhật.',
  });

export type UpdatePhongInput = z.infer<typeof updatePhongBodySchema>;

export function parseUpdatePhongInput(body: unknown): UpdatePhongInput {
  if (typeof body === 'object' && body !== null && ('trangThai' in body || 'ghiChuGiuCho' in body)) {
    throw new AppError(
      400,
      'KHONG_DUOC_SUA_TRANG_THAI_TRUC_TIEP',
      'Không được chỉnh sửa trực tiếp trạng thái phòng hoặc ghi chú giữ chỗ tại đây.',
    );
  }
  return updatePhongBodySchema.parse(body);
}

export const giuChoSchema = z
  .object({
    ghiChuGiuCho: optionalTrimmedText(255, 'Ghi chú giữ chỗ'),
  })
  .strict();

export const deletePhongsBatchSchema = z
  .object({
    maPhongList: z
      .array(z.number().int('Mã phòng không hợp lệ.').positive('Mã phòng không hợp lệ.'))
      .min(1, 'Vui lòng chọn ít nhất một phòng để xóa.')
      .max(200, 'Chỉ có thể xóa tối đa 200 phòng mỗi lần.'),
  })
  .strict();

export const renameDaySchema = z
  .object({
    tenDayCu: z
      .string({ error: 'Vui lòng chọn dãy cần đổi tên.' })
      .trim()
      .min(1, 'Tên dãy hiện tại không được để trống.')
      .max(50, 'Tên dãy tối đa 50 ký tự.'),
    tenDayMoi: z
      .string({ error: 'Vui lòng nhập tên dãy mới.' })
      .trim()
      .min(1, 'Tên dãy mới không được để trống.')
      .max(50, 'Tên dãy tối đa 50 ký tự.')
      .refine((val) => !val.includes(KHU_DAY_TANG_SEPARATOR), {
        message: `Tên dãy không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`,
      }),
    tienToPhongMoi: optionalTrimmedText(30, 'Tiền tố tên phòng'),
  })
  .strict()
  .refine((data) => data.tenDayCu !== data.tenDayMoi || Boolean(data.tienToPhongMoi), {
    message: 'Vui lòng đổi tên dãy hoặc nhập tiền tố tên phòng mới.',
  });

export type RenameDayInput = z.infer<typeof renameDaySchema>;

export const renameTangSchema = z
  .object({
    tenDay: z
      .string({ error: 'Vui lòng chọn dãy.' })
      .trim()
      .min(1, 'Tên dãy không được để trống.')
      .max(50, 'Tên dãy tối đa 50 ký tự.'),
    tenTangCu: z
      .string({ error: 'Vui lòng chọn tầng cần đổi tên.' })
      .trim()
      .min(1, 'Tên tầng hiện tại không được để trống.')
      .max(40, 'Tên tầng tối đa 40 ký tự.'),
    tenTangMoi: z
      .string({ error: 'Vui lòng nhập tên tầng mới.' })
      .trim()
      .min(1, 'Tên tầng mới không được để trống.')
      .max(40, 'Tên tầng tối đa 40 ký tự.')
      .refine((val) => !val.includes(KHU_DAY_TANG_SEPARATOR), {
        message: `Tên tầng không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`,
      }),
  })
  .strict()
  .superRefine((data, ctx) => {
    const cleanNew = collapseSpaces(data.tenTangMoi);
    if (collapseSpaces(data.tenTangCu) === cleanNew) {
      ctx.addIssue({
        code: 'custom',
        path: ['tenTangMoi'],
        message: 'Tên tầng mới phải khác tên tầng hiện tại.',
      });
    }
    const combinedLen = data.tenDay.length + KHU_DAY_TANG_SEPARATOR.length + cleanNew.length;
    if (combinedLen > 50) {
      ctx.addIssue({
        code: 'custom',
        path: ['tenTangMoi'],
        message: 'Tên dãy và tầng ghép lại vượt quá 50 ký tự, vui lòng rút ngắn.',
      });
    }
  });

export type RenameTangInput = z.infer<typeof renameTangSchema>;

export const deleteZoneSchema = z
  .object({
    tenDay: z
      .string({ error: 'Vui lòng chọn dãy cần xóa.' })
      .trim()
      .min(1, 'Tên dãy không được để trống.')
      .max(50, 'Tên dãy tối đa 50 ký tự.'),
    tenTang: optionalTrimmedText(40, 'Tên tầng'),
    chiKhongTang: z.boolean().optional(),
  })
  .strict();

export type DeleteZoneInput = z.infer<typeof deleteZoneSchema>;

export const adjustRentBatchSchema = z
  .object({
    maPhongList: z
      .array(positiveId('Mã phòng'))
      .min(1, 'Vui lòng chọn ít nhất một phòng.')
      .max(200, 'Chỉ có thể điều chỉnh tối đa 200 phòng mỗi lần.'),
    kieuDieuChinh: z.enum(['DAT_GIA_MOI', 'TANG_GIAM'], {
      error: 'Kiểu điều chỉnh giá thuê không hợp lệ.',
    }),
    giaTri: z
      .number({ error: 'Giá trị điều chỉnh phải là số nguyên đồng.' })
      .int('Giá trị điều chỉnh phải là số nguyên đồng.')
      .min(-999_999_999_999, 'Giá trị điều chỉnh vượt quá giới hạn.')
      .max(999_999_999_999, 'Giá trị điều chỉnh vượt quá giới hạn.'),
    apDungHopDongDangThue: z.boolean().default(false),
    lyDo: optionalTrimmedText(255, 'Lý do điều chỉnh'),
    guiThongBao: z.boolean().default(false),
    tieuDeThongBao: optionalTrimmedText(150, 'Tiêu đề thông báo'),
    noiDungThongBao: optionalTrimmedText(1000, 'Nội dung thông báo'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.kieuDieuChinh === 'DAT_GIA_MOI' && data.giaTri < 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['giaTri'],
        message: 'Giá thuê mới không được âm.',
      });
    }
    if (data.kieuDieuChinh === 'TANG_GIAM' && data.giaTri === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['giaTri'],
        message: 'Số tiền tăng/giảm phải khác 0.',
      });
    }
    if (data.apDungHopDongDangThue && !data.lyDo) {
      ctx.addIssue({
        code: 'custom',
        path: ['lyDo'],
        message: 'Vui lòng nhập lý do điều chỉnh giá thuê.',
      });
    }
  });

export type AdjustRentBatchInput = z.infer<typeof adjustRentBatchSchema>;
