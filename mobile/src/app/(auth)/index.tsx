// SCR-02
import { useRouter } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Screen, theme } from '@/components/auth-ui';
import { Card } from '@/components/property-ui';

const HIGHLIGHTS: {
  key: string;
  ios: SFSymbol;
  android: AndroidSymbol;
  tint: string;
  bg: string;
  text: string;
}[] = [
  {
    key: 'rooms',
    ios: 'building.2',
    android: 'apartment',
    tint: theme.color.primary,
    bg: theme.color.primarySoft,
    text: 'Quản lý phòng, hợp đồng & chốt điện nước minh bạch',
  },
  {
    key: 'vietqr',
    ios: 'qrcode',
    android: 'qr_code_2',
    tint: theme.color.success,
    bg: theme.color.successSoft,
    text: 'Lập phiếu báo phí & thanh toán nhanh qua mã VietQR',
  },
  {
    key: 'reconcile',
    ios: 'checkmark.shield',
    android: 'check_circle',
    tint: theme.color.warning,
    bg: theme.color.warningSoft,
    text: 'Tự động đối soát chuyển khoản & theo dõi công nợ',
  },
];

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <Screen title="Chào mừng" hideTitle centered safeTop>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <SymbolView
            name={{ ios: 'house', android: 'home', web: 'home' }}
            size={28}
            tintColor={theme.color.white}
          />
        </View>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          Quản Lý Nhà Trọ
        </Text>
        <Text style={styles.heroSubtitle}>
          Ứng dụng quản lý phòng trọ dành cho Chủ trọ và Khách thuê
        </Text>
      </View>

      <Card>
        {HIGHLIGHTS.map((item) => (
          <View key={item.key} style={styles.featureRow}>
            <View style={[styles.featureIcon, { backgroundColor: item.bg }]}>
              <SymbolView
                name={{ ios: item.ios, android: item.android, web: item.android }}
                size={19}
                tintColor={item.tint}
              />
            </View>
            <Text style={styles.featureText}>{item.text}</Text>
          </View>
        ))}
      </Card>

      <View style={styles.actions}>
        <Button title="Đăng nhập" onPress={() => router.push('/dang-nhap')} />
        <Button
          title="Đăng ký tài khoản Chủ trọ"
          variant="soft"
          onPress={() => router.push('/dang-ky')}
        />
        <Text style={styles.tenantNote}>
          Khách thuê đăng nhập bằng tài khoản do Chủ trọ cấp khi lập hợp đồng.
        </Text>
      </View>
    </Screen>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: color.primary,
    borderRadius: radius.xl,
    padding: space.large,
    gap: space.small,
  },
  heroBadge: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 33,
    letterSpacing: -0.4,
    color: color.white,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#DBEAFE',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    color: color.secondaryText,
  },
  actions: {
    gap: space.md,
  },
  tenantNote: {
    fontSize: 13,
    lineHeight: 19,
    color: color.subtle,
    textAlign: 'center',
    paddingHorizontal: space.small,
  },
});
