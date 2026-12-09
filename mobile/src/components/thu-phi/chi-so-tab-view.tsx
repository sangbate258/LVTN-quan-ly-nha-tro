import { TrangThaiDuyet } from '@lvtn/shared';
import { Text, View } from 'react-native';

import { Button } from '@/components/auth-ui';
import { Card, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import { formatKyThangVi, type ChiSoListItemDto } from '@/lib/billing-api';
import { formatTenPhongDisplay } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

import { thuPhiViewStyles as styles } from './styles';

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
  const closedMeterCount = items.filter((i) => i.daChot).length;
  const pendingCount = items.filter(
    (i) => i.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET,
  ).length;
  const editableCount = items.filter((i) => !i.banGhi || i.banGhi.coTheSua).length;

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

      {items.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'speedometer', android: 'speed' }}
          title="Không có phòng cần chốt chỉ số kỳ này"
          description="Chỉ các phòng có hợp đồng đang hiệu lực áp dụng điện hoặc nước theo công tơ trong kỳ hợp lệ mới hiển thị tại đây."
        />
      ) : (
        items.map((item) => (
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
