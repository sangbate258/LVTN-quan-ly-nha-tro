import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const theme = {
  color: {
    background: '#FAFAFC', text: '#192437', muted: '#475569',
    primary: '#1746A2', pressed: '#123578', border: '#6B7890',
    white: '#FFFFFF', error: '#9C2020', disabled: '#DCE2EB',
  },
  font: { title: 28, body: 16 },
  space: { small: 8, medium: 16, large: 24 },
  touch: 48,
};

export function Screen({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Body({ children }: PropsWithChildren) {
  return <Text style={styles.body}>{children}</Text>;
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{message}</Text>;
}

export function FormStatus({ message }: { message: string }) {
  if (!message) return null;
  return <Text accessibilityLiveRegion="polite" role="status" style={styles.body}>{message}</Text>;
}

export function Button({ title, onPress, disabled = false, secondary = false }: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        pressed && (secondary ? styles.secondaryPressed : styles.pressed),
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, (secondary || disabled) && styles.secondaryText]}>{title}</Text>
    </Pressable>
  );
}

export function TextField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={theme.color.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.background },
  fill: { flex: 1 },
  scroll: { padding: space.large },
  content: { alignSelf: 'center', width: '100%', maxWidth: 440, gap: space.medium },
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
  body: { fontSize: font.body, color: color.muted },
  error: { fontSize: font.body, color: color.error, fontWeight: '600' },
  field: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  input: {
    minHeight: touch, borderWidth: 1, borderColor: color.border, borderRadius: 8,
    paddingHorizontal: space.medium, paddingVertical: space.small,
    backgroundColor: color.white, color: color.text, fontSize: font.body,
  },
  button: {
    minHeight: touch, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: color.primary, borderRadius: 8,
    paddingHorizontal: space.medium, paddingVertical: space.small,
    backgroundColor: color.primary,
  },
  secondary: { backgroundColor: color.white },
  secondaryPressed: { backgroundColor: color.disabled },
  pressed: { backgroundColor: color.pressed },
  disabled: { backgroundColor: color.disabled, borderColor: color.border },
  buttonText: { fontSize: font.body, fontWeight: '600', color: color.white, textAlign: 'center' },
  secondaryText: { color: color.text },
});
