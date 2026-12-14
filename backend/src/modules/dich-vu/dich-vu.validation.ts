import { CachTinhDichVu, LoaiDichVu, TrangThaiDichVu } from '@lvtn/shared';
import { z } from 'zod';
import { emptyToUndefined, optionalTrimmedText } from '../../lib/validation.js';

const donGiaField = z
  .number({ error: 'Đơn giá phải là số nguyên.' })
  .int('Đơn giá phải là số nguyên đồng.')
  .min(0, 'Đơn giá không được âm.')
  .max(999_999_999_999, 'Đơn giá vượt quá giới hạn.');

export const listDichVuQuerySchema = z.object({
  trangThai: z.preprocess(
    emptyToUndefined,
    z
      .enum([TrangThaiDichVu.DANG_DUNG, TrangThaiDichVu.NGUNG], {
        error: 'Trạng thái dịch vụ không hợp lệ.',
      })
      .optional(),
  ),
});

export const createDichVuSchema = z
  .object({
    tenDichVu: z
      .string({ error: 'Vui lòng nhập tên dịch vụ.' })
      .trim()
      .min(1, 'Tên dịch vụ không được để trống.')
      .max(100, 'Tên dịch vụ tối đa 100 ký tự.')
      .optional(),
    loaiDichVu: z.enum([LoaiDichVu.DIEN, LoaiDichVu.NUOC, LoaiDichVu.KHAC], {
      error: 'Loại dịch vụ không hợp lệ.',
    }),
    cachTinh: z.enum(
      [CachTinhDichVu.THEO_CHI_SO, CachTinhDichVu.THEO_SO_SUAT, CachTinhDichVu.CO_DINH_THANG],
      { error: 'Cách tính dịch vụ không hợp lệ.' },
    ),
    donViTinh: z
      .string({ error: 'Vui lòng nhập đơn vị tính.' })
      .trim()
      .min(1, 'Đơn vị tính không được để trống.')
      .max(30, 'Đơn vị tính tối đa 30 ký tự.'),
    donGia: donGiaField,
    apDungMaHopDong: z.array(z.number().int().positive()).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.loaiDichVu === LoaiDichVu.KHAC && !data.tenDichVu) {
      ctx.addIssue({ code: 'custom', path: ['tenDichVu'], message: 'Vui lòng nhập tên dịch vụ.' });
    }
    if (data.loaiDichVu === LoaiDichVu.DIEN && data.cachTinh !== CachTinhDichVu.THEO_CHI_SO) {
      ctx.addIssue({
        code: 'custom',
        path: ['cachTinh'],
        message: 'Dịch vụ điện chỉ áp dụng cách tính theo chỉ số công tơ.',
      });
    }
    if (data.loaiDichVu === LoaiDichVu.KHAC && data.cachTinh === CachTinhDichVu.THEO_CHI_SO) {
      ctx.addIssue({
        code: 'custom',
        path: ['cachTinh'],
        message: 'Cách tính theo chỉ số công tơ chỉ áp dụng cho điện và nước.',
      });
    }
  });

export const updateDichVuSchema = z
  .object({
    tenDichVu: z
      .string({ error: 'Tên dịch vụ không hợp lệ.' })
      .trim()
      .min(1, 'Tên dịch vụ không được để trống.')
      .max(100, 'Tên dịch vụ tối đa 100 ký tự.')
      .optional(),
    cachTinh: z
      .enum(
        [CachTinhDichVu.THEO_CHI_SO, CachTinhDichVu.THEO_SO_SUAT, CachTinhDichVu.CO_DINH_THANG],
        { error: 'Cách tính dịch vụ không hợp lệ.' },
      )
      .optional(),
    donViTinh: z
      .string({ error: 'Đơn vị tính không hợp lệ.' })
      .trim()
      .min(1, 'Đơn vị tính không được để trống.')
      .max(30, 'Đơn vị tính tối đa 30 ký tự.')
      .optional(),
    donGia: donGiaField.optional(),
    apDungMaHopDong: z.array(z.number().int().positive()).max(500).optional(),
    lyDo: optionalTrimmedText(255, 'Lý do điều chỉnh giá'),
  })
  .strict()
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Vui lòng cung cấp ít nhất một thông tin cần cập nhật.',
  });

export type UpdateDichVuInput = z.infer<typeof updateDichVuSchema>;
