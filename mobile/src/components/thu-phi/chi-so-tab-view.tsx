import { TrangThaiDuyet } from '@lvtn/shared';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/auth-ui';
import { Card, Chip, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import { formatKyThangVi, type ChiSoListItemDto } from '@/lib/billing-api';
import { formatTenPhongDisplay } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

import { thuPhiViewStyles as styles } from './styles';

type MeterFilter = 'ALL' | 'CHO_DUYET' | 'CHUA_CHOT' | 'DA_CHOT';

function meterPriority(item: ChiSoListItemDto): number {
  if (item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET) return 0;
  if (item.banGhi?.trangThai === TrangThaiDuyet.TU_CHOI) return 1;
  if (!item.daChot) return 2;
  return 3;
}

export function ChiSoTabView({
  kyThang,
  items,
  onOpenRoom,
  onOpenBatch,
}: {
  kyThang: string;
  items: ChiSoListItemDto[];
  onOpenRoom: (item: ChiSoListItemDto) => void;
  onOpenBatch?: () => void;
}) {
  const [filter, setFilter] = useState<MeterFilter>('ALL');

  const closedMeterCount = items.filter((i) => i.daChot).length;
  const pendingCount = items.filter(
    (i) => i.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET,
  ).length;
  const unclosedCount = items.filter((i) => !i.daChot).length;
  const editableCount = items.filter(
    (i) =>
      !i.banGhi ||
      (i.banGhi.coTheSua && i.banGhi.trangThai !== TrangThaiDuyet.CHO_DUYET),
  ).length;

  const effectiveFilter = pendingCount === 0 && filter === 'CHO_DUYET' ? 'ALL' : filter;
  const sortedItems = [...items].sort((a, b) => meterPriority(a) - meterPriority(b));
  const visibleItems = sortedItems.filter((item) => {
    if (effectiveFilter === 'CHO_DUYET') {
      return item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET;
    }
    if (effectiveFilter === 'CHUA_CHOT') {
      return !item.daChot;
    }
    if (effectiveFilter === 'DA_CHOT') {
      return item.daChot;
    }
    return true;
  });

  return (
    <View style={styles.sectionStack}>
      <SectionHeader
        title={`Chốt chỉ số ${formatKyThangVi(kyThang)}`}
        subtitle={
          items.length > 0
            ? `Đã chốt ${closedMeterCount}/${items.length} phòng dùng công tơ${pendingCount > 0 ? ` · ${pendingCount} chờ duyệt` : ''}`
            : undefined
        }
        right={
          onOpenBatch && items.length >= 2 && editableCount > 0 ? (
            <Button title="Chốt hàng loạt" variant="soft" compact onPress={onOpenBatch} />
          ) : undefined
        }
      />

      {pendingCount > 0 ? (
        <View style={styles.filterWrapRow}>
          <Chip
            label={`Tất cả (${items.length})`}
            selected={effectiveFilter === 'ALL'}
            onPress={() => setFilter('ALL')}
          />
          <Chip
            label={`Chờ duyệt (${pendingCount})`}
            selected={effectiveFilter === 'CHO_DUYET'}
            onPress={() => setFilter('CHO_DUYET')}
          />
          <Chip
            label={`Chưa chốt (${unclosedCount})`}
            selected={effectiveFilter === 'CHUA_CHOT'}
            onPress={() => setFilter('CHUA_CHOT')}
          />
          <Chip
            label={`Đã chốt (${closedMeterCount})`}
            selected={effectiveFilter === 'DA_CHOT'}
            onPress={() => setFilter('DA_CHOT')}
          />
        </View>
      ) : null}

      {items.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'speedometer', android: 'speed' }}
          title="Không có phòng cần chốt chỉ số kỳ này"
          description="Chỉ các phòng có hợp đồng đang hiệu lực áp dụng điện hoặc nước theo công tơ trong kỳ hợp lệ mới hiển thị tại đây."
        />
      ) : visibleItems.length === 0 ? (
        <View style={styles.compactEmptyStrip}>
          <Text style={styles.compactEmptyText}>Không có phòng nào trong nhóm lọc này.</Text>
        </View>
      ) : (
        visibleItems.map((item) => (
          <Card key={item.maPhong} onPress={() => onOpenRoom(item)}>
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>
                  {formatTenPhongDisplay(item.tenPhong)}
                  {item.khuDay ? ` (${item.khuDay})` : ''}
                </Text>
                <Text style={styles.cardSub}>
                  {item.nguoiDungTen ?? 'Chưa có hợp đồng hiệu lực'}
                </Text>
              </View>
              <StatusBadge
                meta={
                  item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET
                    ? {
                        label: 'Khách gửi · Chờ duyệt',
                        ...STATUS_TONES.info,
                      }
                    : item.banGhi?.trangThai === TrangThaiDuyet.TU_CHOI
                      ? {
                          label: 'Đã từ chối',
                          ...STATUS_TONES.error,
                        }
                      : item.daChot
                        ? {
                            label: 'Đã chốt',
                            ...STATUS_TONES.success,
                          }
                        : {
                            label: 'Chưa chốt',
                            ...STATUS_TONES.warning,
                          }
                }
              />
            </View>

            {item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET && item.banGhi.tenNguoiGui ? (
              <Text style={styles.infoHint}>
                Khách gửi: {item.banGhi.tenNguoiGui} (chạm để duyệt / sửa)
              </Text>
            ) : item.banGhi?.trangThai === TrangThaiDuyet.TU_CHOI && item.banGhi.lyDoTuChoi ? (
              <Text style={styles.overdueText}>Từ chối: {item.banGhi.lyDoTuChoi}</Text>
            ) : null}

            {item.canDien || item.banGhi?.chiSoDien != null ? (
              <Text style={styles.meterLine}>
                Điện: kỳ trước {item.chiSoDienTruoc ?? '—'} → kỳ này{' '}
                {item.banGhi?.chiSoDien ?? 'chưa chốt'}
              </Text>
            ) : null}
            {item.canNuoc || item.banGhi?.chiSoNuoc != null ? (
              <Text style={styles.meterLine}>
                Nước: kỳ trước {item.chiSoNuocTruoc ?? '—'} → kỳ này{' '}
                {item.banGhi?.chiSoNuoc ?? 'chưa chốt'}
              </Text>
            ) : null}
            {item.banGhi && !item.banGhi.coTheSua ? (
              <Text style={styles.lockHint}>Đã dùng để phát hành phiếu báo phí</Text>
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
