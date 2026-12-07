import { Text, View } from 'react-native';

import { Card, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import { formatKyThangVi, type ChiSoListItemDto } from '@/lib/billing-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

import { thuPhiViewStyles as styles } from './styles';

export function ChiSoTabView({
  kyThang,
  items,
  onOpenRoom,
}: {
  kyThang: string;
  items: ChiSoListItemDto[];
  onOpenRoom: (item: ChiSoListItemDto) => void;
}) {
  const closedMeterCount = items.filter((i) => i.daChot).length;

  return (
    <View style={styles.sectionStack}>
      <SectionHeader
        title={`Chốt chỉ số ${formatKyThangVi(kyThang)}`}
        subtitle={`Đã chốt ${closedMeterCount}/${items.length} phòng dùng công tơ`}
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
                  item.daChot
                    ? {
                        label: 'Đã chốt',
                        bg: '#ECFDF5',
                        border: '#A7F3D0',
                        text: '#047857',
                      }
                    : {
                        label: 'Chưa chốt',
                        bg: '#FFFBEB',
                        border: '#FDE68A',
                        text: '#B45309',
                      }
                }
              />
            </View>

            {item.canDien ? (
              <Text style={styles.meterLine}>
                Điện: kỳ trước {item.chiSoDienTruoc ?? '—'} → kỳ này{' '}
                {item.banGhi?.chiSoDien ?? 'chưa chốt'}
              </Text>
            ) : null}
            {item.canNuoc ? (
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
