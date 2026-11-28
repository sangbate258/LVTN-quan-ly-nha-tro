import assert from 'node:assert/strict';

import { ApiError, authRequest, isOtpSessionError, resendOtp, type OtpRequired } from '../mobile/src/lib/api';

for (const code of ['OTP_TOKEN_KHONG_HOP_LE', 'PHIEN_DANG_KY_HET_HAN']) {
  assert.equal(isOtpSessionError(new ApiError(401, code, '')), true, code);
}

for (const [status, code] of [
  [400, 'OTP_HET_HAN'],
  [400, 'OTP_KHONG_DUNG'],
  [401, 'HTTP_ERROR'],
  [429, 'GUI_OTP_QUA_NHANH'],
  [0, 'NETWORK_ERROR'],
] as const) {
  assert.equal(isOtpSessionError(new ApiError(status, code, '')), false, code);
}

async function checkResend() {
  process.env.EXPO_PUBLIC_API_URL = 'http://otp.test';
  const timing = { guiLaiSauGiay: 60, hetHanSauGiay: 300 };
  const fresh: OtpRequired = { canXacMinhOtp: true, otpToken: 'new-token', ...timing };
  const renew = () => authRequest<OtpRequired>('/register/request-otp', { soDienThoai: '0900000000' });
  const mockResend = (status: number, data: object) => {
    const paths: string[] = [];
    globalThis.fetch = async (input) => {
      const path = new URL(String(input)).pathname;
      paths.push(path);
      return path === '/api/auth/otp/resend' ? Response.json(data, { status }) : Response.json(fresh);
    };
    return paths;
  };

  let paths = mockResend(200, timing);
  assert.deepEqual(await resendOtp('old-token', renew), { ...fresh, otpToken: 'old-token' });
  assert.deepEqual(paths, ['/api/auth/otp/resend']);

  for (const code of ['OTP_TOKEN_KHONG_HOP_LE', 'PHIEN_DANG_KY_HET_HAN']) {
    paths = mockResend(401, { error: { code } });
    assert.deepEqual(await resendOtp('old-token', renew), fresh);
    assert.deepEqual(paths, ['/api/auth/otp/resend', '/api/auth/register/request-otp']);
  }

  paths = mockResend(429, { error: { code: 'GUI_OTP_QUA_NHANH', details: { guiLaiSauGiay: 2 } } });
  await assert.rejects(resendOtp('old-token', renew), { code: 'GUI_OTP_QUA_NHANH', details: { guiLaiSauGiay: 2 } });
  assert.deepEqual(paths, ['/api/auth/otp/resend']);
}

checkResend().then(() => {
  console.log('Gửi lại OTP với phiên còn hạn, phiên hết hạn và giới hạn gửi: đạt.');
}).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
