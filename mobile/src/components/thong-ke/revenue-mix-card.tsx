import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/components/auth-ui';
import { Card, InfoBanner, SectionHeader } from '@/components/property-ui';
import type { ThongKeRevenueMixDto } from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';

interface MixRow {
  key: string;
  label: string;
  amount: number;
  barColor: string;
}

export function RevenueMixCard({
  mix,
  hoanTienThanhLy = 0,
}: {
  mix: ThongKeRevenueMixDto;
  hoanTienThanhLy?: number;
}) {
  const { color } = theme;
  const rows: MixRow[] = [
    { key: 'tienPhong', label: 'Tiền phòng', amount: mix.tienPhong, barColor: color.primary },
    { key: 'dien', label: 'Điện', amount: mix.dien, barColor: color.warning },
    { key: 'nuoc', label: 'Nước', amount: mix.nuoc, barColor: color.chartWater },
    {
      key: 'dichVuKhac',
      label: 'Dịch vụ khác',
      amount: mix.dichVuKhac,
      barColor: color.success,
    },
    {
      key: 'suCoVaKhac',
      label: 'Sự cố & điều chỉnh',
      amount: mix.suCoVaKhac,
      barColor: color.secondaryText,
    },
    ...(mix.tienCocDaDung > 0
      ? [
          {
            key: 'tienCocDaDung',
            label: 'Tiền cọc giữ lại (thanh lý)',
            amount: mix.tienCocDaDung,
            barColor: color.heroChartIndigo,
          },
        ]
      : []),
    { key: 'thuKhac', label: 'Thu khác', amount: mix.thuKhac, barColor: color.muted },
  ].filter((r) => r.amount > 0);

  const positiveSum = rows.reduce((sum, r) => sum + r.amount, 0);

  return (
    <Card>
      <SectionHeader
        title="Cơ cấu nguồn thu"
        right={
          positiveSum > 0 ? (
            <Text style={styles.totalText}>{formatVnd(positiveSum)}</Text>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <Text style={styles.emptyText}>Chưa phát sinh khoản thu nào trong kỳ này.</Text>
      ) : (
        <View style={styles.list}>
          {rows.map((row) => {
            const pct = positiveSum > 0 ? Math.round((row.amount / positiveSum) * 100) : 0;
            return (
              <View key={row.key} style={styles.rowWrap}>
                <View style={styles.rowTop}>
                  <View style={styles.labelWrap}>
                    <View style={[styles.dot, { backgroundColor: row.barColor }]} />
                    <Text style={styles.rowLabel}>{row.label}</Text>
                  </View>
                  <Text style={styles.rowAmount}>
                    {formatVnd(row.amount)} · {pct}%
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: row.barColor,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {mix.tienCocDaDung < 0 || hoanTienThanhLy > 0 ? (
        <InfoBanner message="Kỳ này có phiếu thanh lý hoàn thêm tiền phòng/chi trả cho khách; phần hoàn vượt cọc được tính vào Tổng chi." />
      ) : null}
    </Card>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  totalText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    fontSize: 14,
    color: color.subtle,
  },
  list: {
    gap: space.md,
  },
  rowWrap: {
    gap: 5,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: color.text,
    flexShrink: 1,
  },
  rowAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: color.divider,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
