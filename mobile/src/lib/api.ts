import type { VaiTro } from '@lvtn/shared';
import { Platform } from 'react-native';

export type UploadFolder = 'hop-dong' | 'chi-so' | 'thanh-toan' | 'su-co';

export interface PickedImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface Account {
  maTaiKhoan: number;
  hoTen: string;
  soDienThoai: string;
  laChuTro: boolean;
  laKhachThue: boolean;
}

type SessionTokens = { accessToken: string; refreshToken: string };

export interface Session extends SessionTokens {
  vaiTro: VaiTro;
  taiKhoan: Account;
}

interface ChangePasswordInput {
  matKhauHienTai: string;
  matKhauMoi: string;
  xacNhanMatKhauMoi: string;
}

interface ReAuthResult {
  reAuthToken: string;
  hetHanSauGiay: number;
}

export interface DeleteAccountPreview {
  cheDoXoa: 'XOA_TAI_KHOAN' | 'XOA_VAI_TRO_CHU_TRO';
  giuTaiKhoanKhachThue: boolean;
  coTheXoa: boolean;
  lyDoChan: string | null;
  thongKe: {
    soNhaTro: number;
    soPhong: number;
    soPhongDangThue: number;
    soPhongGiuCho: number;
    soHopDongHieuLuc: number;
    soHopDongCu: number;
    soGiaoDichNganHang: number;
  };
}

export interface DeleteAccountResult {
  ok: true;
  hanhDong: 'DA_XOA_TAI_KHOAN' | 'CHUYEN_KHACH_THUE';
  session: Session | null;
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

export function isOtpSessionError(error: unknown) {
  return error instanceof ApiError &&
    (error.code === 'OTP_TOKEN_KHONG_HOP_LE' || error.code === 'PHIEN_DANG_KY_HET_HAN');
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export function getApiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') ?? '';
}

export function resolveUploadUrl(path: string): string {
  if (/^(https?:|data:|blob:|file:)/i.test(path)) {
    return path;
  }
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

async function apiRequest<T>(
  path: string,
  body?: object,
  accessToken?: string,
  method: HttpMethod = body ? 'POST' : 'GET',
): Promise<T> {
  const baseUrl = getApiBaseUrl();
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
      method,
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

async function apiUploadImage(
  asset: PickedImageAsset,
  folder: UploadFolder,
  accessToken: string,
): Promise<{ duongDan: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(0, 'MISSING_API_URL', 'Chưa cấu hình địa chỉ máy chủ.');
  }

  const form = new FormData();
  const mimeType = asset.mimeType || 'image/jpeg';
  const defaultExt = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const fileName = asset.fileName?.trim() || `image.${defaultExt}`;

  if (Platform.OS === 'web') {
    const fileRes = await fetch(asset.uri);
    const blob = await fileRes.blob();
    form.append('file', blob, fileName);
  } else {
    form.append('file', {
      uri: asset.uri,
      name: fileName,
      type: mimeType,
    } as unknown as Blob);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${baseUrl}/api/uploads?loai=${encodeURIComponent(folder)}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        response.status,
        data?.error?.code ?? 'HTTP_ERROR',
        data?.error?.message ?? 'Không thể tải hình ảnh lên máy chủ.',
        data?.error?.details,
      );
    }
    if (!data || typeof data.duongDan !== 'string') {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'Máy chủ trả về dữ liệu không hợp lệ.');
    }
    return data as { duongDan: string };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Không thể kết nối máy chủ để tải ảnh lên.');
  } finally {
    clearTimeout(timer);
  }
}

export async function resendOtp(otpToken: string, requestNewOtp: () => Promise<LoginResult>): Promise<LoginResult> {
  try {
    const timing = await authRequest<OtpTiming>('/otp/resend', { otpToken });
    return { ...timing, canXacMinhOtp: true, otpToken };
  } catch (error) {
    if (!isOtpSessionError(error)) throw error;
    return requestNewOtp();
  }
}

