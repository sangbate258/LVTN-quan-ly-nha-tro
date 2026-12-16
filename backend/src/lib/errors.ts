import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'DU_LIEU_KHONG_HOP_LE',
        message: err.issues[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: unknown }).type === 'entity.too.large'
  ) {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_QUA_LON',
        message: 'Dữ liệu gửi lên vượt quá kích thước cho phép (1 MB).',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'JSON_KHONG_HOP_LE',
        message: 'Dữ liệu gửi lên không đúng định dạng JSON.',
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({
      error: {
        code: 'DU_LIEU_DA_TON_TAI',
        message: 'Dữ liệu đã tồn tại trong hệ thống.',
      },
    });
    return;
  }

  console.error('[UNHANDLED_ERROR]', err instanceof Error ? err.message : 'Unknown error');
  res.status(500).json({
    error: {
      code: 'LOI_HE_THONG',
      message: 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.',
    },
  });
};
