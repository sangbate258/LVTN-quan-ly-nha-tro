import { LoaiThongBao, VaiTro } from '@lvtn/shared';
import type { useRouter } from 'expo-router';

import type { ThongBaoDetailDto } from './operations-api';

export type NotificationTargetRoute =
  | `/thu-phi/phieu/${number}`
  | '/thu-phi?tab=phieu-phi'
  | '/thu-phi?tab=doi-soat'
  | `/su-co/${number}`
  | `/hop-dong/${number}`;

export interface PushNotificationData {
  maThongBao: number | null;
  maNhaTro: number | null;
  loaiThongBao: LoaiThongBao | null;
  maDoiTuong: number | null;
}

export function buildNotificationTargetRoute(
  loai: LoaiThongBao,
  maDoiTuong: number | null,
  tieuDe: string,
): NotificationTargetRoute | null {
  const lowerTitle = tieuDe.toLowerCase();
  if (loai === LoaiThongBao.THANH_TOAN && lowerTitle.includes('đối chiếu')) {
    return '/thu-phi?tab=doi-soat';
  }
  if (loai === LoaiThongBao.PHIEU_BAO_PHI && lowerTitle.includes('phiếu báo phí nháp')) {
    return '/thu-phi?tab=phieu-phi';
  }
  if (maDoiTuong === null) return null;
  if (
    loai === LoaiThongBao.PHIEU_BAO_PHI ||
    loai === LoaiThongBao.THANH_TOAN ||
    loai === LoaiThongBao.NHAC_NO
  ) {
    return `/thu-phi/phieu/${maDoiTuong}`;
  }
  if (loai === LoaiThongBao.SU_CO) {
    return `/su-co/${maDoiTuong}`;
  }
  if (loai === LoaiThongBao.HOP_DONG) {
    return `/hop-dong/${maDoiTuong}`;
  }
  return null;
}

export function shouldSwitchHouseForNotificationRoute(
  route: NotificationTargetRoute | null,
): boolean {
  return Boolean(route && route.startsWith('/thu-phi?'));
}

function parsePositiveIntField(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

const VALID_LOAI_THONG_BAO = new Set<string>(Object.values(LoaiThongBao));

export function parsePushNotificationData(data: unknown): PushNotificationData {
  if (typeof data !== 'object' || data === null) {
    return { maThongBao: null, maNhaTro: null, loaiThongBao: null, maDoiTuong: null };
  }
  const rec = data as Record<string, unknown>;
  const rawLoai = typeof rec.loaiThongBao === 'string' ? rec.loaiThongBao : null;
  const loaiThongBao =
    rawLoai !== null && VALID_LOAI_THONG_BAO.has(rawLoai) ? (rawLoai as LoaiThongBao) : null;

  return {
    maThongBao: parsePositiveIntField(rec.maThongBao),
    maNhaTro: parsePositiveIntField(rec.maNhaTro),
    loaiThongBao,
    maDoiTuong: parsePositiveIntField(rec.maDoiTuong),
  };
}

export async function navigateFromNotificationDetail({
  detail,
  currentRole,
  selectedHouseId,
  selectHouse,
  router,
}: {
  detail: ThongBaoDetailDto;
  currentRole: VaiTro | null | undefined;
  selectedHouseId: number | null;
  selectHouse?: (maNhaTro: number) => Promise<void> | void;
  router: Pick<ReturnType<typeof useRouter>, 'push'>;
}): Promise<boolean> {
  const targetRoute = buildNotificationTargetRoute(
    detail.loaiThongBao,
    detail.maDoiTuong,
    detail.tieuDe,
  );
  const roleMatches =
    detail.doiTuongVaiTro === null || detail.doiTuongVaiTro === currentRole;

  if (!detail.coQuyenDieuHuong || !roleMatches || !targetRoute) {
    return false;
  }

  if (
    shouldSwitchHouseForNotificationRoute(targetRoute) &&
    detail.maNhaTro !== selectedHouseId &&
    selectHouse
  ) {
    await selectHouse(detail.maNhaTro);
  }

  router.push(targetRoute);
  return true;
}
