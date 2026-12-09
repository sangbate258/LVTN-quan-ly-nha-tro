// SCR-02
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/auth-ui';

const SPARK_BARS = [42, 58, 82, 48, 70, 94, 60, 100, 54, 78, 46, 68] as const;

const REVENUE_BARS = [
  { label: 'T10', pill: '24,5 tr', height: 64, muted: false },
  { label: 'T11', pill: '26,8 tr', height: 80, muted: false },
  { label: 'T12', pill: '28 tr', height: 70, muted: true },
] as const;

const webNoDefaultOutline: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
    : undefined;

const webFocusRingStyle: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({
      outlineStyle: 'solid',
      outlineWidth: 2,
      outlineColor: theme.color.primary,
      outlineOffset: 3,
    } as unknown as ViewStyle)
    : undefined;

function WelcomeCtaButton({ title, onPress }: { title: string; onPress: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.primaryPill,
        webNoDefaultOutline,
        hovered && !pressed && styles.primaryPillHovered,
        pressed && styles.primaryPillPressed,
        focused && (webFocusRingStyle ?? styles.nativeFocusRing),
      ]}
    >
      <Text style={styles.primaryPillText}>{title}</Text>
    </Pressable>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 640;

  // Một khoảnh khắc chuyển động nhẹ cho cụm thẻ minh họa (mặc định đã hiển thị sẵn, tôn trọng Reduce Motion)
  const [settleAnim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!mounted) return;
        if (reduceMotion) {
          settleAnim.setValue(1);
          return;
        }
        Animated.timing(settleAnim, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      })
      .catch(() => {
        if (mounted) settleAnim.setValue(1);
      });
    return () => {
      mounted = false;
    };
  }, [settleAnim]);

  const leftCardMotion = {
    transform: [
      {
        translateY: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
      {
        rotate: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: ['-3.8deg', '-5.5deg'],
        }),
      },
    ],
  };

  const centerCardMotion = {
    transform: [
      { translateX: -6 },
      {
        translateY: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [6, 0],
        }),
      },
      {
        rotate: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: ['1.2deg', '2.6deg'],
        }),
      },
    ],
  };

  const rightCardMotion = {
    transform: [
      {
        translateY: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
      {
        rotate: settleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: ['-2.6deg', '-4.2deg'],
        }),
      },
    ],
  };

  const content = (
    <View style={[styles.stageInner, isWide ? styles.stageInnerWide : styles.stageInnerMobile]}>
      <View style={styles.upperGroup}>
        {/* Cụm 3 thẻ minh họa nghiêng chồng lớp hòa mờ vào nền trắng */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.heroStage, isWide && styles.heroStageWide]}
        >
          <View style={styles.periodStrip}>
            <Text allowFontScaling={false} style={styles.periodText}>
              T10
            </Text>
            <Text allowFontScaling={false} style={styles.periodText}>
              T11
            </Text>
            <View style={styles.periodPillActive}>
              <Text allowFontScaling={false} style={styles.periodTextActive}>
                T12
              </Text>
            </View>
            <Text allowFontScaling={false} style={styles.periodText}>
              Năm
            </Text>
          </View>

          {/* Thẻ trái: Biểu đồ doanh thu theo tháng */}
          <Animated.View
            style={[styles.sideCard, styles.leftCard, isWide && styles.leftCardWide, leftCardMotion]}
          >
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.sideCardHeader, isWide && styles.sideCardHeaderWide]}
            >
              Doanh thu
            </Text>
            <View style={styles.revenueRow}>
              {REVENUE_BARS.map((bar) => (
                <View
                  key={bar.label}
                  style={[styles.revenueCol, bar.muted && styles.revenueColMuted]}
                >
                  <View style={styles.revenuePill}>
                    <Text allowFontScaling={false} numberOfLines={1} style={styles.revenuePillText}>
                      {bar.pill}
                    </Text>
                  </View>
                  <View style={[styles.revenueBar, { height: bar.height }]} />
                  <Text allowFontScaling={false} style={styles.revenueLabel}>
                    {bar.label}
                  </Text>
                </View>
              ))}
            </View>
          </Animated.View>

          {/* Thẻ giữa (tiền cảnh): Chỉ số điện & trạng thái thu */}
          <View pointerEvents="none" style={styles.centerCardAnchor}>
            <Animated.View
              style={[styles.centerCard, isWide && styles.centerCardWide, centerCardMotion]}
            >
              <View style={styles.centerTopRow}>
                <View>
                  <Text allowFontScaling={false} style={styles.centerMetric}>
                    128
                  </Text>
                  <Text allowFontScaling={false} style={styles.centerUnit}>
                    kWh tháng 12
                  </Text>
                </View>
                <View style={styles.paidBadge}>
                  <Text allowFontScaling={false} style={styles.paidBadgeText}>
                    Đã thu
                  </Text>
                </View>
              </View>

              <View style={styles.sparkRow}>
                {SPARK_BARS.map((pct, index) => (
                  <View key={index} style={[styles.sparkBar, { height: `${pct}%` }]} />
                ))}
              </View>

              <View style={styles.centerFooter}>
                <Text allowFontScaling={false} style={styles.centerRoom}>
                  P204
                </Text>
                <Text allowFontScaling={false} style={styles.centerAmount}>
                  2.850.000 đ
                </Text>
              </View>
            </Animated.View>
          </View>

          {/* Thẻ phải: Phòng & đối soát VietQR */}
          <Animated.View
            style={[
              styles.sideCard,
              styles.rightCard,
              isWide && styles.rightCardWide,
              rightCardMotion,
            ]}
          >
            <Text allowFontScaling={false} numberOfLines={1} style={styles.rightTitle}>
              Phòng A102
            </Text>
            <Text allowFontScaling={false} numberOfLines={1} style={styles.rightSub}>
              Nhà trọ Bình An
            </Text>
            <View style={styles.rightPayBox}>
              <Text allowFontScaling={false} style={styles.rightPayLabel}>
                Thanh toán
              </Text>
              <View style={styles.rightQrRow}>
                <SymbolView
                  name={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }}
                  size={14}
                  tintColor={color.primary}
                />
                <Text allowFontScaling={false} style={styles.rightQrBrand}>
                  VietQR
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* 4 lớp phủ mờ viền để cụm thẻ tan tự nhiên vào nền trắng */}
          <View pointerEvents="none" style={styles.fadeTop} />
          <View pointerEvents="none" style={styles.fadeLeft} />
          <View pointerEvents="none" style={styles.fadeRight} />
          <View pointerEvents="none" style={styles.fadeBottom} />
        </View>

        {/* Khối thương hiệu & tiêu đề căn giữa — gắn nhịp chặt với đáy cụm minh họa */}
        <View style={[styles.editorialZone, isWide && styles.editorialZoneWide]}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <SymbolView
                name={{ ios: 'house', android: 'home', web: 'home' }}
                size={14}
                tintColor={color.white}
              />
            </View>
            <Text style={styles.brandName}>Quản Lý Nhà Trọ</Text>
          </View>

          <Text accessibilityRole="header" style={styles.headline}>
            {'Quản lý nhà trọ\ngọn gàng, minh bạch'}
          </Text>

          <Text style={styles.supportingText}>
            Theo dõi phòng, chốt điện nước, tạo mã VietQR và tự động đối soát chuyển khoản trên một
            ứng dụng duy nhất.
          </Text>
        </View>
      </View>

      {/* Khối nút bắt đầu & chú thích Khách thuê */}
      <View style={[styles.ctaZone, isWide && styles.ctaZoneWide]}>
        <WelcomeCtaButton title="Bắt đầu" onPress={() => router.push('/dang-nhap')} />


      </View>
    </View>
  );

  return (
    <SafeAreaView style={isWide ? styles.safeWide : styles.safeMobile}>
      <ScrollView
        contentContainerStyle={isWide ? styles.scrollWide : styles.scrollMobile}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isWide ? <View style={styles.desktopCard}>{content}</View> : content}
      </ScrollView>
    </SafeAreaView>
  );
}

