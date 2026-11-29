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

const MIME_TO_EXT: Record<string, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const UPLOAD_PATH_REGEX = /^\/uploads\/(hop-dong|chi-so|thanh-toan|su-co)\/[a-zA-Z0-9._-]+$/;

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
  const ext = MIME_TO_EXT[file.mimetype.toLowerCase()];
  if (!ext || file.buffer.length === 0) {
    throw new AppError(
      400,
      'TEP_KHONG_HOP_LE',
      'Chỉ hỗ trợ tệp hình ảnh định dạng JPG, PNG hoặc WEBP.',
    );
  }

  const targetDir = path.join(UPLOADS_DIR, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  const absolutePath = path.join(targetDir, filename);
  await fs.writeFile(absolutePath, file.buffer);

  return `/uploads/${folder}/${filename}`;
}
