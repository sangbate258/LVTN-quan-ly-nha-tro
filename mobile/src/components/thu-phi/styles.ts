import { StyleSheet } from 'react-native';

import { theme } from '@/components/auth-ui';

const { color, space } = theme;

export const thuPhiViewStyles = StyleSheet.create({
  filterScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  compactEmptyStrip: {
    borderWidth: 1,
    borderColor: color.cardBorder,
    borderRadius: theme.radius.md,
    backgroundColor: color.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  compactEmptyText: {
    fontSize: 14,
    color: color.subtle,
  },
  sectionStack: { gap: space.small },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  flexOne: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: color.text },
  cardSub: { fontSize: 14, color: color.subtle },
  meterLine: {
    fontSize: 14,
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  lockHint: { fontSize: 13, color: color.subtle, fontStyle: 'italic' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  amountStrong: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  dueText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.warning,
    fontVariant: ['tabular-nums'],
  },
  overdueText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.error,
    fontVariant: ['tabular-nums'],
  },
  overpayText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  warningHint: { fontSize: 13, fontWeight: '600', color: color.warning },
  infoHint: { fontSize: 13, fontWeight: '600', color: color.primary },
  debtStatsRow: { flexDirection: 'row', gap: 12 },
  debtStat: { flex: 1, gap: 4 },
  debtStatLabel: { fontSize: 13, color: color.subtle },
  debtStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  debtOverdueValue: {
    fontSize: 18,
    fontWeight: '700',
    color: color.error,
    fontVariant: ['tabular-nums'],
  },
  debtBodyPress: { gap: space.md, borderRadius: theme.radius.sm },
  debtBodyPressed: { opacity: 0.72 },
  debtLine: { fontSize: 14, color: color.text, fontVariant: ['tabular-nums'] },
  debtActionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  debtActionWrap: { flex: 1 },
  txMemo: { fontSize: 14, color: color.text },
  primaryAction: { fontSize: 14, fontWeight: '700', color: color.primary, marginTop: 2 },
  missedBanner: {
    backgroundColor: color.warningSoft,
    borderWidth: 1,
    borderColor: color.warningBorder,
    borderRadius: theme.radius.md,
    padding: 12,
    gap: 8,
  },
  missedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: color.warningStrong,
  },
  missedSub: {
    fontSize: 13,
    color: color.warningStrong,
  },
  missedChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  missedChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.warningBorder,
    justifyContent: 'center',
  },
  missedChipPressed: {
    backgroundColor: color.warningBorder,
  },
  missedChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: color.warningStrong,
    fontVariant: ['tabular-nums'],
  },
});
