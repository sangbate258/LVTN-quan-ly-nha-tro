import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/components/auth-ui';
import { Card, SectionHeader } from '@/components/property-ui';
import { formatKyThangVi } from '@/lib/billing-api';
import type { ThongKeMonthlyTrendDto } from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';

const MAX_BAR_HEIGHT = 88;

function shortMonthLabel(kyThang: string): string {
  const [, m] = kyThang.split('-');
  return `T${Number(m ?? 1)}`;
}

export function RevenueTrendChart({ items }: { items: ThongKeMonthlyTrendDto[] }) {
  const [selectedKy, setSelectedKy] = useState<string | null>(null);

  if (items.length === 0) return null;

  const defaultItem =
    [...items].reverse().find((it) => it.tongThu !== 0 || it.tongChi !== 0) ??
    items[items.length - 1]!;
  const activeItem = items.find((it) => it.kyThang === selectedKy) ?? defaultItem;

  const maxVal = Math.max(
    1,
    ...items.map((it) => Math.max(Math.abs(it.tongThu), it.tongChi)),
  );

  function barHeight(value: number): number {
    if (value <= 0) return 2;
    return Math.max(6, Math.round((value / maxVal) * MAX_BAR_HEIGHT));
  }

  return (
    <Card>
      <SectionHeader
        title="Xu hướng 6 tháng"
        right={
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color.primary }]} />
              <Text style={styles.legendText}>Thu</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color.warning }]} />
              <Text style={styles.legendText}>Chi</Text>
            </View>
          </View>
        }
      />

      <View style={styles.chartArea}>
        {items.map((item) => {
          const isSelected = item.kyThang === activeItem.kyThang;
          return (
            <Pressable
              key={item.kyThang}
              accessibilityRole="button"
              accessibilityLabel={`Xem số liệu ${formatKyThangVi(item.kyThang)}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedKy(item.kyThang)}
              style={({ pressed }) => [
                styles.colBtn,
                isSelected && styles.colBtnSelected,
                pressed && styles.colBtnPressed,
              ]}
            >
              <View style={styles.barsFrame}>
                <View
                  style={[
                    styles.bar,
                    styles.barIncome,
                    { height: barHeight(item.tongThu) },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    styles.barExpense,
                    { height: barHeight(item.tongChi) },
                  ]}
                />
              </View>
              <Text style={[styles.monthLabel, isSelected && styles.monthLabelSelected]}>
                {shortMonthLabel(item.kyThang)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.summaryStrip}>
        <Text style={styles.summaryTitle}>{formatKyThangVi(activeItem.kyThang)}</Text>
        <View style={styles.summaryMetrics}>
          <Text style={styles.summaryText}>
            Thu:{' '}
            <Text style={[styles.summaryNum, { color: color.success }]}>
              {formatVnd(activeItem.tongThu)}
            </Text>
          </Text>
          <Text style={styles.summaryText}>
            Chi:{' '}
            <Text style={[styles.summaryNum, { color: color.warning }]}>
              {formatVnd(activeItem.tongChi)}
            </Text>
          </Text>
          <Text style={styles.summaryText}>
            Chênh:{' '}
            <Text
              style={[
                styles.summaryNum,
                { color: activeItem.chenhLech >= 0 ? color.primary : color.error },
              ]}
            >
              {formatVnd(activeItem.chenhLech)}
            </Text>
          </Text>
        </View>
      </View>
    </Card>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.muted,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
    paddingTop: space.xs,
  },
  colBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: radius.sm,
    minHeight: 118,
    justifyContent: 'flex-end',
    gap: 6,
  },
  colBtnSelected: {
    backgroundColor: color.primarySoft,
  },
  colBtnPressed: {
    backgroundColor: color.surfaceMuted,
  },
  barsFrame: {
    height: MAX_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  bar: {
    width: 10,
    borderRadius: 4,
  },
  barIncome: {
    backgroundColor: color.primary,
  },
  barExpense: {
    backgroundColor: color.warning,
  },
  monthLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: color.subtle,
  },
  monthLabelSelected: {
    color: color.primary,
    fontWeight: '700',
  },
  summaryStrip: {
    backgroundColor: color.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    padding: 10,
    gap: 4,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: color.text,
  },
  summaryMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryText: {
    fontSize: 13,
    color: color.muted,
  },
  summaryNum: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