const { color, gradient, radius, shadow, space } = theme;
const styles = StyleSheet.create({
  safeMobile: {
    flex: 1,
    backgroundColor: color.surface,
  },
  safeWide: {
    flex: 1,
    backgroundColor: color.background,
  },
  scrollMobile: {
    flexGrow: 1,
  },
  scrollWide: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.large,
  },
  desktopCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 30,
    backgroundColor: color.surface,
    overflow: 'hidden',
    ...shadow.welcomeShell,
  },
  stageInner: {
    width: '100%',
    backgroundColor: color.surface,
  },
  stageInnerMobile: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: space.large,
  },
  stageInnerWide: {
    paddingBottom: 32,
  },
  upperGroup: {
    width: '100%',
  },
  heroStage: {
    position: 'relative',
    width: '100%',
    height: 306,
    overflow: 'hidden',
    backgroundColor: color.surface,
  },
  heroStageWide: {
    height: 294,
  },
  periodStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingTop: 18,
    transform: [{ rotate: '2.2deg' }],
    zIndex: 5,
  },
  periodPillActive: {
    backgroundColor: color.surface,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 4,
    ...shadow.heroSideCard,
  },
  periodTextActive: {
    fontSize: 12,
    fontWeight: '700',
    color: color.heroGhostActive,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.heroGhostText,
  },
  sideCard: {
    position: 'absolute',
    backgroundColor: color.surface,
    borderRadius: 18,
    padding: 13,
    zIndex: 10,
    ...shadow.heroSideCard,
  },
  leftCard: {
    left: -30,
    top: 58,
    width: 152,
  },
  leftCardWide: {
    left: -18,
    width: 160,
  },
  sideCardHeader: {
    fontSize: 11,
    fontWeight: '600',
    color: color.subtle,
    marginBottom: 10,
    paddingLeft: 28,
  },
  sideCardHeaderWide: {
    paddingLeft: 18,
  },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    height: 116,
    paddingHorizontal: 2,
  },
  revenueCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  revenueColMuted: {
    width: 24,
    flex: 0,
    opacity: 0.65,
  },
  revenuePill: {
    backgroundColor: color.heroPillBg,
    borderRadius: radius.pill,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  revenuePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: color.heroPillText,
    fontVariant: ['tabular-nums'],
  },
  revenueBar: {
    width: '100%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: color.heroChartIndigo,
    backgroundImage: gradient.heroIndigoBar,
  },
  revenueLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: color.subtle,
  },
  centerCardAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 48,
    alignItems: 'center',
    zIndex: 20,
  },
  centerCard: {
    width: 176,
    backgroundColor: color.surface,
    borderRadius: 20,
    padding: 15,
    ...shadow.heroCenterCard,
  },
  centerCardWide: {
    width: 190,
  },
  centerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  centerMetric: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: color.text,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  centerUnit: {
    fontSize: 11,
    fontWeight: '500',
    color: color.subtle,
    marginTop: 2,
  },
  paidBadge: {
    backgroundColor: color.successSoft,
    borderWidth: 1,
    borderColor: color.successBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  paidBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: color.success,
  },
  sparkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
    height: 70,
    marginTop: 14,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sparkBar: {
    flex: 1,
    borderRadius: radius.pill,
    backgroundColor: color.heroChartCoral,
    backgroundImage: gradient.heroCoralBar,
  },
  centerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  centerRoom: {
    fontSize: 11,
    fontWeight: '600',
    color: color.subtle,
  },
  centerAmount: {
    fontSize: 11,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  rightCard: {
    right: -40,
    top: 72,
    width: 148,
    paddingLeft: 14,
  },
  rightCardWide: {
    right: -34,
    width: 156,
    paddingLeft: 15,
  },
  rightTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: color.text,
  },
  rightSub: {
    fontSize: 10.5,
    color: color.subtle,
    marginTop: 2,
  },
  rightPayBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: color.surfaceMuted,
    gap: 5,
  },
  rightPayLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: color.text,
  },
  rightQrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rightQrBrand: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: color.primary,
  },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 30,
    zIndex: 25,
    backgroundImage: gradient.heroFadeTop,
  },
  fadeLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 32,
    zIndex: 26,
    backgroundImage: gradient.heroFadeLeft,
  },
  fadeRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 28,
    zIndex: 26,
    backgroundImage: gradient.heroFadeRight,
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 86,
    zIndex: 30,
    backgroundImage: gradient.heroFadeBottom,
  },
  editorialZone: {
    alignItems: 'center',
    paddingHorizontal: 28,
    marginTop: 2,
  },
  editorialZoneWide: {
    paddingHorizontal: 36,
    marginTop: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  brandMark: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: color.text,
  },
  headline: {
    fontSize: 30,
    lineHeight: 37,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: color.text,
    textAlign: 'center',
  },
  supportingText: {
    marginTop: 14,
    fontSize: 14.5,
    lineHeight: 22,
    color: color.subtle,
    textAlign: 'center',
    maxWidth: 320,
  },
  ctaZone: {
    paddingHorizontal: 24,
    paddingTop: 32,
    gap: 12,
  },
  ctaZoneWide: {
    paddingHorizontal: 36,
    paddingTop: 28,
  },
  primaryPill: {
    minHeight: 50,
    borderRadius: radius.pill,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    ...shadow.pillPrimary,
  },
  primaryPillHovered: {
    backgroundColor: color.pressed,
  },
  primaryPillPressed: {
    backgroundColor: color.pressed,
    transform: [{ scale: 0.99 }],
  },
  primaryPillText: {
    fontSize: 15,
    fontWeight: '600',
    color: color.white,
    textAlign: 'center',
  },
  nativeFocusRing: {
    borderWidth: 2,
    borderColor: color.primary,
  },
  tenantNote: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 19,
    color: color.subtle,
    textAlign: 'center',
    paddingHorizontal: space.small,
  },
});
