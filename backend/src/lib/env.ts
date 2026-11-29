import { config } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

function findRootEnvPath(): string | null {
  let current = import.meta.dirname;
  for (let i = 0; i < 6; i += 1) {
    const candidate = path.join(current, '.env');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

const envPath = findRootEnvPath();
if (envPath) {
  config({ path: envPath, override: false, quiet: true });
}

function parsePort(raw: string | undefined, name: string): number {
  const num = Number(raw);
  if (!raw || !Number.isInteger(num) || num <= 0 || num > 65535) {
    throw new Error(`Biến môi trường ${name} không hợp lệ hoặc chưa được cấu hình.`);
  }
  return num;
}

function resolveDatabasePort(): number {
  if (process.env.DATABASE_PORT) {
    return parsePort(process.env.DATABASE_PORT, 'DATABASE_PORT');
  }
  if (process.env.DATABASE_URL) {
    const parsed = new URL(process.env.DATABASE_URL);
    if (parsed.port) {
      return parsePort(parsed.port, 'DATABASE_URL port');
    }
  }
  throw new Error('DATABASE_PORT chưa được cấu hình (không tự mặc định 3306).');
}

function requireNonEmpty(raw: string | undefined, name: string): string {
  const value = raw?.trim();
  if (!value) {
    throw new Error(`Biến môi trường ${name} không được để trống.`);
  }
  return value;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: process.env.PORT ? parsePort(process.env.PORT, 'PORT') : 3000,
  PUBLIC_API_URL: process.env.PUBLIC_API_URL?.trim() || undefined,
  JWT_SECRET: requireNonEmpty(process.env.JWT_SECRET, 'JWT_SECRET'),
  DATABASE_HOST: requireNonEmpty(process.env.DATABASE_HOST, 'DATABASE_HOST'),
  DATABASE_PORT: resolveDatabasePort(),
  DATABASE_USER: requireNonEmpty(process.env.DATABASE_USER, 'DATABASE_USER'),
  DATABASE_PASSWORD: process.env.DATABASE_PASSWORD ?? '',
  DATABASE_NAME: requireNonEmpty(process.env.DATABASE_NAME, 'DATABASE_NAME'),
} as const;
