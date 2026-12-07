import { SymbolView } from 'expo-symbols';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatVndByUnit, formatVndInput } from '@/lib/property-api';

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

export const theme = {
  color: {
    background: '#F3F6FA',
    surface: '#FFFFFF',
    surfaceMuted: '#F8FAFC',
    text: '#0F172A',
    secondaryText: '#334155',
    muted: '#475569',
    subtle: '#64748B',
    primary: '#1746A2',
    pressed: '#123578',
    primarySoft: '#E8F0FE',
    primaryBorder: '#C6DAFC',
    border: '#E6EBF2',
    cardBorder: 'rgba(15, 23, 42, 0.08)',
    inputBorder: '#CBD5E1',
    divider: '#F1F5F9',
    segmentBg: '#EEF2F6',
    white: '#FFFFFF',
    error: '#B91C1C',
    errorSoft: '#FEF2F2',
    errorBorder: '#FECACA',
    success: '#047857',
    successSoft: '#ECFDF5',
    successBorder: '#A7F3D0',
    warning: '#B45309',
    warningSoft: '#FFFBEB',
    warningBorder: '#FDE68A',
    disabled: '#E2E8F0',
  },
  font: { title: 26, section: 17, body: 15, label: 13 },
  space: { xs: 4, small: 8, md: 12, medium: 16, large: 24 },
  radius: { sm: 10, md: 12, lg: 16, xl: 20, pill: 999 },
  touch: 48,
  shadow: {
    modal: Platform.select({
      web: { boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)' },
      default: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.16,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      },
    }),
  },
};

