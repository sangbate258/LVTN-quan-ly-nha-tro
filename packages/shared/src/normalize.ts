export function collapseSpaces(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function normalizeCompareText(raw: string): string {
  return collapseSpaces(raw).toLowerCase();
}

export function normalizeServiceCompareKey(raw: string): string {
  const normalized = normalizeCompareText(raw);
  if (!normalized) return '';
  const parts = normalized
    .split(/\s*(?:[+&,/]|(?:\s+và\s+))\s*/iu)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (parts.length <= 1) {
    return normalized;
  }
  return parts.sort((a, b) => a.localeCompare(b, 'vi')).join(' + ');
}

export function normalizeIdentityCode(raw: string): string {
  return raw.normalize('NFC').trim().replace(/[\s.-]+/g, '').toUpperCase();
}

export function normalizeMemberPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s.-]/g, '');
  return cleaned.startsWith('+84') ? `0${cleaned.slice(3)}` : cleaned;
}

export interface DuplicateMemberCheckResult {
  field: 'soDienThoai' | 'soGiayTo';
  code: 'TRUNG_SO_DIEN_THOAI_THANH_VIEN' | 'TRUNG_SO_GIAY_TO_THANH_VIEN';
  message: string;
}

export function findDuplicateContractMember(
  members: Array<{
    hoTen?: string;
    soDienThoai?: string | null;
    soGiayTo?: string | null;
  }>,
): DuplicateMemberCheckResult | null {
  const seenPhones = new Set<string>();
  const seenIds = new Set<string>();

  for (const m of members) {
    if (m.soDienThoai) {
      const phone = normalizeMemberPhone(m.soDienThoai);
      if (phone) {
        if (seenPhones.has(phone)) {
          return {
            field: 'soDienThoai',
            code: 'TRUNG_SO_DIEN_THOAI_THANH_VIEN',
            message: `Số điện thoại "${phone}" bị trùng giữa các thành viên trong hợp đồng.`,
          };
        }
        seenPhones.add(phone);
      }
    }

    if (m.soGiayTo) {
      const idNorm = normalizeIdentityCode(m.soGiayTo);
      if (idNorm) {
        if (seenIds.has(idNorm)) {
          return {
            field: 'soGiayTo',
            code: 'TRUNG_SO_GIAY_TO_THANH_VIEN',
            message: `Số giấy tờ "${m.soGiayTo.trim()}" bị trùng giữa các thành viên trong hợp đồng.`,
          };
        }
        seenIds.add(idNorm);
      }
    }
  }

  return null;
}
