import { VaiTro } from '@lvtn/shared';
import { Tabs } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { theme } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';

export const unstable_settings = { initialRouteName: 'trang-chu' };

function tabOptions(title: string, ios: SFSymbol, android: AndroidSymbol) {
  return {
    title,
    tabBarIcon: ({ color }: { color: ColorValue | null }) => (
      <SymbolView name={{ ios, android, web: android }} size={22} tintColor={color ?? undefined} />
    ),
  };
}

export default function SignedInTabs() {
  const { session } = useAuth();
  if (!session) return null;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;

  return (
    <Tabs screenOptions={{
      headerTitle: 'Quản lý nhà trọ',
      headerTintColor: theme.color.text,
      headerStyle: { backgroundColor: theme.color.background },
      tabBarStyle: { backgroundColor: theme.color.white },
      tabBarActiveTintColor: theme.color.primary,
      tabBarInactiveTintColor: theme.color.muted,
      tabBarLabelPosition: 'below-icon',
    }}>
      <Tabs.Screen name="trang-chu" options={tabOptions('Trang chủ', 'house', 'home')} />
      <Tabs.Protected guard={isLandlord}>
        <Tabs.Screen name="phong" options={tabOptions('Phòng', 'building', 'meeting_room')} />
        <Tabs.Screen name="thu-phi" options={tabOptions('Thu phí', 'creditcard', 'payments')} />
      </Tabs.Protected>
      <Tabs.Protected guard={!isLandlord}>
        <Tabs.Screen name="phieu-phi" options={tabOptions('Phiếu phí', 'doc.text', 'receipt_long')} />
      </Tabs.Protected>
      <Tabs.Screen name="su-co" options={tabOptions('Sự cố', 'exclamationmark.circle', 'report_problem')} />
      <Tabs.Protected guard={!isLandlord}>
        <Tabs.Screen name="thong-bao" options={tabOptions('Thông báo', 'bell', 'notifications')} />
      </Tabs.Protected>
      <Tabs.Screen name="tai-khoan" options={tabOptions('Tôi', 'person.crop.circle', 'account_circle')} />
    </Tabs>
  );
}
