import { SymbolView } from 'expo-symbols';
import { Fragment, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
} from 'react-native';

import { theme } from '@/components/auth-ui';
import { DateCalendar } from '@/components/date-calendar';
import { Chip } from '@/components/property-ui';
import { formatDateVi, parseDateViToIso, todayIsoLocal } from '@/lib/contract-api';

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

const segments = [
  { label: 'Ngày', placeholder: 'DD', length: 2 },
  { label: 'Tháng', placeholder: 'MM', length: 2 },
  { label: 'Năm', placeholder: 'YYYY', length: 4 },
];

export interface DateQuickOption {
  label: string;
  onSelect: () => void;
}

function extractReplacementDigit(prev: string, next: string, maxLength: number): string {
  if (prev.length === maxLength && next.length === maxLength + 1) {
    for (let i = 0; i < prev.length; i += 1) {
      if (next[i] !== prev[i]) return next[i]!;
    }
    return next.slice(-1);
  }
  return next.slice(0, maxLength);
}

export function DateInput({
  label,
  value,
  onChangeText,
  editable = true,
  clearable = false,
  helperText,
  quickOptions,
  minDate = '1900-01-01',
  maxDate = '2100-12-31',
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  editable?: boolean;
  clearable?: boolean;
  helperText?: string;
  quickOptions?: DateQuickOption[];
  minDate?: string;
  maxDate?: string;
}) {
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focused, setFocused] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const labelForControls = label.replace(/ \(DD\/MM\/YYYY\)| \*$/g, '');
  const parts = formatDateVi(value).split('/');
  const latestPartsRef = useRef<string[]>(segments.map((_, i) => parts[i] ?? ''));

  useEffect(() => {
    const synced = formatDateVi(value).split('/');
    latestPartsRef.current = segments.map((_, i) => synced[i] ?? '');
  }, [value]);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  function emitParts(nextParts: string[]) {
    latestPartsRef.current = nextParts;
    onChangeText(nextParts.some(Boolean) ? nextParts.join('/') : '');
  }

  function changeSegment(index: number, text: string, length: number) {
    if (!/^\d*$/.test(text)) {
      const pastedDate = parseDateViToIso(text);
      if (pastedDate) {
        const pastedParts = formatDateVi(pastedDate).split('/');
        emitParts(segments.map((_, i) => pastedParts[i] ?? ''));
      }
      return;
    }
    if (text.length === 8) {
      emitParts([text.slice(0, 2), text.slice(2, 4), text.slice(4)]);
      return;
    }

    const currentParts = latestPartsRef.current;
    const prev = currentParts[index] ?? '';
    const nextPart = text.length > length ? extractReplacementDigit(prev, text, length) : text;
    const next = segments.map((_, position) =>
      position === index ? nextPart : (currentParts[position] ?? ''),
    );
    emitParts(next);
    if (nextPart.length === length && prev.length < length && index < segments.length - 1) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handleSegmentFocus() {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
    setFocused(true);
  }

  function handleSegmentBlur(index: number) {
    if (index < 2) {
      const currentParts = latestPartsRef.current;
      const current = currentParts[index] ?? '';
      if (/^[1-9]$/.test(current)) {
        const next = segments.map((_, position) =>
          position === index ? `0${current}` : (currentParts[position] ?? ''),
        );
        emitParts(next);
      }
    }
    if (blurTimer.current) clearTimeout(blurTimer.current);
    blurTimer.current = setTimeout(() => {
      blurTimer.current = null;
      setFocused(false);
    }, 60);
  }

  const safeMaxDate = maxDate < minDate ? minDate : maxDate;
  const selectedIso = parseDateViToIso(value);
  const hasInvalidPartial = !focused && value.trim() !== '' && selectedIso === null;
  const initialIso = selectedIso ?? todayIsoLocal();
  const visibleIso = initialIso < minDate ? minDate : initialIso > safeMaxDate ? safeMaxDate : initialIso;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          hasInvalidPartial && styles.fieldError,
          !editable && styles.fieldDisabled,
        ]}
      >
        {segments.map(({ label: partLabel, placeholder, length }, index) => (
          <Fragment key={partLabel}>
            {index > 0 ? (
              <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.slash}>
                /
              </Text>
            ) : null}
            <TextInput
              ref={(input) => { inputs.current[index] = input; }}
              accessibilityLabel={`${labelForControls}, ${partLabel.toLowerCase()}`}
              value={parts[index] ?? ''}
              placeholder={placeholder}
              placeholderTextColor={theme.color.muted}
              onChangeText={(text) => changeSegment(index, text, length)}
              onKeyPress={({ nativeEvent }) => {
                if (
                  nativeEvent.key === 'Backspace' &&
                  (latestPartsRef.current[index] ?? '') === '' &&
                  index > 0
                ) {
                  inputs.current[index - 1]?.focus();
                }
              }}
              onFocus={handleSegmentFocus}
              onBlur={() => handleSegmentBlur(index)}
              inputMode="numeric"
              editable={editable}
              selectTextOnFocus
              style={[styles.segment, length === 4 && styles.year]}
            />
          </Fragment>
        ))}
        <View style={styles.trailingActions}>
          {clearable && editable && value.trim() !== '' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Xóa ${labelForControls}`}
              hitSlop={4}
              onPress={() => {
                emitParts(['', '', '']);
                setCalendarOpen(false);
              }}
              style={({ pressed }) => [styles.clearButton, pressed && styles.calendarPressed]}
            >
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'close', web: 'close' }}
                size={18}
                tintColor={theme.color.subtle}
              />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mở lịch: ${labelForControls}`}
            accessibilityState={{ disabled: !editable, expanded: calendarOpen }}
            hitSlop={4}
            disabled={!editable}
            onPress={() => {
              Keyboard.dismiss();
              setCalendarOpen((open) => !open);
            }}
            style={({ pressed }) => [styles.calendarButton, pressed && styles.calendarPressed]}
          >
            <SymbolView
              name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
              size={20}
              tintColor={editable ? theme.color.primary : theme.color.muted}
            />
          </Pressable>
        </View>
      </View>
      {hasInvalidPartial ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          Ngày chưa hợp lệ (nhập đủ DD/MM/YYYY).
        </Text>
      ) : null}
      {calendarOpen && editable ? (
        <DateCalendar
          label={labelForControls}
          selected={selectedIso === visibleIso}
          date={new Date(`${visibleIso}T12:00:00`)}
          minDate={new Date(`${minDate}T00:00:00`)}
          maxDate={new Date(`${safeMaxDate}T23:59:59`)}
          onClose={() => setCalendarOpen(false)}
          onSelect={(date) => {
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            emitParts([day, month, String(date.getFullYear())]);
            setCalendarOpen(false);
          }}
        />
      ) : null}
      {quickOptions && quickOptions.length > 0 ? (
        <View style={styles.quickRow}>
          {quickOptions.map((opt) => (
            <Chip
              key={opt.label}
              label={opt.label}
              selected={false}
              disabled={!editable}
              onPress={opt.onSelect}
            />
          ))}
        </View>
      ) : null}
      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.space.small },
  label: { color: theme.color.secondaryText, fontSize: theme.font.label, fontWeight: '600' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: theme.touch,
    paddingLeft: theme.space.small,
    borderWidth: 1,
    borderColor: theme.color.inputBorder,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.surface,
  },
  fieldFocused: { borderColor: theme.color.primary },
  fieldError: { borderColor: theme.color.error },
  fieldDisabled: { backgroundColor: theme.color.surfaceMuted },
  segment: {
    minWidth: 34,
    paddingHorizontal: 2,
    minHeight: theme.touch - 2,
    textAlign: 'center',
    color: theme.color.text,
    fontSize: theme.font.body,
    fontVariant: ['tabular-nums'],
    ...webNoOutline,
  },
  year: { minWidth: 54 },
  slash: { color: theme.color.secondaryText, fontSize: theme.font.body, paddingHorizontal: 1 },
  trailingActions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  clearButton: {
    minWidth: 40,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
  },
  calendarButton: {
    minWidth: theme.touch,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
  },
  calendarPressed: { backgroundColor: theme.color.primarySoft },
  errorText: { fontSize: 13, color: theme.color.error },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.small },
  helper: { fontSize: 13, color: theme.color.muted },
});
