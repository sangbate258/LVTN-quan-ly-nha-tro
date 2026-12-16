import { Platform } from 'react-native';

export const theme = {
  color: {
    background: '#F3F6FA',
    surface: '#FFFFFF',
    surfaceMuted: '#F8FAFC',
    surfaceTint: '#F8FAFF',
    text: '#0F172A',
    secondaryText: '#334155',
    muted: '#475569',
    subtle: '#52627A',
    primary: '#1746A2',
    pressed: '#123578',
    primarySoft: '#E8F0FE',
    primarySoftPressed: '#D2E3FC',
    primaryBadgePressed: '#DBEAFE',
    primaryBorder: '#C6DAFC',
    border: '#E6EBF2',
    cardBorder: 'rgba(15, 23, 42, 0.08)',
    inputBorder: '#CBD5E1',
    slateBorder: '#CBD5E1',
    divider: '#F1F5F9',
    segmentBg: '#EEF2F6',
    white: '#FFFFFF',
    error: '#B91C1C',
    errorSoft: '#FEF2F2',
    errorSoftPressed: '#FEE2E2',
    errorBorder: '#FECACA',
    badgeDanger: '#DC2626',
    success: '#047857',
    successStrong: '#065F46',
    successSoft: '#ECFDF5',
    successBorder: '#A7F3D0',
    warning: '#B45309',
    warningStrong: '#92400E',
    warningSoft: '#FFFBEB',
    warningBorder: '#FDE68A',
    infoStrong: '#1E3A8A',
    infoText: '#1E40AF',
    infoTint: '#EEF4FF',
    infoBg: '#EFF6FF',
    infoBorder: '#BFDBFE',
    disabled: '#E2E8F0',
    heroPillBg: '#EEF2FF',
    heroPillText: '#4F46E5',
    heroGhostText: 'rgba(100, 116, 139, 0.65)',
    heroGhostActive: 'rgba(71, 85, 105, 0.9)',
    heroChartIndigo: '#5B6EF5',
    heroChartCoral: '#EA580C',
    chartWater: '#0284C7',
  },
  gradient: {
    heroIndigoBar: 'linear-gradient(180deg, #7C8CF8 0%, #5B6EF5 55%, #99A6FB 100%)',
    heroCoralBar: 'linear-gradient(180deg, #EA580C 0%, #F97316 100%)',
    heroFadeTop: 'linear-gradient(180deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0) 100%)',
    heroFadeBottom:
      'linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.62) 55%, rgba(255, 255, 255, 0.96) 86%, #FFFFFF 100%)',
    heroFadeLeft:
      'linear-gradient(90deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.56) 48%, rgba(255, 255, 255, 0) 100%)',
    heroFadeRight:
      'linear-gradient(270deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.56) 48%, rgba(255, 255, 255, 0) 100%)',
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
    softCard: Platform.select({
      web: { boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)' },
      default: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.08,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 5,
      },
    }),
    welcomeShell: Platform.select({
      web: {
        boxShadow: '0 26px 64px -18px rgba(15, 23, 42, 0.14), 0 6px 20px -6px rgba(15, 23, 42, 0.05)',
      },
      default: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 8,
      },
    }),
    heroCenterCard: Platform.select({
      web: {
        boxShadow: '0 22px 44px -10px rgba(15, 23, 42, 0.16), 0 6px 16px -4px rgba(15, 23, 42, 0.06)',
      },
      default: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.14,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
        elevation: 7,
      },
    }),
    heroSideCard: Platform.select({
      web: {
        boxShadow: '0 16px 34px -10px rgba(15, 23, 42, 0.12), 0 4px 12px -2px rgba(15, 23, 42, 0.05)',
      },
      default: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.1,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
      },
    }),
    pillPrimary: Platform.select({
      web: { boxShadow: '0 10px 22px -6px rgba(23, 70, 162, 0.36)' },
      default: {
        shadowColor: '#1746A2',
        shadowOpacity: 0.28,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
      },
    }),
  },
};

export const STATUS_TONES = {
  success: {
    bg: theme.color.successSoft,
    border: theme.color.successBorder,
    text: theme.color.success,
  },
  warning: {
    bg: theme.color.warningSoft,
    border: theme.color.warningBorder,
    text: theme.color.warning,
  },
  error: {
    bg: theme.color.errorSoft,
    border: theme.color.errorBorder,
    text: theme.color.error,
  },
  info: {
    bg: theme.color.infoTint,
    border: theme.color.infoBorder,
    text: theme.color.primary,
  },
  neutral: {
    bg: theme.color.divider,
    border: theme.color.slateBorder,
    text: theme.color.secondaryText,
  },
} as const;
