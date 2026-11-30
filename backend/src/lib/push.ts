import type { LoaiThongBao } from '@lvtn/shared';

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

const defaultPushSender: PushSender = {
  async send(tokens, payload) {
    if (tokens.length === 0) {
      return;
    }
    if (process.env.NODE_ENV === 'production') {
      console.info(
        `[PUSH] Đã ghi nhận đẩy thông báo #${payload.maThongBao} (${payload.loaiThongBao}) tới ${tokens.length} thiết bị.`,
      );
      return;
    }
    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[DEV PUSH] Thông báo #${payload.maThongBao} (${payload.loaiThongBao}) tới ${tokens.length} thiết bị: ${payload.tieuDe}`,
      );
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
