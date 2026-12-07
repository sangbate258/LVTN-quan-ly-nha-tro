import { VaiTro } from '@lvtn/shared';
import * as SecureStore from 'expo-secure-store';

import {
  ApiError,
  authRequest,
  createSessionClient,
  isOtpSessionError,
  resendOtp,
  type OtpRequired,
  type Session,
} from '@/lib/api';
import { readRefreshToken } from '@/lib/auth-storage';

function makeSession(tag: string): Session {
  return {
    accessToken: `access-${tag}`,
    refreshToken: `refresh-${tag}`,
    vaiTro: VaiTro.CHU_TRO,
    taiKhoan: {
      maTaiKhoan: 1,
      hoTen: `User ${tag}`,
      soDienThoai: '0900000001',
      laChuTro: true,
      laKhachThue: false,
    },
  };
}

describe('api session client, OTP recovery & SecureStore safety', () => {
  const originalFetch = globalThis.fetch;
  const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'http://otp.test';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
  });

  test('resendOtp phục hồi phiên OTP hết hạn và giữ nguyên giới hạn 429', async () => {
    for (const code of ['OTP_TOKEN_KHONG_HOP_LE', 'PHIEN_DANG_KY_HET_HAN']) {
      expect(isOtpSessionError(new ApiError(401, code, ''))).toBe(true);
    }
    for (const [status, code] of [
      [400, 'OTP_HET_HAN'],
      [400, 'OTP_KHONG_DUNG'],
      [401, 'HTTP_ERROR'],
      [429, 'GUI_OTP_QUA_NHANH'],
      [0, 'NETWORK_ERROR'],
    ] as const) {
      expect(isOtpSessionError(new ApiError(status, code, ''))).toBe(false);
    }

    const timing = { guiLaiSauGiay: 60, hetHanSauGiay: 300 };
    const fresh: OtpRequired = { canXacMinhOtp: true, otpToken: 'new-token', ...timing };
    const renew = () =>
      authRequest<OtpRequired>('/register/request-otp', { soDienThoai: '0900000000' });

    const mockResend = (status: number, data: object) => {
      const paths: string[] = [];
      globalThis.fetch = jest.fn(async (input) => {
        const path = new URL(String(input)).pathname;
        paths.push(path);
        return path === '/api/auth/otp/resend'
          ? Response.json(data, { status })
          : Response.json(fresh);
      }) as typeof fetch;
      return paths;
    };

    let paths = mockResend(200, timing);
    await expect(resendOtp('old-token', renew)).resolves.toEqual({ ...fresh, otpToken: 'old-token' });
    expect(paths).toEqual(['/api/auth/otp/resend']);

    for (const code of ['OTP_TOKEN_KHONG_HOP_LE', 'PHIEN_DANG_KY_HET_HAN']) {
      paths = mockResend(401, { error: { code } });
      await expect(resendOtp('old-token', renew)).resolves.toEqual(fresh);
      expect(paths).toEqual(['/api/auth/otp/resend', '/api/auth/register/request-otp']);
    }

    paths = mockResend(429, { error: { code: 'GUI_OTP_QUA_NHANH', details: { guiLaiSauGiay: 2 } } });
    await expect(resendOtp('old-token', renew)).rejects.toMatchObject({
      code: 'GUI_OTP_QUA_NHANH',
      details: { guiLaiSauGiay: 2 },
    });
    expect(paths).toEqual(['/api/auth/otp/resend']);
  });

  test('signOut xóa phiên cục bộ ngay trước khi gửi POST /api/auth/logout và chịu lỗi mạng', async () => {
    const persisted: (Session | null)[] = [];
    const client = createSessionClient(async (s) => {
      persisted.push(s);
    });
    await client.setSession(makeSession('initial'));

    let resolveLogout: (() => void) | undefined;
    globalThis.fetch = jest.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveLogout = () => resolve(Response.json({ ok: true }));
        }),
    ) as typeof fetch;

    const signOutPromise = client.signOut();
    for (let i = 0; i < 10 && !resolveLogout; i += 1) {
      await Promise.resolve();
    }
    expect(persisted[persisted.length - 1]).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    resolveLogout?.();
    await signOutPromise;

    await client.setSession(makeSession('network-down'));
    globalThis.fetch = jest.fn(() => Promise.reject(new Error('Network down'))) as typeof fetch;
    await expect(client.signOut()).resolves.toBeUndefined();
    expect(persisted[persisted.length - 1]).toBeNull();
  });

  test('refreshMe giữ nguyên generation để không làm rớt request khác đang chạy song song', async () => {
    const persisted = { current: null as Session | null };
    const client = createSessionClient(async (s) => {
      persisted.current = s;
    });
    await client.setSession(makeSession('1'));

    let resolveRefreshFirst!: (res: Response) => void;
    let firstHitCount = 0;

    globalThis.fetch = jest.fn((input) => {
      const pathname = new URL(String(input)).pathname;
      if (pathname === '/api/protected') {
        firstHitCount += 1;
        if (firstHitCount === 1) {
          return Promise.resolve(
            Response.json({ error: { code: 'TOKEN_EXPIRED', message: 'Hết hạn' } }, { status: 401 }),
          );
        }
        return Promise.resolve(Response.json({ ok: true }));
      }
      if (pathname === '/api/auth/refresh') {
        return new Promise<Response>((resolve) => {
          resolveRefreshFirst = resolve;
        });
      }
      if (pathname === '/api/account/me') {
        return Promise.resolve(
          Response.json({
            ...makeSession('1').taiKhoan,
            hoTen: 'Tên Mới',
          }),
        );
      }
      return Promise.resolve(Response.json({}));
    }) as typeof fetch;

    const parallelReq = client.request<{ ok: boolean }>('/api/protected');
    await Promise.resolve();
    await client.refreshMe();
    expect(persisted.current?.taiKhoan.hoTen).toBe('Tên Mới');

    resolveRefreshFirst(Response.json(makeSession('2')));
    await expect(parallelReq).resolves.toEqual({ ok: true });
    expect(persisted.current?.accessToken).toBe('access-2');
  });

  test('setSession(null) xóa refreshInFlight cũ để phiên đăng nhập mới không nhận nhầm kết quả cũ', async () => {
    const client = createSessionClient(async () => undefined);
    await client.setSession(makeSession('old'));

    let resolveOldRefresh!: (res: Response) => void;
    globalThis.fetch = jest.fn(() => {
      if (!resolveOldRefresh) {
        return new Promise<Response>((resolve) => {
          resolveOldRefresh = resolve;
        });
      }
      return Promise.resolve(Response.json(makeSession('new-refreshed')));
    }) as typeof fetch;

    const oldRefreshPromise = client.refresh('refresh-old');
    await client.setSession(null);

    const freshRefreshPromise = client.refresh('refresh-new');
    expect(freshRefreshPromise).not.toBe(oldRefreshPromise);

    resolveOldRefresh(Response.json(makeSession('stale-refreshed')));
    await expect(oldRefreshPromise).resolves.toMatchObject({ accessToken: 'access-stale-refreshed' });
    await expect(freshRefreshPromise).resolves.toMatchObject({ accessToken: 'access-new-refreshed' });
  });

  test('readRefreshToken nuốt lỗi đọc/ghi SecureStore và trả null an toàn khi dữ liệu hỏng', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('Keystore locked'));
    await expect(readRefreshToken()).resolves.toBeNull();

    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('{broken-json');
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(new Error('Delete failed'));
    await expect(readRefreshToken()).resolves.toBeNull();
  });
});
