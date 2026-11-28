import type { VaiTro } from '@lvtn/shared';

export interface Session {
  accessToken: string;
  refreshToken: string;
  vaiTro: VaiTro;
  taiKhoan: { maTaiKhoan: number; hoTen: string; soDienThoai: string };
}

export interface OtpTiming {
  guiLaiSauGiay: number;
  hetHanSauGiay: number;
}

export interface OtpRequired extends OtpTiming {
  canXacMinhOtp: true;
  otpToken: string;
}

export type LoginResult = OtpRequired | (Session & { canXacMinhOtp: false });
export type OtpResult = Session | { resetToken: string; hetHanSauGiay: number };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

async function apiRequest<T>(
  path: string,
  body?: object,
  accessToken?: string,
): Promise<T> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new ApiError(0, 'MISSING_API_URL', 'Chưa cấu hình địa chỉ máy chủ.');
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(baseUrl + path, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        response.status,
        data?.error?.code ?? 'HTTP_ERROR',
        data?.error?.message ?? 'Máy chủ trả về lỗi. Vui lòng thử lại.',
        data?.error?.details,
      );
    }
    if (data === null) {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'Máy chủ trả về dữ liệu không hợp lệ.');
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.');
  } finally {
    clearTimeout(timer);
  }
}

export function authRequest<T>(path: string, body: object) {
  return apiRequest<T>(`/api/auth${path}`, body);
}

export function createSessionClient(persist: (session: Session | null) => Promise<void>) {
  let session: Session | null = null;
  let refreshInFlight: Promise<Session> | undefined;
  let generation = 0;

  async function save(next: Session | null) {
    await persist(next);
    session = next;
  }

  async function setSession(next: Session | null) {
    generation++;
    await save(next);
  }

  function refresh(refreshToken: string) {
    if (refreshInFlight) return refreshInFlight;
    const startedAt = generation;
    refreshInFlight = authRequest<Session>('/refresh', { refreshToken })
      .then(async (next) => {
        if (startedAt === generation) await save(next);
        return next;
      })
      .catch(async (error: unknown) => {
        if (startedAt === generation && error instanceof ApiError &&
            (error.status === 401 || error.status === 403)) {
          await save(null);
        }
        throw error;
      })
      .finally(() => { refreshInFlight = undefined; });
    return refreshInFlight;
  }

  async function authenticated<T>(send: (current: Session) => Promise<T>) {
    const original = session;
    if (!original) throw new ApiError(401, 'NO_SESSION', 'Vui lòng đăng nhập.');
    const startedAt = generation;
    try {
      return await send(original);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 ||
          startedAt !== generation || !session) throw error;
      const next = session === original ? await refresh(original.refreshToken) : session;
      if (startedAt !== generation) throw error;
      return send(next);
    }
  }

  return {
    refresh,
    setSession,
    request<T>(path: string, body?: object) {
      return authenticated((current) => apiRequest<T>(path, body, current.accessToken));
    },
    async signOut() {
      try {
        await authenticated((current) => apiRequest('/api/auth/logout', {
          refreshToken: current.refreshToken,
        }, current.accessToken));
      } finally {
        if (refreshInFlight) await refreshInFlight.catch(() => undefined);
        await setSession(null);
      }
    },
  };
}
