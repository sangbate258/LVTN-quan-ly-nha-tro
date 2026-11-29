import { SymbolView } from 'expo-symbols';
import type { PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Body, Button, theme } from '@/components/auth-ui';
import type { StatusMeta } from '@/lib/property-api';

export async function copyText(text: string): Promise<'copied' | 'shared' | 'manual'> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'manual';
    }
  }
  try {
    await Share.share({ message: text });
    return 'shared';
  } catch {
    return 'manual';
  }
}

export function Card({
  children,
  onPress,
}: PropsWithChildren<{ onPress?: () => void }>) {
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={styles.card}>{children}</View>;
}

export function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function SettingRow({
  label,
  hint,
  onPress,
  disabled = false,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingRow,
        pressed && styles.pressed,
        disabled && styles.rowDisabled,
      ]}
    >
      <View style={styles.settingTextWrap}>
        <Text style={styles.settingLabel}>{label}</Text>
        {hint ? <Text style={styles.settingHint}>{hint}</Text> : null}
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={20}
        tintColor={color.muted}
      />
    </Pressable>
  );
}

export function StatusBadge({ meta }: { meta: StatusMeta }) {
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
    >
      <Text style={[styles.badgeText, { color: meta.text }]}>{meta.label}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && (selected ? styles.chipSelectedPressed : styles.pressed),
        disabled && styles.rowDisabled,
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function DangerButton({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dangerButton,
        pressed && styles.dangerPressed,
        disabled && styles.rowDisabled,
      ]}
    >
      <Text style={styles.dangerButtonText}>{title}</Text>
    </Pressable>
  );
}

export function KeyValueRow({
  label,
  value,
  selectable = false,
}: {
  label: string;
  value: string;
  selectable?: boolean;
}) {
  return (
    <View style={styles.kvRow}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text selectable={selectable} style={styles.kvValue}>
        {value}
      </Text>
    </View>
  );
}

export function InfoBanner({
  message,
  tone = 'info',
}: {
  message: string;
  tone?: 'info' | 'warning';
}) {
  return (
    <View style={[styles.banner, tone === 'warning' && styles.bannerWarning]}>
      <Text style={[styles.bannerText, tone === 'warning' && styles.bannerWarningText]}>
        {message}
      </Text>
    </View>
  );
}

export function LoadingBox({ label = 'Đang tải dữ liệu…' }: { label?: string }) {
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator color={color.primary} size="large" />
      <Body>{label}</Body>
    </View>
  );
}

export function ErrorRetryBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.stateBox}>
      <Text accessibilityRole="alert" style={styles.errorText}>
        {message}
      </Text>
      <Button title="Thử lại" secondary onPress={onRetry} />
    </View>
  );
}

export function EmptyBox({
  title,
  description,
  actionTitle,
  onAction,
}: {
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.stateBox}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Body>{description}</Body> : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} onPress={onAction} />
      ) : null}
    </View>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.white,
    padding: space.medium,
    gap: space.small,
  },
  cardPressed: {
    backgroundColor: color.disabled,
  },
  sectionHeader: {
    gap: 2,
    marginTop: space.small,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: color.muted,
  },
  settingRow: {
    minHeight: touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
    paddingHorizontal: space.medium,
    paddingVertical: 12,
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 8,
  },
  settingTextWrap: {
    flex: 1,
    gap: 2,
  },
  settingLabel: {
    fontSize: font.body,
    fontWeight: '600',
    color: color.text,
  },
  settingHint: {
    fontSize: 14,
    color: color.muted,
  },
  pressed: {
    backgroundColor: color.disabled,
  },
  rowDisabled: {
    opacity: 0.6,
  },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chip: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipSelected: {
    backgroundColor: color.primary,
    borderColor: color.primary,
  },
  chipSelectedPressed: {
    backgroundColor: color.pressed,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: color.text,
  },
  chipTextSelected: {
    color: color.white,
  },
  dangerButton: {
    minHeight: touch,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: color.error,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.medium,
  },
  dangerPressed: {
    backgroundColor: '#FEE2E2',
  },
  dangerButtonText: {
    fontSize: font.body,
    fontWeight: '700',
    color: color.error,
  },
  kvRow: {
    gap: 2,
  },
  kvLabel: {
    fontSize: 13,
    color: color.muted,
    fontWeight: '600',
  },
  kvValue: {
    fontSize: font.body,
    color: color.text,
    fontWeight: '600',
  },
  banner: {
    borderWidth: 1,
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    padding: 12,
  },
  bannerWarning: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1E3A8A',
  },
  bannerWarningText: {
    color: '#92400E',
  },
  stateBox: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.white,
    padding: space.large,
    gap: space.medium,
    alignItems: 'center',
  },
  errorText: {
    fontSize: font.body,
    color: color.error,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
    textAlign: 'center',
  },
});
