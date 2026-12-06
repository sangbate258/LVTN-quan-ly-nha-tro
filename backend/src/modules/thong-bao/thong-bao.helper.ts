import type { LoaiThongBao } from '@lvtn/shared';
import { registerPostCommitHook, type DbClient } from '../../lib/prisma.js';
import { getPushSender, type PushPayload } from '../../lib/push.js';

export interface CreateNotificationInput {
  maNhaTro: number;
  loaiThongBao: LoaiThongBao;
  tieuDe: string;
  noiDung: string;
  maDoiTuong?: number | null;
  recipientAccountIds: number[];
}

export async function dispatchPushBestEffort(tokens: string[], payload: PushPayload): Promise<void> {
  const uniqueTokens = Array.from(
    new Set(tokens.map((token) => token.trim()).filter((token) => token.length > 0)),
  );
  if (uniqueTokens.length === 0) {
    return;
  }

  try {
    await getPushSender().send(uniqueTokens, payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi không xác định';
    console.warn(`[PUSH WARN] Không thể đẩy thông báo #${payload.maThongBao}: ${message}`);
  }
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

  const deviceRows = await tx.taiKhoan.findMany({
    where: {
      maTaiKhoan: { in: uniqueIds },
      maThietBiNhanThongBao: { not: null },
    },
    select: { maThietBiNhanThongBao: true },
  });
  const tokens = deviceRows
    .map((row) => row.maThietBiNhanThongBao ?? '')
    .filter((token) => token.trim().length > 0);

  // Chỉ đẩy thông báo sau khi transaction DB commit thành công để tránh push ma nếu rollback.
  registerPostCommitHook(() =>
    dispatchPushBestEffort(tokens, {
      maThongBao: created.maThongBao,
      maNhaTro: input.maNhaTro,
      loaiThongBao: input.loaiThongBao,
      tieuDe: input.tieuDe,
      noiDung: input.noiDung,
      maDoiTuong: input.maDoiTuong ?? null,
    }),
  );

  return created.maThongBao;
}
