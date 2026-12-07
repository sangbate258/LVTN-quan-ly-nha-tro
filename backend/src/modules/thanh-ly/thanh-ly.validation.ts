import { HOP_DONG_CONFIG } from '@lvtn/shared';
import { z } from 'zod';
import { isoDateOnlySchema, optionalTrimmedText } from '../../lib/validation.js';
import {
  imageListSchema,
  nonNegativeIntSchema,
  optionalIsoDateOnlySchema,
  optionalMeterImagesSchema,
} from '../hop-dong/hop-dong.validation.js';

export const yeuCauTraPhongSchema = z.object({
  ngayDuKienTra: isoDateOnlySchema('Ngày dự kiến trả phòng'),
});

export const setNgayChamDutSchema = z.object({
  ngayChamDut: isoDateOnlySchema('Ngày chấm dứt hợp đồng'),
});

export const createThanhLySchema = z.object({
  ngayBanGiaoTra: optionalIsoDateOnlySchema('Ngày bàn giao trả phòng'),
  ghiChuBanGiaoTra: optionalTrimmedText(1000, 'Ghi chú bàn giao trả phòng'),
  hinhAnhBanGiaoTra: imageListSchema('Ảnh bàn giao trả phòng')
    .max(
      HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP,
      `Ảnh bàn giao trả phòng chỉ được đính kèm tối đa ${HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP} ảnh.`,
    )
    .default([]),
  chiSoDienCuoi: nonNegativeIntSchema('Chỉ số điện cuối kỳ').nullable().optional(),
  chiSoNuocCuoi: nonNegativeIntSchema('Chỉ số nước cuối kỳ').nullable().optional(),
  hinhAnhDienCuoi: optionalMeterImagesSchema('Ảnh công tơ điện cuối kỳ'),
  hinhAnhNuocCuoi: optionalMeterImagesSchema('Ảnh công tơ nước cuối kỳ'),
});

export type CreateThanhLyInput = z.infer<typeof createThanhLySchema>;
