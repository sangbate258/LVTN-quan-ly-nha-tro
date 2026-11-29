import { StyleSheet, Text, View } from 'react-native';

import { TextField, theme } from '@/components/auth-ui';
import { Chip } from '@/components/property-ui';

export interface DateQuickOption {
  label: string;
  onSelect: () => void;
}

export function DateInput({
  label,
  value,
  onChangeText,
  placeholder = 'DD/MM/YYYY (vd. 29/11/2026)',
  editable = true,
  helperText,
  quickOptions,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  helperText?: string;
  quickOptions?: DateQuickOption[];
}) {
  return (
    <View style={styles.wrap}>
      <TextField
        label={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        editable={editable}
      />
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
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.small },
  helper: { fontSize: 13, color: theme.color.muted },
});