export function createSessionClient(persist: (session: Session | null) => Promise<void>) {
  let session: Session | null = null;
  let refreshInFlight: Promise<Session> | undefined;
  let generation = 0;

  async function save(next: Session | null) {
    session = next;
    await persist(next);
  }

  async function setSession(next: Session | null) {
    generation++;
    refreshInFlight = undefined;
    await save(next);
  }

  function refresh(refreshToken: string) {
    if (refreshInFlight) return refreshInFlight;
    const startedAt = generation;
    const pending = authRequest<Session>('/refresh', { refreshToken })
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
      .finally(() => {
        if (refreshInFlight === pending) {
          refreshInFlight = undefined;
        }
      });
    refreshInFlight = pending;
    return pending;
  }

  async function authenticated<T>(send: (current: Session) => Promise<T>) {
    const original = session;
    if (!original) throw new ApiError(401, 'NO_SESSION', 'Vui lòng đăng nhập.');
    const startedAt = generation;
    try {
      return await send(original);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 ||
          error.code === 'MAT_KHAU_HIEN_TAI_SAI' ||
          error.code === 'REAUTH_TOKEN_KHONG_HOP_LE' ||
          startedAt !== generation || !session) throw error;
      const next = session === original ? await refresh(original.refreshToken) : session;
      if (startedAt !== generation) throw error;
      return send(next);
    }
  }

  async function updateSession(send: (current: Session) => Promise<Session | null>) {
    const startedAt = generation;
    const next = await authenticated(send);
    if (startedAt === generation) await setSession(next);
  }

  return {
    refresh,
    setSession,
    request<T>(path: string, body?: object, method?: HttpMethod) {
      return authenticated((current) => apiRequest<T>(path, body, current.accessToken, method));
    },
    uploadImage(asset: PickedImageAsset, folder: UploadFolder = 'hop-dong') {
      return authenticated((current) => apiUploadImage(asset, folder, current.accessToken));
    },
    async refreshMe() {
      const startedAt = generation;
      const taiKhoan = await authenticated((current) =>
        apiRequest<Account>('/api/account/me', undefined, current.accessToken, 'GET'),
      );
      if (startedAt === generation && session) {
        await save({ ...session, taiKhoan });
      }
    },
    updateProfile(hoTen: string) {
      return updateSession(async (current) => {
        const taiKhoan = await apiRequest<Account>('/api/account/me', { hoTen }, current.accessToken, 'PATCH');
        return { ...current, taiKhoan };
      });
    },
    changePassword(input: ChangePasswordInput) {
      return updateSession(async (current) => {
        const { accessToken, refreshToken } = await apiRequest<SessionTokens>(
          '/api/account/change-password', input, current.accessToken,
        );
        return { ...current, accessToken, refreshToken };
      });
    },
    reAuth(matKhauHienTai: string) {
      return authenticated((current) => apiRequest<ReAuthResult>('/api/account/re-auth', {
        matKhauHienTai,
      }, current.accessToken));
    },
    getDeleteAccountPreview() {
      return authenticated((current) =>
        apiRequest<DeleteAccountPreview>('/api/account/delete-preview', undefined, current.accessToken, 'GET'),
      );
    },
    async deleteLandlordAccount(reAuthToken: string): Promise<DeleteAccountResult> {
      const startedAt = generation;
      const result = await authenticated((current) =>
        apiRequest<DeleteAccountResult>('/api/account/delete', {
          reAuthToken,
        }, current.accessToken, 'POST'),
      );
      if (startedAt === generation) {
        await setSession(result.session);
      }
      return result;
    },
    switchRole(vaiTro: VaiTro) {
      return updateSession((current) => apiRequest<Session>('/api/auth/switch-role', {
        vaiTro, refreshToken: current.refreshToken,
      }, current.accessToken));
    },
    async signOut() {
      const current = session;
      generation++;
      refreshInFlight = undefined;
      await save(null);
      if (current) {
        try {
          await apiRequest('/api/auth/logout', {}, current.accessToken);
        } catch {
          // Luôn đăng xuất được trên thiết bị ngay cả khi mất mạng hoặc phiên đã hết hạn.
        }
      }
    },
  };
}
