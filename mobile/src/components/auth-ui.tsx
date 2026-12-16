import { SymbolView } from 'expo-symbols';
import {
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatVndByUnit, formatVndInput } from '@/lib/property-api';
import { theme } from '@/lib/theme';

export { theme };

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

function useScrollFocusedInputIntoView(
  scrollRef: RefObject<ScrollViewInstance | null>,
  contentRef: RefObject<ViewInstance | null>,
  scrollYRef: RefObject<number>,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const sub = Keyboard.addListener('keyboardDidShow', (event) => {
      const keyboardTopY = event.endCoordinates.screenY;
      if (!Number.isFinite(keyboardTopY) || keyboardTopY <= 0) return;
      if (timer) clearTimeout(timer);
      // Chờ Android SOFT_INPUT_ADJUST_RESIZE / KeyboardAvoidingView cập nhật kích thước rồi mới cuộn ô đang nhập lên trên bàn phím.
      timer = setTimeout(() => {
        const scrollView = scrollRef.current;
        const contentNode = contentRef.current;
        const focused = TextInput.State.currentlyFocusedInput();
        if (
          !scrollView ||
          !contentNode ||
          !focused ||
          typeof focused.measureLayout !== 'function' ||
          typeof focused.measureInWindow !== 'function'
        ) {
          return;
        }
        focused.measureLayout(
          contentNode,
          () => {
            focused.measureInWindow((_x, y, _w, h) => {
              const overlap = y + h - (keyboardTopY - 24);
              if (overlap > 0) {
                scrollView.scrollTo({
                  y: Math.max(0, scrollYRef.current + overlap),
                  animated: true,
                });
              }
            });
          },
          () => undefined,
        );
      }, 90);
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [contentRef, enabled, scrollRef, scrollYRef]);
}

export function Screen({
  title,
  subtitle,
  hideTitle = false,
  centered = false,
  safeTop = false,
  inTab = false,
  scrollable = true,
  refreshing = false,
  onRefresh,
  floatingStatus = '',
  onDismissStatus,
  children,
}: PropsWithChildren<{
  title: string;
  subtitle?: string;
  hideTitle?: boolean;
  centered?: boolean;
  safeTop?: boolean;
  inTab?: boolean;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  floatingStatus?: string;
  onDismissStatus?: () => void;
}>) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentMaxWidth = width >= 768 ? 680 : 460;
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const contentRef = useRef<ViewInstance | null>(null);
  const scrollYRef = useRef(0);
  const onDismissRef = useRef(onDismissStatus);

  useScrollFocusedInputIntoView(scrollRef, contentRef, scrollYRef, scrollable);

  const keyboardBehavior = Platform.OS === 'ios' ? 'padding' : undefined;
  const keyboardVerticalOffset = Platform.OS === 'ios' && !safeTop ? insets.top + 44 : 0;
  useEffect(() => {
    onDismissRef.current = onDismissStatus;
  }, [onDismissStatus]);

  const hasDismiss = Boolean(onDismissStatus);
  useEffect(() => {
    if (!floatingStatus || !hasDismiss) return;
    const timer = setTimeout(() => {
      onDismissRef.current?.();
    }, 3500);
    return () => clearTimeout(timer);
  }, [floatingStatus, hasDismiss]);

  const edges: ('top' | 'right' | 'bottom' | 'left')[] = [
    'left',
    'right',
    ...(safeTop ? (['top'] as const) : []),
    ...(inTab ? [] : (['bottom'] as const)),
  ];

  const headerBlock = !hideTitle ? (
    <View style={styles.headerBlock}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={keyboardBehavior}
        keyboardVerticalOffset={keyboardVerticalOffset}
      >
        {scrollable ? (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.scroll, centered && styles.scrollCentered]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={color.primary}
                  colors={[color.primary]}
                />
              ) : undefined
            }
          >
            <View ref={contentRef} style={[styles.content, { maxWidth: contentMaxWidth }]}>
              {headerBlock}
              {children}
            </View>
          </ScrollView>
        ) : (
          <View style={[styles.fill, styles.nonScrollWrap]}>
            {headerBlock ? (
              <View style={[styles.nonScrollHeader, { maxWidth: contentMaxWidth }]}>
                {headerBlock}
              </View>
            ) : null}
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
      {floatingStatus ? (
        <View pointerEvents="box-none" style={styles.floatingWrap}>
          <View
            accessibilityLiveRegion="polite"
            role="status"
            style={[styles.floatingSnackbar, { maxWidth: contentMaxWidth }]}
          >
            <SymbolView
              name={{
                ios: 'checkmark.circle',
                android: 'check_circle',
                web: 'check_circle',
              }}
              size={18}
              tintColor={color.success}
            />
            <Text style={styles.statusText}>{floatingStatus}</Text>
            {onDismissStatus ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng thông báo"
                hitSlop={8}
                onPress={onDismissStatus}
                style={styles.floatingClose}
              >
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={16}
                  tintColor={color.success}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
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
      hitSlop={compact ? 4 : undefined}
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
  suffix,
  helper,
  value,
  onChangeText,
  keyboardType,
  secureTextEntry,
  onFocus,
  onBlur,
  style,
  ...props
}: TextInputProps & {
  label: string;
  money?: true | 'signed';
  suffix?: string;
  helper?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const signed = money === 'signed';
  const resolvedSuffix = money ? 'đ' : suffix;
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
      {resolvedSuffix ? (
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
            onChangeText={money ? handleMoneyChange : onChangeText}
            keyboardType={resolvedKeyboardType}
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor={color.subtle}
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
          <Text style={styles.moneySuffix}>{resolvedSuffix}</Text>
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
            placeholderTextColor={color.subtle}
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
            hitSlop={4}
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
          placeholderTextColor={color.subtle}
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
  footer,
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
  footer?: ReactNode;
}>) {
  const dialogScrollRef = useRef<ScrollViewInstance | null>(null);
  const dialogCardRef = useRef<ViewInstance | null>(null);
  const dialogScrollYRef = useRef(0);
  useScrollFocusedInputIntoView(
    dialogScrollRef,
    dialogCardRef,
    dialogScrollYRef,
    visible && (scrollable || Boolean(footer)) && avoidKeyboard,
  );

  const card = footer ? (
    <View
      ref={dialogCardRef}
      accessibilityViewIsModal
      style={[
        styles.dialogCard,
        styles.dialogCardWithFooter,
        { maxWidth },
        dialogStyle,
      ]}
    >
      <ScrollView
        ref={dialogScrollRef}
        style={styles.dialogFooterBodyScroll}
        contentContainerStyle={styles.dialogFooterBodyContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={(e) => {
          dialogScrollYRef.current = e.nativeEvent.contentOffset.y;
        }}
      >
        {children}
      </ScrollView>
      <View style={styles.dialogFooter}>{footer}</View>
    </View>
  ) : (
    <View
      ref={dialogCardRef}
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

  const innerBody = footer || !scrollable ? (
    <View style={styles.dialogFixedCenter}>{card}</View>
  ) : (
    <ScrollView
      ref={dialogScrollRef}
      contentContainerStyle={styles.dialogCenter}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEventThrottle={16}
      onScroll={(e) => {
        dialogScrollYRef.current = e.nativeEvent.contentOffset.y;
      }}
    >
      {card}
    </ScrollView>
  );

  const keyboardWrapped =
    avoidKeyboard && Platform.OS === 'ios' ? (
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        {innerBody}
      </KeyboardAvoidingView>
    ) : (
      innerBody
    );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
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
  nonScrollWrap: { flex: 1 },
  nonScrollHeader: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: space.medium,
    paddingTop: space.medium,
  },
  floatingWrap: {
    position: 'absolute',
    left: space.medium,
    right: space.medium,
    bottom: space.medium,
    alignItems: 'center',
  },
  floatingSnackbar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.successSoft,
    borderWidth: 1,
    borderColor: color.successBorder,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...theme.shadow.modal,
  },
  floatingClose: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    width: 44,
    height: 44,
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
    minHeight: 44,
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
    minHeight: 44,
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
  secondaryPressed: { backgroundColor: color.disabled },
  softPressed: { backgroundColor: color.primarySoftPressed },
  dangerPressed: { backgroundColor: color.errorSoftPressed },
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
  dialogCardWithFooter: {
    maxHeight: '88%',
    paddingBottom: space.medium,
  },
  dialogFooterBodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  dialogFooterBodyContent: {
    gap: space.medium,
  },
  dialogFooter: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
    paddingTop: space.md,
    gap: space.small,
  },
});
