import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { HOP_DONG_CONFIG } from '@lvtn/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from './errors.js';
import { prisma } from './prisma.js';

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

export function isValidUploadPath(value: string, expectedFolder?: UploadFolder): boolean {
  if (value.length === 0 || value.length > 255 || value.includes('..')) {
    return false;
  }
  const match = UPLOAD_PATH_REGEX.exec(value);
  if (!match) {
    return false;
  }
  return expectedFolder ? match[1] === expectedFolder : true;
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

export function normalizeMeterImages(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string' && item.length > 0);
  }
  if (typeof raw === 'string' && raw.length > 0) {
    return [raw];
  }
  return [];
}

export function toDbMeterImages(
  paths: string[] | null | undefined,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return paths && paths.length > 0 ? paths : Prisma.DbNull;
}

async function findReferencedUploadPaths(candidates: string[]): Promise<Set<string>> {
  const referenced = new Set<string>();
  if (candidates.length === 0) return referenced;

  const [hopDongRefs, suCoRefs, thanhToanRefs] = await Promise.all([
    prisma.hinhAnhHopDong.findMany({
      where: { duongDan: { in: candidates } },
      select: { duongDan: true },
    }),
    prisma.hinhAnhSuCo.findMany({
      where: { duongDan: { in: candidates } },
      select: { duongDan: true },
    }),
    prisma.thanhToan.findMany({
      where: { hinhAnhChungTu: { in: candidates } },
      select: { hinhAnhChungTu: true },
    }),
  ]);

  for (const row of hopDongRefs) referenced.add(row.duongDan);
  for (const row of suCoRefs) referenced.add(row.duongDan);
  for (const row of thanhToanRefs) {
    if (row.hinhAnhChungTu) referenced.add(row.hinhAnhChungTu);
  }

  const meterCandidates = candidates.filter((p) => p.startsWith('/uploads/chi-so/'));
  for (const p of meterCandidates) {
    if (referenced.has(p)) continue;
    const hit = await prisma.$queryRaw<Array<{ found: number }>>`
      SELECT 1 AS found
      FROM CHISODIENNUOC
      WHERE JSON_CONTAINS(hinhAnhDien, JSON_QUOTE(${p}))
         OR JSON_CONTAINS(hinhAnhNuoc, JSON_QUOTE(${p}))
      LIMIT 1
    `;
    if (hit.length > 0) {
      referenced.add(p);
    }
  }

  return referenced;
}

export async function safeUnlinkUploadFiles(
  paths: Array<string | null | undefined>,
): Promise<void> {
  const uniqueCandidates = Array.from(
    new Set(
      paths.filter((raw): raw is string => typeof raw === 'string' && isValidUploadPath(raw)),
    ),
  );
  if (uniqueCandidates.length === 0) return;

  let stillReferenced: Set<string>;
  try {
    stillReferenced = await findReferencedUploadPaths(uniqueCandidates);
  } catch (err: unknown) {
    console.error(
      '[UNLINK_UPLOAD_REF_CHECK_ERROR]',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return;
  }

  for (const relPath of uniqueCandidates) {
    if (stillReferenced.has(relPath)) continue;
    const rel = relPath.replace(/^\/uploads\//, '');
    const abs = path.resolve(UPLOADS_DIR, rel);
    if (!abs.startsWith(`${UPLOADS_DIR}${path.sep}`)) continue;
    await fs.rm(abs, { force: true }).catch(() => undefined);
  }
}