export function Screen({
  title,
  subtitle,
  hideTitle = false,
  centered = false,
  safeTop = false,
  inTab = false,
  children,
}: PropsWithChildren<{
  title: string;
  subtitle?: string;
  hideTitle?: boolean;
  centered?: boolean;
  safeTop?: boolean;
  inTab?: boolean;
}>) {
  const edges: ('top' | 'right' | 'bottom' | 'left')[] = [
    'left',
    'right',
    ...(safeTop ? (['top'] as const) : []),
    ...(inTab ? [] : (['bottom'] as const)),
  ];

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, centered && styles.scrollCentered]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            {!hideTitle ? (
              <View style={styles.headerBlock}>
                <Text accessibilityRole="header" style={styles.title}>
                  {title}
                </Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
            ) : null}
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
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={styles.errorBox}
    >
      <SymbolView
        name={{
          ios: 'exclamationmark.circle',
          android: 'error_outline',
          web: 'error_outline',
        }}
        size={18}
        tintColor={color.error}
      />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function FormStatus({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite" role="status" style={styles.statusBox}>
      <SymbolView
        name={{
          ios: 'checkmark.circle',
          android: 'check_circle',
          web: 'check_circle',
        }}
        size={18}
        tintColor={color.success}
      />
      <Text style={styles.statusText}>{message}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled = false,
  secondary = false,
  variant = 'primary',
  compact = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  variant?: 'primary' | 'secondary' | 'soft' | 'ghost' | 'success' | 'danger';
  compact?: boolean;
}) {
  const resolved = secondary ? 'secondary' : variant;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={resolved === 'success' ? title : undefined}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        resolved === 'secondary' && styles.secondary,
        resolved === 'soft' && styles.soft,
        resolved === 'ghost' && styles.ghost,
        resolved === 'success' && styles.successButton,
        resolved === 'danger' && styles.dangerButton,
        pressed &&
          (resolved === 'primary'
            ? styles.pressed
            : resolved === 'soft'
              ? styles.softPressed
              : resolved === 'danger'
                ? styles.dangerPressed
                : styles.secondaryPressed),
        disabled && styles.disabled,
      ]}
    >
      {resolved === 'success' ? (
        <SymbolView
          name={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }}
          size={18}
          tintColor={color.success}
        />
      ) : null}
      <Text
        accessibilityLiveRegion={resolved === 'success' ? 'polite' : undefined}
        style={[
          styles.buttonText,
          resolved === 'secondary' && styles.secondaryText,
          (resolved === 'soft' || resolved === 'ghost') && styles.accentText,
          resolved === 'success' && styles.successButtonText,
          resolved === 'danger' && styles.dangerText,
          disabled && styles.disabledText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function TextField({
  label,
  money,
  helper,
  value,
  onChangeText,
  keyboardType,
  secureTextEntry,
  onFocus,
  onBlur,
  style,
  ...props
}: TextInputProps & { label: string; money?: true | 'signed'; helper?: string }) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const signed = money === 'signed';
  const isPassword = Boolean(secureTextEntry);
  const displayValue = money && value !== undefined ? formatVndInput(value, '', signed) : value;
  const numericRaw = displayValue ? displayValue.replace(/[.,\sđ₫]/g, '') : '';
  const amount =
    money && numericRaw && numericRaw !== '-' && Number.isFinite(Number(numericRaw))
      ? Number(numericRaw)
      : null;

  const resolvedKeyboardType =
    keyboardType ??
    (money
      ? signed
        ? Platform.OS === 'ios'
          ? 'numbers-and-punctuation'
          : 'default'
        : 'number-pad'
      : undefined);

  const handleMoneyChange = (next: string) => {
    const formatted = formatVndInput(next, displayValue ?? '', signed);
    onChangeText?.(formatted.replace(/[.,\sđ₫]/g, ''));
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {money ? (
        <View
          style={[
            styles.moneyContainer,
            focused && styles.inputFocused,
            props.editable === false && styles.inputReadOnly,
          ]}
        >
          <TextInput
            accessibilityLabel={label}
            value={displayValue}
            onChangeText={handleMoneyChange}
            keyboardType={resolvedKeyboardType}
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#94A3B8"
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[
              styles.moneyInput,
              webNoOutline,
              props.editable === false && styles.inputReadOnlyText,
              style,
            ]}
            {...props}
          />
          <Text style={styles.moneySuffix}>đ</Text>
        </View>
      ) : isPassword ? (
        <View
          style={[
            styles.passwordContainer,
            focused && styles.inputFocused,
            props.editable === false && styles.inputReadOnly,
          ]}
        >
          <TextInput
            accessibilityLabel={label}
            value={displayValue}
            onChangeText={onChangeText}
            keyboardType={resolvedKeyboardType}
            secureTextEntry={!revealed}
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#94A3B8"
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[
              styles.passwordInput,
              webNoOutline,
              props.editable === false && styles.inputReadOnlyText,
              style,
            ]}
            {...props}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            onPress={() => setRevealed((prev) => !prev)}
            style={styles.eyeButton}
          >
            <SymbolView
              name={{
                ios: revealed ? 'eye.slash' : 'eye',
                android: revealed ? 'visibility_off' : 'visibility',
                web: revealed ? 'visibility_off' : 'visibility',
              }}
              size={20}
              tintColor={color.subtle}
            />
          </Pressable>
        </View>
      ) : (
        <TextInput
          accessibilityLabel={label}
          value={displayValue}
          onChangeText={onChangeText}
          keyboardType={resolvedKeyboardType}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor="#94A3B8"
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            webNoOutline,
            style,
            focused && styles.inputFocused,
            props.editable === false && styles.inputReadOnly,
          ]}
          {...props}
        />
      )}
      {amount !== null ? <Text style={styles.moneyHint}>{formatVndByUnit(amount)}</Text> : null}
      {helper ? <Text style={styles.moneyHint}>{helper}</Text> : null}
    </View>
  );
}

