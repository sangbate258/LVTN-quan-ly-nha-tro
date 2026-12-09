import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { Chip } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { KHU_DAY_TANG_SEPARATOR, renameDay, type RenameDayResult } from '@/lib/property-api';

function buildPrefixPreview(prefix: string, sampleRoomNames: string[]): string {
  const numbered = sampleRoomNames
    .map((raw) => {
      const trimmed = raw.trim();
      const match = trimmed.match(/^(.*?)([0-9]+)$/);
      return match?.[2] ? { orig: trimmed, digits: match[2] } : null;
    })
    .filter((item): item is { orig: string; digits: string } => item !== null)
    .slice(0, 2);

  if (numbered.length > 0) {
    return `Ví dụ: ${numbered.map((item) => `${item.orig} → ${prefix}${item.digits}`).join(', ')}`;
  }
  return `Ví dụ: A01 → ${prefix}01, A101 → ${prefix}101`;
}

export function RenameDayModal({
  maNhaTro,
  days,
  initialDay,
  sampleRoomsByDay,
  onCancel,
  onSaved,
}: {
  maNhaTro: number;
  days: string[];
  initialDay: string;
  sampleRoomsByDay: Record<string, string[]>;
  onCancel: () => void;
  onSaved: (result: RenameDayResult) => void;
}) {
  const { request } = useAuth();
  const { busy, error: serverError, run } = useAuthAction();
  const savingRef = useRef(false);

  const [tenDayCu, setTenDayCu] = useState(initialDay);
  const [tenDayMoi, setTenDayMoi] = useState(initialDay);
  const [tienToPhongMoi, setTienToPhongMoi] = useState('');
  const [localError, setLocalError] = useState('');

  function selectDay(day: string) {
    setTenDayCu(day);
    setTenDayMoi(day);
    setLocalError('');
  }

  function handleSave() {
    if (busy || savingRef.current) return;
    const trimmedNewDay = tenDayMoi.trim();
    const trimmedPrefix = tienToPhongMoi.trim();

    if (!trimmedNewDay) {
      setLocalError('Vui lòng nhập tên dãy mới.');
      return;
    }
    if (trimmedNewDay.includes(KHU_DAY_TANG_SEPARATOR)) {
      setLocalError(`Tên dãy không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`);
      return;
    }
    if (trimmedNewDay === tenDayCu && !trimmedPrefix) {
      setLocalError('Vui lòng đổi tên dãy hoặc nhập tiền tố tên phòng mới.');
      return;
    }

    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        const res = await renameDay(request, maNhaTro, {
          tenDayCu,
          tenDayMoi: trimmedNewDay,
          tienToPhongMoi: trimmedPrefix || null,
        });
        onSaved(res);
      } finally {
        savingRef.current = false;
      }
    });
  }

  const trimmedPrefix = tienToPhongMoi.trim();
  const prefixHelper = trimmedPrefix
    ? buildPrefixPreview(trimmedPrefix, sampleRoomsByDay[tenDayCu] ?? [])
    : 'Để trống nếu giữ nguyên tên phòng hiện tại.';

  return (
    <DialogModal
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        Đổi tên dãy
      </Text>
      {days.length >= 2 ? (
        <View style={styles.dayPicker}>
          <Text style={styles.pickerLabel}>Chọn dãy cần đổi</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {days.map((day) => (
              <Chip
                key={day}
                label={day}
                selected={tenDayCu === day}
                disabled={busy}
                onPress={() => selectDay(day)}
              />
            ))}
          </ScrollView>
        </View>
      ) : (
        <Text style={styles.subtitle}>Đang đổi tên cho {tenDayCu}</Text>
      )}

      <TextField
        label="Tên dãy mới *"
        autoCapitalize="words"
        autoFocus={days.length < 2}
        maxLength={50}
        placeholder="Ví dụ: Khu Trước, Dãy 1"
        value={tenDayMoi}
        onChangeText={(val) => {
          setTenDayMoi(val);
          if (localError) setLocalError('');
        }}
        editable={!busy}
        onSubmitEditing={handleSave}
      />

      <TextField
        label="Đổi tiền tố tên phòng (tùy chọn)"
        autoCapitalize="characters"
        maxLength={30}
        placeholder="Ví dụ: K, P, KT-"
        helper={prefixHelper}
        value={tienToPhongMoi}
        onChangeText={(val) => {
          setTienToPhongMoi(val);
          if (localError) setLocalError('');
        }}
        editable={!busy}
        onSubmitEditing={handleSave}
      />

      <FormError message={localError || serverError} />
      <Button title={busy ? 'Đang lưu…' : 'Lưu thay đổi'} disabled={busy} onPress={handleSave} />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </DialogModal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
  subtitle: { fontSize: font.label, color: color.subtle, fontWeight: '600' },
  dayPicker: { gap: space.small },
  pickerLabel: { fontSize: font.label, color: color.muted, fontWeight: '600' },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
});
