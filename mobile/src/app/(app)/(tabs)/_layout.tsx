import { VaiTro } from '@lvtn/shared';
import { Tabs, useFocusEffect, useRouter } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, type ColorValue } from 'react-native';

import { theme } from '@/components/auth-ui';
import { HouseSwitcherDrawer } from '@/components/house-switcher-drawer';
import { TopbarBellButton } from '@/components/topbar-bell-button';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import { listThongBao, subscribeUnreadCount } from '@/lib/operations-api';

export const unstable_settings = { initialRouteName: 'trang-chu' };

function tabOptions(title: string, ios: SFSymbol, android: AndroidSymbol) {
  return {
    title,
    tabBarIcon: ({ color }: { color: ColorValue | null }) => (
      <SymbolView name={{ ios, android, web: android }} size={22} tintColor={color ?? undefined} />
    ),
  };
}

function LandlordHeaderTitle({ onOpenSwitcher }: { onOpenSwitcher: () => void }) {
  const { houses, selectedHouse } = useNhaTro();

  if (!selectedHouse) {
    return <Text style={styles.plainTitle}>Quản lý nhà trọ</Text>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Chọn nhà trọ đang làm việc"
      onPress={onOpenSwitcher}
      style={({ pressed }) => [styles.houseButton, pressed && styles.housePressed]}
    >
      <Text numberOfLines={1} style={styles.houseName}>
        {selectedHouse.tenNhaTro}
      </Text>
      {houses.length >= 2 ? (
        <SymbolView
          name={{ ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' }}
          size={18}
          tintColor={theme.color.primary}
        />
      ) : null}
    </Pressable>
  );
}

export default function SignedInTabs() {
  const router = useRouter();
  const { request, session } = useAuth();
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    return subscribeUnreadCount(setUnreadCount);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let active = true;
      void listThongBao(request, { limit: 1 })
        .then((res) => {
          if (active) setUnreadCount(res.soChuaDoc);
        })
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, [request, session]),
  );

  if (!session) return null;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;

  return (
    <>
      <Tabs
        screenOptions={{
          headerTitle: isLandlord
            ? () => <LandlordHeaderTitle onOpenSwitcher={() => setSwitcherVisible(true)} />
            : 'Quản lý nhà trọ',
          headerRight: isLandlord
            ? () => (
                <TopbarBellButton
                  unreadCount={unreadCount}
                  onPress={() => router.push('/thong-bao/danh-sach')}
                />
              )
            : undefined,
          headerTintColor: theme.color.text,
          headerStyle: { backgroundColor: theme.color.background },
          tabBarStyle: { backgroundColor: theme.color.white },
          tabBarActiveTintColor: theme.color.primary,
          tabBarInactiveTintColor: theme.color.muted,
          tabBarLabelPosition: 'below-icon',
        }}
      >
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
          <Tabs.Screen
            name="thong-bao"
            options={{
              ...tabOptions('Thông báo', 'bell', 'notifications'),
              tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
            }}
          />
        </Tabs.Protected>
        <Tabs.Screen name="tai-khoan" options={tabOptions('Tôi', 'person.crop.circle', 'account_circle')} />
      </Tabs>
      {isLandlord ? (
        <HouseSwitcherDrawer
          visible={switcherVisible}
          onClose={() => setSwitcherVisible(false)}
          onManageHouses={() => router.push('/nha-tro')}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  plainTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.color.text,
  },
  houseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    maxWidth: 260,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.color.white,
    borderWidth: 1,
    borderColor: theme.color.border,
  },
  housePressed: {
    backgroundColor: theme.color.disabled,
  },
  houseName: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: theme.color.text,
  },
});
