import type { LoaiThongBao } from '@lvtn/shared';
import { prisma } from './prisma.js';

export interface PushPayload {
  maThongBao: number;
  maNhaTro: number;
  loaiThongBao: LoaiThongBao;
  tieuDe: string;
  noiDung: string;
  maDoiTuong: number | null;
}

export interface PushSender {
  send(tokens: string[], payload: PushPayload): Promise<void>;
}

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_TOKEN_REGEX = /^Expo(?:nent)?PushToken\[.+\]$/;
const EXPO_CHUNK_SIZE = 100;

interface ExpoPushTicket {
  status?: string;
  message?: string;
  details?: { error?: string };
}

const defaultPushSender: PushSender = {
  async send(tokens, payload) {
    if (tokens.length === 0 || process.env.NODE_ENV === 'test') {
      return;
    }

    const validTokens = tokens.filter((t) => EXPO_PUSH_TOKEN_REGEX.test(t));
    if (validTokens.length === 0) {
      if (process.env.NODE_ENV !== 'production') {
        console.info(
          `[DEV PUSH] Bỏ qua thông báo #${payload.maThongBao}: không có Expo Push Token hợp lệ.`,
        );
      }
      return;
    }

    const invalidTokens = new Set<string>();
    for (let i = 0; i < validTokens.length; i += EXPO_CHUNK_SIZE) {
      const chunk = validTokens.slice(i, i + EXPO_CHUNK_SIZE);
      const messages = chunk.map((to) => ({
        to,
        sound: 'default',
        title: payload.tieuDe,
        body: payload.noiDung,
        data: {
          maThongBao: payload.maThongBao,
          maNhaTro: payload.maNhaTro,
          loaiThongBao: payload.loaiThongBao,
          maDoiTuong: payload.maDoiTuong,
        },
      }));

      try {
        const res = await fetch(EXPO_PUSH_ENDPOINT, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(messages),
          signal: AbortSignal.timeout(5000),
        });

        if (!res.ok) {
          console.warn(`[PUSH_WARN] Thông báo #${payload.maThongBao}: Expo Push API lỗi HTTP ${res.status}`);
          continue;
        }

        const body = (await res.json().catch(() => null)) as {
          data?: ExpoPushTicket[];
        } | null;
        for (const [idx, ticket] of (body?.data ?? []).entries()) {
          if (ticket.status !== 'error') continue;
          const token = chunk[idx];
          if (ticket.details?.error === 'DeviceNotRegistered' && token) {
            invalidTokens.add(token);
          } else {
            console.warn(
              `[PUSH_WARN] Thông báo #${payload.maThongBao}:`,
              ticket.message ?? 'Expo Push trả về ticket lỗi',
            );
          }
        }
      } catch (err: unknown) {
        console.warn(
          `[PUSH_WARN] Thông báo #${payload.maThongBao} chunk ${i}:`,
          err instanceof Error ? err.message : 'Unknown error',
        );
      }
    }

    if (invalidTokens.size > 0) {
      await prisma.taiKhoan
        .updateMany({
          where: { maThietBiNhanThongBao: { in: Array.from(invalidTokens) } },
          data: { maThietBiNhanThongBao: null },
        })
        .catch(() => undefined);
    }
  },
};

let activePushSender: PushSender = defaultPushSender;

export function getPushSender(): PushSender {
  return activePushSender;
}

export function setPushSenderForTest(sender: PushSender): void {
  activePushSender = sender;
}

export function resetPushSender(): void {
  activePushSender = defaultPushSender;
}
