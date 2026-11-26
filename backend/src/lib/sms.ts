import type { MucDichOtp } from '@lvtn/shared';
import { AppError } from './errors.js';

export interface SmsSender {
  sendOtp(soDienThoai: string, maOtp: string, mucDich: MucDichOtp): Promise<void>;
}

const defaultSmsSender: SmsSender = {
  async sendOtp(soDienThoai, maOtp, mucDich) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError(
        503,
        'DICH_VU_SMS_KHONG_KHA_DUNG',
        'Dịch vụ gửi mã OTP hiện không khả dụng, vui lòng thử lại sau.',
      );
    }
    console.info(`[DEV SMS] Gửi mã OTP ${maOtp} (${mucDich}) tới ${soDienThoai}`);
  },
};

let activeSmsSender: SmsSender = defaultSmsSender;

export function getSmsSender(): SmsSender {
  return activeSmsSender;
}

export function setSmsSenderForTest(sender: SmsSender): void {
  activeSmsSender = sender;
}

export function resetSmsSender(): void {
  activeSmsSender = defaultSmsSender;
}
