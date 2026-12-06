import * as Clipboard from 'expo-clipboard';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Body, Button, theme } from '@/components/auth-ui';
import type { StatusMeta } from '@/lib/property-api';

export interface IconPair {
  ios: SFSymbol;
  android: AndroidSymbol;
}

export async function copyText(text: string): Promise<'copied' | 'shared' | 'manual'> {
  try {
    await Clipboard.setStringAsync(text);
    return 'copied';
  } catch {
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
}

export function Card({
  children,
  onPress,
  style,
  tone = 'default',
}: PropsWithChildren<{
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'accent' | 'muted';
}>) {
  const toneStyle =
    tone === 'accent'
      ? styles.cardAccent
      : tone === 'muted'
        ? styles.cardMuted
        : undefined;

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          toneStyle,
          pressed && (tone === 'accent' ? styles.cardAccentPressed : styles.cardPressed),
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, toneStyle, style]}>{children}</View>;
}

export function SectionHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {right ? <View style={styles.sectionRight}>{right}</View> : null}
      </View>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function SettingGroup({ children }: PropsWithChildren) {
  return <View style={styles.settingGroup}>{children}</View>;
}

export function SettingRow({
  label,
  hint,
  onPress,
  disabled = false,
  destructive = false,
  icon,
  iconTint = destructive ? color.error : color.primary,
  iconBg = destructive ? color.errorSoft : color.primarySoft,
  grouped = false,
  isLast = false,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
  icon?: IconPair;
  iconTint?: string;
  iconBg?: string;
  grouped?: boolean;
  isLast?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        grouped ? styles.settingRowGrouped : styles.settingRow,
        grouped && isLast && styles.settingRowGroupedLast,
        pressed && styles.pressed,
        disabled && styles.rowDisabled,
      ]}
    >
      {icon ? (
        <View style={[styles.settingIconBox, { backgroundColor: iconBg }]}>
          <SymbolView
            name={{ ios: icon.ios, android: icon.android, web: icon.android }}
            size={18}
            tintColor={iconTint}
          />
        </View>
      ) : null}
      <View style={styles.settingTextWrap}>
        <Text style={[styles.settingLabel, destructive && styles.settingLabelDestructive]}>
          {label}
        </Text>
        {hint ? <Text style={styles.settingHint}>{hint}</Text> : null}
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={18}
        tintColor={color.subtle}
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
      <View style={[styles.badgeDot, { backgroundColor: meta.text }]} />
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
      hitSlop={4}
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
  stacked = false,
  highlight = false,
}: {
  label: string;
  value: string;
  selectable?: boolean;
  stacked?: boolean;
  highlight?: boolean;
}) {
  if (selectable || stacked) {
    return (
      <View style={styles.kvRowStacked}>
        <Text style={styles.kvLabel}>{label}</Text>
        <Text
          selectable={selectable}
          style={[styles.kvValue, styles.kvValueStacked, highlight && styles.kvHighlight]}
        >
          {value}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.kvRow}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, highlight && styles.kvHighlight]}>{value}</Text>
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
  const isWarning = tone === 'warning';
  return (
    <View style={[styles.banner, isWarning && styles.bannerWarning]}>
      <SymbolView
        name={
          isWarning
            ? {
                ios: 'exclamationmark.triangle',
                android: 'warning',
                web: 'warning',
              }
            : { ios: 'info.circle', android: 'info', web: 'info' }
        }
        size={18}
        tintColor={isWarning ? color.warning : color.primary}
      />
      <Text style={[styles.bannerText, isWarning && styles.bannerWarningText]}>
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
      <View style={[styles.stateIconCircle, { backgroundColor: color.errorSoft }]}>
        <SymbolView
          name={{
            ios: 'exclamationmark.circle',
            android: 'error_outline',
            web: 'error_outline',
          }}
          size={26}
          tintColor={color.error}
        />
      </View>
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
  icon = { ios: 'tray', android: 'inbox' },
  actionTitle,
  onAction,
}: {
  title: string;
  description?: string;
  icon?: IconPair;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.stateBox}>
      <View style={[styles.stateIconCircle, { backgroundColor: color.primarySoft }]}>
        <SymbolView
          name={{ ios: icon.ios, android: icon.android, web: icon.android }}
          size={26}
          tintColor={color.primary}
        />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyDesc}>{description}</Text> : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} onPress={onAction} />
      ) : null}
    </View>
  );
}

const { color, font, space, radius, touch } = theme;
const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: color.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    padding: space.medium,
    gap: space.md,
  },
  cardMuted: {
    backgroundColor: color.surfaceMuted,
  },
  cardAccent: {
    backgroundColor: color.primary,
    borderColor: color.primary,
  },
  cardPressed: {
    backgroundColor: color.surfaceMuted,
  },
  cardAccentPressed: {
    backgroundColor: color.pressed,
  },
  sectionHeader: {
    gap: 2,
    marginTop: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  sectionTitle: {
    fontSize: font.section,
    fontWeight: '700',
    color: color.text,
  },
  sectionRight: {
    flexShrink: 0,
  },
  sectionSubtitle: {
    fontSize: font.label,
    color: color.subtle,
  },
  settingGroup: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.cardBorder,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  settingRow: {
    minHeight: touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.medium,
    paddingVertical: 12,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 14,
  },
  settingRowGrouped: {
    minHeight: touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.medium,
    paddingVertical: 13,
    backgroundColor: color.surface,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  settingRowGroupedLast: {
    borderBottomWidth: 0,
  },
  settingIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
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
  settingLabelDestructive: {
    color: color.error,
  },
  settingHint: {
    fontSize: font.label,
    lineHeight: 18,
    color: color.subtle,
  },
  pressed: {
    backgroundColor: color.surfaceMuted,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: color.segmentBg,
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
    color: color.secondaryText,
  },
  chipTextSelected: {
    color: color.white,
  },
  dangerButton: {
    minHeight: touch,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.errorBorder,
    backgroundColor: color.errorSoft,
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.md,
  },
  kvRowStacked: {
    gap: 3,
  },
  kvLabel: {
    fontSize: 14,
    color: color.subtle,
    fontWeight: '500',
    flexShrink: 1,
  },
  kvValue: {
    fontSize: font.body,
    color: color.text,
    fontWeight: '600',
    textAlign: 'right',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  kvValueStacked: {
    textAlign: 'left',
  },
  kvHighlight: {
    color: color.primary,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: color.primaryBorder,
    backgroundColor: color.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  bannerWarning: {
    borderColor: color.warningBorder,
    backgroundColor: color.warningSoft,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: '#1E3A8A',
  },
  bannerWarningText: {
    color: '#92400E',
  },
  stateBox: {
    borderWidth: 1,
    borderColor: color.cardBorder,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    padding: 28,
    gap: space.md,
    alignItems: 'center',
  },
  stateIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: font.body,
    color: color.error,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: color.text,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: color.subtle,
    textAlign: 'center',
  },
});