export function DialogModal({
  visible = true,
  onRequestClose,
  maxWidth = 440,
  accessibilityLabel,
  scrollable = true,
  avoidKeyboard = true,
  fixedLayout = false,
  wrapHost,
  dialogStyle,
  children,
}: PropsWithChildren<{
  visible?: boolean;
  onRequestClose: () => void;
  maxWidth?: number;
  accessibilityLabel?: string;
  scrollable?: boolean;
  avoidKeyboard?: boolean;
  fixedLayout?: boolean;
  wrapHost?: (inner: ReactNode) => ReactNode;
  dialogStyle?: StyleProp<ViewStyle>;
}>) {
  const card = (
    <View
      accessibilityViewIsModal
      style={[
        styles.dialogCard,
        { maxWidth },
        fixedLayout && styles.dialogCardFixed,
        dialogStyle,
      ]}
    >
      {children}
    </View>
  );

  const innerBody = scrollable ? (
    <ScrollView contentContainerStyle={styles.dialogCenter} keyboardShouldPersistTaps="handled">
      {card}
    </ScrollView>
  ) : (
    <View style={styles.dialogFixedCenter}>{card}</View>
  );

  const keyboardWrapped = avoidKeyboard ? (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {innerBody}
    </KeyboardAvoidingView>
  ) : (
    innerBody
  );

  return (
    <Modal
      visible={visible}
      transparent
      accessibilityLabel={accessibilityLabel}
      onRequestClose={onRequestClose}
    >
      <SafeAreaView style={styles.dialogOverlay}>
        {wrapHost ? wrapHost(keyboardWrapped) : keyboardWrapped}
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space, radius, touch } = theme;
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.background },
  fill: { flex: 1 },
  scroll: {
    paddingHorizontal: space.medium,
    paddingTop: space.medium,
    paddingBottom: 32,
  },
  scrollCentered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: { alignSelf: 'center', width: '100%', maxWidth: 460, gap: space.medium },
  headerBlock: { gap: 4 },
  title: {
    fontSize: font.title,
    lineHeight: 33,
    letterSpacing: -0.4,
    color: color.text,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: color.subtle,
  },
  body: { fontSize: font.body, lineHeight: 22, color: color.muted },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: color.errorSoft,
    borderWidth: 1,
    borderColor: color.errorBorder,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: color.error,
    fontWeight: '600',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: color.successSoft,
    borderWidth: 1,
    borderColor: color.successBorder,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  statusText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: color.success,
    fontWeight: '600',
  },
  field: { gap: 6 },
  moneyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch,
    borderWidth: 1,
    borderColor: color.inputBorder,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    paddingLeft: 14,
    paddingRight: 12,
    gap: 8,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch,
    borderWidth: 1,
    borderColor: color.inputBorder,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    paddingLeft: 14,
    paddingRight: 4,
    gap: 4,
  },
  passwordInput: {
    flex: 1,
    minHeight: touch - 2,
    paddingVertical: 10,
    color: color.text,
    fontSize: font.body,
  },
  eyeButton: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moneyInput: {
    flex: 1,
    minHeight: touch - 2,
    paddingVertical: 10,
    color: color.text,
    fontSize: font.body,
    fontVariant: ['tabular-nums'],
  },
  moneySuffix: {
    fontSize: 14,
    fontWeight: '600',
    color: color.subtle,
    paddingLeft: 8,
    borderLeftWidth: 1,
    borderLeftColor: color.border,
  },
  moneyHint: { color: color.muted, fontSize: font.label },
  label: { fontSize: 14, fontWeight: '600', color: color.secondaryText },
  input: {
    minHeight: touch,
    borderWidth: 1,
    borderColor: color.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: font.body,
  },
  inputFocused: {
    borderColor: color.primary,
    borderWidth: 1.5,
  },
  inputReadOnly: {
    backgroundColor: color.surfaceMuted,
    color: color.muted,
  },
  inputReadOnlyText: {
    color: color.muted,
  },
  button: {
    minHeight: touch,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: color.primary,
    borderRadius: radius.md,
    paddingHorizontal: space.medium,
    paddingVertical: 11,
    backgroundColor: color.primary,
  },
  buttonCompact: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  secondary: {
    backgroundColor: color.segmentBg,
    borderColor: 'transparent',
  },
  soft: {
    backgroundColor: color.primarySoft,
    borderColor: 'transparent',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    minHeight: 42,
  },
  successButton: {
    flexDirection: 'row',
    gap: space.small,
    backgroundColor: color.successSoft,
    borderColor: color.successBorder,
  },
  dangerButton: {
    backgroundColor: color.errorSoft,
    borderColor: color.errorBorder,
  },
  secondaryPressed: { backgroundColor: '#E2E8F0' },
  softPressed: { backgroundColor: '#D2E3FC' },
  dangerPressed: { backgroundColor: '#FEE2E2' },
  pressed: { backgroundColor: color.pressed, borderColor: color.pressed },
  disabled: { backgroundColor: color.disabled, borderColor: color.border },
  buttonText: {
    fontSize: font.body,
    fontWeight: '600',
    color: color.white,
    textAlign: 'center',
  },
  secondaryText: { color: color.text },
  accentText: { color: color.primary },
  successButtonText: { color: color.success },
  dangerText: { color: color.error },
  disabledText: { color: color.subtle },
  dialogOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  dialogCenter: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialogFixedCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.medium,
  },
  dialogCard: {
    width: '100%',
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  dialogCardFixed: {
    maxHeight: '90%',
  },
});
