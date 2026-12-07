import bcrypt from 'bcryptjs';
import { AppError } from './errors.js';

const BCRYPT_ROUNDS = 10;
const MAX_PASSWORD_FAILURES = 10;
const PASSWORD_THROTTLE_WINDOW_MS = 15 * 60 * 1000;

interface FailureRecord {
  count: number;
  resetAt: number;
}

// shortcut: lưu bộ đếm sai mật khẩu trên RAM (mất khi khởi động lại server), dùng Redis khi chạy nhiều node.
const passwordFailureStore = new Map<string, FailureRecord>();

export function assertPasswordAttemptAllowed(key: string, nowMs = Date.now()): void {
  const entry = passwordFailureStore.get(key);
  if (!entry) return;
  if (entry.resetAt <= nowMs) {
    passwordFailureStore.delete(key);
    return;
  }
  if (entry.count >= MAX_PASSWORD_FAILURES) {
    const waitMinutes = Math.max(1, Math.ceil((entry.resetAt - nowMs) / 60_000));
    throw new AppError(
      429,
      'QUA_NHIEU_LAN_THU',
      `Bạn đã nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau khoảng ${waitMinutes} phút.`,
    );
  }
}

export function recordPasswordFailure(key: string, nowMs = Date.now()): void {
  const entry = passwordFailureStore.get(key);
  if (!entry || entry.resetAt <= nowMs) {
    passwordFailureStore.set(key, {
      count: 1,
      resetAt: nowMs + PASSWORD_THROTTLE_WINDOW_MS,
    });
    return;
  }
  entry.count += 1;
}

export function resetPasswordFailures(key: string): void {
  passwordFailureStore.delete(key);
}

export function clearPasswordThrottleForTest(): void {
  passwordFailureStore.clear();
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
