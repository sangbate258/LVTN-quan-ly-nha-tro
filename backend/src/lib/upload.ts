import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { HOP_DONG_CONFIG } from '@lvtn/shared';
import { AppError } from './errors.js';

export const UPLOADS_DIR = path.resolve(import.meta.dirname, '../../uploads');

export const UPLOAD_FOLDERS = ['hop-dong', 'chi-so', 'thanh-toan', 'su-co'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: HOP_DONG_CONFIG.MAX_UPLOAD_BYTES },
});

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const UPLOAD_PATH_REGEX = /^\/uploads\/(hop-dong|chi-so|thanh-toan|su-co)\/[a-zA-Z0-9._-]+$/;

/** Kiểm tra magic bytes thật để tránh tệp giả mạo phần mở rộng (spec 4.2). */
export function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export function isValidUploadFolder(folder: string): folder is UploadFolder {
  return (UPLOAD_FOLDERS as readonly string[]).includes(folder);
}

export function isValidUploadPath(value: string): boolean {
  if (value.length === 0 || value.length > 255 || value.includes('..')) {
    return false;
  }
  return UPLOAD_PATH_REGEX.test(value);
}

export async function saveUploadedImage(
  file: Express.Multer.File,
  folder: UploadFolder,
): Promise<string> {
  if (!ALLOWED_MIMES.has(file.mimetype.toLowerCase())) {
    throw new AppError(
      400,
      'TEP_KHONG_HOP_LE',
      'Chỉ hỗ trợ tệp hình ảnh định dạng JPG, PNG hoặc WEBP.',
    );
  }

  const ext = detectImageExtension(file.buffer);
  if (!ext) {
    throw new AppError(
      400,
      'TEP_KHONG_HOP_LE',
      'Nội dung tệp không phải hình ảnh JPG, PNG hoặc WEBP hợp lệ.',
    );
  }

  const targetDir = path.join(UPLOADS_DIR, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  const absolutePath = path.join(targetDir, filename);
  await fs.writeFile(absolutePath, file.buffer);

  return `/uploads/${folder}/${filename}`;
}
