import { z } from 'zod';
import { isValidIsoDateOnly } from './date.js';

export const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

export function trimmedRequired(maxLen: number, emptyMsg: string, maxMsg: string) {
  return z.string({ error: emptyMsg }).trim().min(1, emptyMsg).max(maxLen, maxMsg);
}

export function optionalTrimmedText(maxLen: number, label: string) {
  return z
    .union([z.string({ error: `${label} phải là chuỗi.` }), z.null()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined || val === null) {
        return val;
      }
      const trimmed = val.trim();
      if (trimmed.length === 0) {
        return null;
      }
      if (trimmed.length > maxLen) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} tối đa ${maxLen} ký tự.`,
        });
        return z.NEVER;
      }
      return trimmed;
    });
}

export function positiveId(label: string) {
  return z
    .number({ error: `${label} không hợp lệ.` })
    .int(`${label} phải là số nguyên dương.`)
    .min(1, `${label} phải là số nguyên dương.`);
}

export function isoDateOnlySchema(label: string) {
  return z
    .string({ error: `Vui lòng nhập ${label.toLowerCase()}.` })
    .trim()
    .refine(isValidIsoDateOnly, {
      message: `${label} phải có định dạng YYYY-MM-DD hợp lệ.`,
    });
}

export function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}
