import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, theme } from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { Chip } from '@/components/property-ui';
import { formatDateVi, parseDateViToIso, todayIsoLocal } from '@/lib/contract-api';

export type PeriodMode = 'MONTH' | 'QUARTER' | 'YEAR' | 'ALL' | 'CUSTOM';

export interface PeriodState {
  mode: PeriodMode;
  year: number;
  month: number; // 1..12
  quarter: number; // 1..4
  customTuNgay: string | null;
  customDenNgay: string | null;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function monthBounds(year: number, month: number): { tuNgay: string; denNgay: string } {
  const mm = String(month).padStart(2, '0');
  const lastDay = daysInMonth(year, month);
  return {
    tuNgay: `${year}-${mm}-01`,
    denNgay: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function createDefaultPeriodState(todayIso = todayIsoLocal()): PeriodState {
  const [yStr, mStr] = todayIso.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  const quarter = Math.floor((month - 1) / 3) + 1;
  const bounds = monthBounds(year, month);
  return {
    mode: 'MONTH',
    year,
    month,
    quarter,
    customTuNgay: bounds.tuNgay,
    customDenNgay: bounds.denNgay,
  };
}

export function resolvePeriodBounds(state: PeriodState): {
  tuNgay: string | null;
  denNgay: string | null;
} {
  if (state.mode === 'MONTH') {
    return monthBounds(state.year, state.month);
  }
  if (state.mode === 'QUARTER') {
    const startMonth = (state.quarter - 1) * 3 + 1;
    const endMonth = state.quarter * 3;
    const mmStart = String(startMonth).padStart(2, '0');
    const mmEnd = String(endMonth).padStart(2, '0');
    const lastDay = daysInMonth(state.year, endMonth);
    return {
      tuNgay: `${state.year}-${mmStart}-01`,
      denNgay: `${state.year}-${mmEnd}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  if (state.mode === 'YEAR') {
    return {
      tuNgay: `${state.year}-01-01`,
      denNgay: `${state.year}-12-31`,
    };
  }
  if (state.mode === 'CUSTOM') {
    return {
      tuNgay: state.customTuNgay,
      denNgay: state.customDenNgay,
    };
  }
  return { tuNgay: null, denNgay: null };
}

export function stepPeriodState(state: PeriodState, delta: -1 | 1): PeriodState {
  if (state.mode === 'MONTH') {
    const total = state.year * 12 + (state.month - 1) + delta;
    const nextYear = Math.max(1970, Math.floor(total / 12));
    const nextMonth = (((total % 12) + 12) % 12) + 1;
    return {
      ...state,
      year: nextYear,
      month: nextMonth,
      quarter: Math.floor((nextMonth - 1) / 3) + 1,
    };
  }
  if (state.mode === 'QUARTER') {
    const total = state.year * 4 + (state.quarter - 1) + delta;
    const nextYear = Math.max(1970, Math.floor(total / 4));
    const nextQuarter = (((total % 4) + 4) % 4) + 1;
    return {
      ...state,
      year: nextYear,
      quarter: nextQuarter,
      month: (nextQuarter - 1) * 3 + 1,
    };
  }
  if (state.mode === 'YEAR') {
    return {
      ...state,
      year: Math.max(1970, state.year + delta),
    };
  }
  return state;
}

export function formatPeriodLabel(state: PeriodState): string {
  if (state.mode === 'MONTH') {
    return `Tháng ${String(state.month).padStart(2, '0')}/${state.year}`;
  }
  if (state.mode === 'QUARTER') {
    return `Quý ${state.quarter}/${state.year}`;
  }
  if (state.mode === 'YEAR') {
    return `Năm ${state.year}`;
  }
  if (state.mode === 'CUSTOM') {
    if (!state.customTuNgay && !state.customDenNgay) return 'Tùy chọn';
    return `${state.customTuNgay ? formatDateVi(state.customTuNgay) : '…'} → ${state.customDenNgay ? formatDateVi(state.customDenNgay) : '…'}`;
  }
  return 'Toàn bộ thời gian';
}

const MODES: { key: PeriodMode; label: string }[] = [
  { key: 'MONTH', label: 'Tháng' },
  { key: 'QUARTER', label: 'Quý' },
  { key: 'YEAR', label: 'Năm' },
  { key: 'ALL', label: 'Tất cả' },
  { key: 'CUSTOM', label: 'Tùy chọn' },
];

export function PeriodFilterBar({
  value,
  onChange,
  disabled = false,
}: {
  value: PeriodState;
  onChange: (next: PeriodState) => void;
  disabled?: boolean;
}) {
  const [tuNgayText, setTuNgayText] = useState(() =>
    value.customTuNgay ? formatDateVi(value.customTuNgay) : '',
  );
  const [denNgayText, setDenNgayText] = useState(() =>
    value.customDenNgay ? formatDateVi(value.customDenNgay) : '',
  );
  const [customError, setCustomError] = useState('');

  const currentDefaults = createDefaultPeriodState();
  const isDefaultCurrent =
    (value.mode === 'MONTH' &&
      value.year === currentDefaults.year &&
      value.month === currentDefaults.month) ||
    (value.mode === 'QUARTER' &&
      value.year === currentDefaults.year &&
      value.quarter === currentDefaults.quarter) ||
    (value.mode === 'YEAR' && value.year === currentDefaults.year);

  function selectMode(nextMode: PeriodMode) {
    setCustomError('');
    if (nextMode === value.mode) return;
    if (nextMode === 'CUSTOM') {
      const currentBounds = resolvePeriodBounds(value);
      const nextTu = currentBounds.tuNgay ?? currentDefaults.customTuNgay;
      const nextDen = currentBounds.denNgay ?? currentDefaults.customDenNgay;
      setTuNgayText(nextTu ? formatDateVi(nextTu) : '');
      setDenNgayText(nextDen ? formatDateVi(nextDen) : '');
      onChange({
        ...value,
        mode: 'CUSTOM',
        customTuNgay: nextTu,
        customDenNgay: nextDen,
      });
      return;
    }
    onChange({ ...value, mode: nextMode });
  }

  function resetToCurrent() {
    setCustomError('');
    onChange({
      ...value,
      year: currentDefaults.year,
      month: currentDefaults.month,
      quarter: currentDefaults.quarter,
    });
  }

  function applyCustomDates() {
    setCustomError('');
    let tuNgay: string | null = null;
    let denNgay: string | null = null;
    if (tuNgayText.trim()) {
      const parsed = parseDateViToIso(tuNgayText);
      if (!parsed) {
        setCustomError('Từ ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      tuNgay = parsed;
    }
    if (denNgayText.trim()) {
      const parsed = parseDateViToIso(denNgayText);
      if (!parsed) {
        setCustomError('Đến ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      denNgay = parsed;
    }
    if (tuNgay && denNgay && tuNgay > denNgay) {
      setCustomError('Từ ngày không được sau đến ngày.');
      return;
    }
    if (!tuNgay && !denNgay) {
      onChange({ ...value, mode: 'ALL', customTuNgay: null, customDenNgay: null });
      return;
    }
    onChange({
      ...value,
      mode: 'CUSTOM',
      customTuNgay: tuNgay,
      customDenNgay: denNgay,
    });
  }

  const showStepper = value.mode === 'MONTH' || value.mode === 'QUARTER' || value.mode === 'YEAR';

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {MODES.map((m) => (
          <Chip
            key={m.key}
            label={m.label}
            selected={value.mode === m.key}
            disabled={disabled}
            onPress={() => selectMode(m.key)}
          />
        ))}
      </ScrollView>

      {showStepper ? (
        <View style={styles.stepperWrap}>
          <View style={styles.stepperRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kỳ trước"
              disabled={disabled}
              hitSlop={4}
              onPress={() => onChange(stepPeriodState(value, -1))}
              style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
            >
              <Text style={styles.stepBtnText}>‹ Trước</Text>
            </Pressable>
            <Text style={styles.stepLabel}>{formatPeriodLabel(value)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kỳ sau"
              disabled={disabled}
              hitSlop={4}
              onPress={() => onChange(stepPeriodState(value, 1))}
              style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
            >
              <Text style={styles.stepBtnText}>Sau ›</Text>
            </Pressable>
          </View>
          {!isDefaultCurrent ? (
            <View style={styles.resetRow}>
              <Button
                title="Về hiện tại"
                variant="soft"
                compact
                disabled={disabled}
                onPress={resetToCurrent}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {value.mode === 'CUSTOM' ? (
        <View style={styles.customBox}>
          <View style={styles.dateRow}>
            <View style={styles.dateCol}>
              <DateInput
                label="Từ ngày"
                value={tuNgayText}
                onChangeText={(val) => {
                  setTuNgayText(val);
                  if (customError) setCustomError('');
                }}
                clearable
                editable={!disabled}
                maxDate={parseDateViToIso(denNgayText) ?? undefined}
              />
            </View>
            <View style={styles.dateCol}>
              <DateInput
                label="Đến ngày"
                value={denNgayText}
                onChangeText={(val) => {
                  setDenNgayText(val);
                  if (customError) setCustomError('');
                }}
                clearable
                editable={!disabled}
                minDate={parseDateViToIso(tuNgayText) ?? undefined}
              />
            </View>
          </View>
          <Button
            title="Áp dụng khoảng ngày"
            secondary
            disabled={disabled}
            onPress={applyCustomDates}
          />
          <FormError message={customError} />
        </View>
      ) : null}
    </View>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  root: {
    gap: space.small,
  },
  chipRow: {
    flexDirection: 'row',
    gap: space.small,
    paddingVertical: 2,
  },
  stepperWrap: {
    gap: space.small,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  stepBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.inputBorder,
    backgroundColor: color.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnPressed: {
    backgroundColor: color.surfaceMuted,
  },
  stepBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: color.text,
  },
  stepLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: color.text,
  },
  resetRow: {
    alignItems: 'center',
  },
  customBox: {
    gap: space.small,
  },
  dateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  dateCol: {
    flexBasis: 160,
    flexGrow: 1,
  },
});
