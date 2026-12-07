import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/auth-ui';
import { Card, EmptyBox, StatusBadge } from '@/components/property-ui';
import {
  formatKyThangVi,
  formatVnd,
  type CongNoItemDto,
  type CongNoResponse,
} from '@/lib/billing-api';
import { formatDateTimeVi, formatDateVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

import { thuPhiViewStyles as styles } from './styles';

export function CongNoTabView({
  congNo,
  remindedIds,
  onOpenInvoice,
  onPressCash,
  onPressRemind,
}: {
  congNo: CongNoResponse | null;
  remindedIds: number[];
  onOpenInvoice: (maPhieu: number) => void;
  onPressCash: (item: CongNoItemDto) => void;
  onPressRemind: (item: CongNoItemDto) => void;
}) {
  return (
    <View style={styles.sectionStack}>
      {congNo ? (
        <Card>
          <View style={styles.debtStatsRow}>
            <View style={styles.debtStat}>
              <Text style={styles.debtStatLabel}>Tổng còn phải thu</Text>
              <Text style={styles.debtStatValue}>{formatVnd(congNo.tongCongNo)}</Text>
            </View>
            <View style={styles.debtStat}>
              <Text style={styles.debtStatLabel}>Phiếu quá hạn ({congNo.soPhieuQuaHan})</Text>
              <Text style={styles.debtOverdueValue}>{formatVnd(congNo.tongQuaHan)}</Text>
            </View>
          </View>
        </Card>
      ) : null}

      {!congNo || congNo.danhSach.length === 0 ? (
        <EmptyBox
          title="Không có công nợ tồn đọng"
          description="Tất cả phiếu báo phí đã phát hành của nhà trọ này đều đã thanh toán đủ."
        />
      ) : (
        congNo.danhSach.map((item) => {
          const justRemindedItem = remindedIds.includes(item.maPhieu);
          return (
            <Card key={item.maPhieu}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onOpenInvoice(item.maPhieu)}
                style={({ pressed }) => [styles.debtBodyPress, pressed && styles.debtBodyPressed]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {formatTenPhongDisplay(item.tenPhong)} · {formatKyThangVi(item.kyThang)} ({item.maThamChieu})
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.nguoiDungTen ?? 'Khách thuê'}
                      {item.hanThanhToan ? ` · Hạn ${formatDateVi(item.hanThanhToan)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge
                    meta={
                      item.daQuaHan
                        ? {
                            label: 'Quá hạn',
                            bg: '#FEF2F2',
                            border: '#FECACA',
                            text: '#B91C1C',
                          }
                        : {
                            label: 'Còn thiếu',
                            bg: '#FFFBEB',
                            border: '#FDE68A',
                            text: '#B45309',
                          }
                    }
                  />
                </View>

                <Text style={styles.debtLine}>
                  Tổng: {formatVnd(item.tongTien)} · Đã trả: {formatVnd(item.soDaTra)} · Còn thiếu:{' '}
                  <Text style={item.daQuaHan ? styles.overdueText : styles.dueText}>
                    {formatVnd(item.soConThieu)}
                  </Text>
                </Text>
                {item.lanNhacNoGanNhat ? (
                  <Text style={styles.cardSub}>
                    Đã gửi lời nhắc: {formatDateTimeVi(item.lanNhacNoGanNhat)}
                  </Text>
                ) : null}
              </Pressable>

              <View style={styles.debtActionRow}>
                <View style={styles.debtActionWrap}>
                  <Button
                    title="Thu tiền mặt"
                    variant="soft"
                    compact
                    onPress={() => onPressCash(item)}
                  />
                </View>
                <View style={styles.debtActionWrap}>
                  <Button
                    title={
                      justRemindedItem
                        ? 'Đã gửi lời nhắc'
                        : item.lanNhacNoGanNhat
                          ? 'Nhắc lại'
                          : 'Nhắc thanh toán'
                    }
                    secondary
                    compact
                    disabled={justRemindedItem || !item.coTaiKhoanNhanNhacNo}
                    onPress={() => onPressRemind(item)}
                  />
                </View>
              </View>
            </Card>
          );
        })
      )}
    </View>
  );
}
