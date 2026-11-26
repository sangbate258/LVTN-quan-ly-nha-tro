import crypto from 'node:crypto';
import { TOKEN_TTL } from '../../lib/jwt.js';

export interface PendingRegistration {
  soDienThoai: string;
  hoTen: string;
  matKhauBam: string;
  expiresAt: number;
}

// shortcut: giữ dữ liệu đăng ký tạm chờ OTP trên RAM server (mất nếu server khởi động lại) để không đưa mật khẩu hay mật khẩu băm vào otpToken và không thêm bảng vào schema.prisma
const pendingStore = new Map<string, PendingRegistration>();

function pruneExpired(nowMs = Date.now()): void {
  for (const [id, entry] of pendingStore.entries()) {
    if (entry.expiresAt <= nowMs) {
      pendingStore.delete(id);
    }
  }
}

export function savePendingRegistration(input: Omit<PendingRegistration, 'expiresAt'>): string {
  const nowMs = Date.now();
  pruneExpired(nowMs);
  const pendingId = crypto.randomUUID();
  pendingStore.set(pendingId, {
    ...input,
    expiresAt: nowMs + TOKEN_TTL.OTP_TOKEN_SECONDS * 1000,
  });
  return pendingId;
}

export function getPendingRegistration(pendingId: string): PendingRegistration | null {
  const entry = pendingStore.get(pendingId);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    pendingStore.delete(pendingId);
    return null;
  }
  return entry;
}

export function deletePendingRegistration(pendingId: string): void {
  pendingStore.delete(pendingId);
}

export function clearPendingRegistrationsForTest(): void {
  pendingStore.clear();
}
