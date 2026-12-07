import { VaiTro } from '@lvtn/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { Session } from './api';

const SESSION_KEY = 'm1.session';
const ROLE_KEY = 'm1.last-role';

function houseKey(maTaiKhoan: number) {
  return `m1.house.${maTaiKhoan}`;
}

function webStorage(key: string) {
  if (typeof window === 'undefined') return undefined;
  // shortcut: phiên web chỉ lưu theo tab, dùng cookie HttpOnly khi có backend web riêng.
  return key === SESSION_KEY ? window.sessionStorage : window.localStorage;
}

async function read(key: string) {
  if (Platform.OS === 'web') return webStorage(key)?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string | null) {
  if (Platform.OS === 'web') {
    const storage = webStorage(key);
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } else if (value === null) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

export async function readRefreshToken() {
  const raw = await read(SESSION_KEY).catch(() => null);
  if (raw === null) return null;
  let refreshToken: unknown;
  try {
    refreshToken = JSON.parse(raw)?.refreshToken;
  } catch {
    // Phiên lưu bị hỏng sẽ được xóa bên dưới.
  }
  if (typeof refreshToken === 'string' && refreshToken) return refreshToken;
  await write(SESSION_KEY, null).catch(() => undefined);
  return null;
}

export async function readLastRole() {
  const role = await read(ROLE_KEY).catch(() => null);
  if (role === VaiTro.CHU_TRO || role === VaiTro.KHACH_THUE) return role;
  return undefined;
}

export async function persistSession(session: Session | null) {
  await write(SESSION_KEY, session && JSON.stringify({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
  })).catch(() => undefined);
  if (session) {
    await write(ROLE_KEY, session.vaiTro).catch(() => undefined);
  }
}

export async function readSelectedHouseId(maTaiKhoan: number) {
  const raw = await read(houseKey(maTaiKhoan)).catch(() => null);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function persistSelectedHouseId(maTaiKhoan: number, maNhaTro: number | null) {
  await write(houseKey(maTaiKhoan), maNhaTro === null ? null : String(maNhaTro)).catch(() => undefined);
}
