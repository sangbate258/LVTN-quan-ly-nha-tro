import type { LoaiThongBao } from '@lvtn/shared';
import type { DbClient } from '../../lib/prisma.js';

export interface CreateNotificationInput {
  maNhaTro: number;
  loaiThongBao: LoaiThongBao;
  tieuDe: string;
  noiDung: string;
  maDoiTuong?: number | null;
  recipientAccountIds: number[];
}

/** Lưu thông báo vào CSDL trước; bỏ qua người nhận trùng hoặc rỗng. */
export async function createNotificationInTx(
  tx: DbClient,
  input: CreateNotificationInput,
): Promise<number | null> {
  const uniqueIds = Array.from(
    new Set(input.recipientAccountIds.filter((id) => Number.isInteger(id) && id > 0)),
  );
  if (uniqueIds.length === 0) {
    return null;
  }

  const created = await tx.thongBao.create({
    data: {
      maNhaTro: input.maNhaTro,
      loaiThongBao: input.loaiThongBao,
      tieuDe: input.tieuDe,
      noiDung: input.noiDung,
      maDoiTuong: input.maDoiTuong ?? null,
      nguoiNhan: {
        createMany: {
          data: uniqueIds.map((maTaiKhoan) => ({ maTaiKhoan })),
        },
      },
    },
    select: { maThongBao: true },
  });

  // Quy ước triển khai §Log an toàn: đẩy thông báo ngoài thiết bị nếu lỗi không làm hỏng nghiệp vụ.
  return created.maThongBao;
}
