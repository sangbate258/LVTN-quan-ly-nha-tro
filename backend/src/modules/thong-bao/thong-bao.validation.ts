import { OPERATIONS_CONFIG } from '@lvtn/shared';
import { z } from 'zod';

export const createThongBaoChungSchema = z
  .object({
    tieuDe: z
      .string({ error: 'Vui lòng nhập tiêu đề thông báo.' })
      .trim()
      .min(1, 'Vui lòng nhập tiêu đề thông báo.')
      .max(
        OPERATIONS_CONFIG.THONG_BAO_TIEU_DE_MAX_LENGTH,
        `Tiêu đề tối đa ${OPERATIONS_CONFIG.THONG_BAO_TIEU_DE_MAX_LENGTH} ký tự.`,
      ),
    noiDung: z
      .string({ error: 'Vui lòng nhập nội dung thông báo.' })
      .trim()
      .min(1, 'Vui lòng nhập nội dung thông báo.')
      .max(
        OPERATIONS_CONFIG.THONG_BAO_NOI_DUNG_MAX_LENGTH,
        `Nội dung tối đa ${OPERATIONS_CONFIG.THONG_BAO_NOI_DUNG_MAX_LENGTH} ký tự.`,
      ),
    phamVi: z.enum(['TAT_CA_PHONG', 'THEO_PHONG'], {
      error: 'Phạm vi gửi thông báo không hợp lệ.',
    }),
    danhSachMaPhong: z
      .array(z.number().int().min(1, 'Mã phòng không hợp lệ.'))
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.phamVi === 'THEO_PHONG' &&
      (!data.danhSachMaPhong || data.danhSachMaPhong.length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['danhSachMaPhong'],
        message: 'Vui lòng chọn ít nhất một phòng khi gửi thông báo theo phòng.',
      });
    }
  });

export type CreateThongBaoChungInput = z.infer<typeof createThongBaoChungSchema>;

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export const listThongBaoQuerySchema = z.object({
  chiChuaDoc: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional()),
  maNhaTro: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional()),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).optional()),
});

export type ListThongBaoQuery = z.infer<typeof listThongBaoQuerySchema>;
