import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, theme } from '@/components/auth-ui';

export type DateCalendarProps = {
  label: string;
  selected: boolean;
  date: Date;
  minDate: Date;
  maxDate: Date;
  onSelect: (date: Date) => void;
  onClose: () => void;
};

export function DateCalendar({ date, minDate, maxDate, onSelect, onClose }: DateCalendarProps) {
  const dateTime = date.getTime();
  const [draftState, setDraftState] = useState<{ baseTime: number; value: Date } | null>(null);
  const draft = draftState && draftState.baseTime === dateTime ? draftState.value : date;
  const inline = Platform.OS === 'ios';

  return (
    <>
      <DateTimePicker
        mode="date"
        presentation={inline ? 'inline' : 'dialog'}
        display="inline"
        value={draft}
        minimumDate={minDate}
        maximumDate={maxDate}
        locale="vi-VN"
        accentColor={theme.color.primary}
        positiveButton={{ label: 'Chọn ngày' }}
        negativeButton={{ label: 'Hủy' }}
        onValueChange={(_, pickedDate) => {
          if (inline) setDraftState({ baseTime: dateTime, value: pickedDate });
          else onSelect(pickedDate);
        }}
        onDismiss={onClose}
        style={inline ? styles.inlinePicker : undefined}
      />
      {inline ? (
        <View style={styles.actions}>
          <View style={styles.btnWrap}>
            <Button title="Hủy" secondary onPress={onClose} />
          </View>
          <View style={styles.btnWrap}>
            <Button title="Chọn ngày" onPress={() => onSelect(draft)} />
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  inlinePicker: { width: '100%' },
  actions: { flexDirection: 'row', gap: theme.space.small },
  btnWrap: { flex: 1 },
});
