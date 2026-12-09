import { TrangThaiHopDong, VaiTro } from '@lvtn/shared';
import { Tabs, useFocusEffect, useRouter } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '@/components/auth-ui';
import { HouseSwitcherDrawer } from '@/components/house-switcher-drawer';
import { TopbarBellButton } from '@/components/topbar-bell-button';
import { useAuth } from '@/lib/auth';
import {
  getSelectedTenantContract,
  listHopDongKhachThue,
  subscribeSelectedTenantContract,
} from '@/lib/contract-api';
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
      hitSlop={4}
      onPress={onOpenSwitcher}
      style={({ pressed }) => [styles.houseButton, pressed && styles.housePressed]}
    >
      <SymbolView
        name={{ ios: 'building.2', android: 'apartment', web: 'apartment' }}
        size={16}
        tintColor={theme.color.primary}
      />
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

function TenantHeaderTitle({ houseName }: { houseName: string | null }) {
  if (!houseName) {
    return <Text style={styles.plainTitle}>Quản lý nhà trọ</Text>;
  }

  return (
    <View style={styles.tenantHouseBadge}>
      <SymbolView
        name={{ ios: 'building.2', android: 'apartment', web: 'apartment' }}
        size={16}
        tintColor={theme.color.primary}
      />
      <Text numberOfLines={1} style={styles.houseName}>
        {houseName}
      </Text>
    </View>
  );
}

export default function SignedInTabs() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { request, session } = useAuth();
  const { switcherVisible, openSwitcher, closeSwitcher } = useNhaTro();
  const userId = session?.taiKhoan.maTaiKhoan ?? null;
  const activeRole = session?.vaiTro ?? null;
  const scopeKey = `${userId ?? 0}:${activeRole ?? ''}`;

  const [unreadState, setUnreadState] = useState<{ key: string; count: number }>({
    key: scopeKey,
    count: 0,
  });
  const [tenantHouseState, setTenantHouseState] = useState<{ key: string; name: string | null }>({
    key: '',
    name: null,
  });
  const unreadCount = unreadState.key === scopeKey ? unreadState.count : 0;
  const tenantHouseName = tenantHouseState.key === scopeKey ? tenantHouseState.name : null;

  useEffect(() => {
    const unsubUnread = subscribeUnreadCount((count) => setUnreadState({ key: scopeKey, count }));
    const unsubTenantHouse = subscribeSelectedTenantContract((selected) => {
      if (activeRole === VaiTro.KHACH_THUE && selected && selected.userId === userId) {
        setTenantHouseState({ key: scopeKey, name: selected.tenNhaTro });
      }
    });
    return () => {
      unsubUnread();
      unsubTenantHouse();
    };
  }, [activeRole, scopeKey, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!activeRole) return;
      let active = true;
      void listThongBao(request, { limit: 1 })
        .then((res) => {
          if (active) setUnreadState({ key: scopeKey, count: res.soChuaDoc });
        })
        .catch(() => undefined);
      if (activeRole === VaiTro.KHACH_THUE) {
        void listHopDongKhachThue(request)
          .then((res) => {
            if (!active) return;
            const currentChoice = getSelectedTenantContract(userId);
            const matchedSelected = currentChoice
              ? res.danhSach.find((hd) => hd.maHopDong === currentChoice.maHopDong)
              : undefined;
            const preferred =
              matchedSelected ??
              res.danhSach.find((hd) => hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC) ??
              res.danhSach[0];
            setTenantHouseState({ key: scopeKey, name: preferred?.tenNhaTro ?? null });
          })
          .catch(() => undefined);
      }
      return () => {
        active = false;
      };
    }, [activeRole, request, scopeKey, userId]),
  );

  if (!session) return null;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;
  const badgeText = unreadCount > 99 ? '99+' : unreadCount > 0 ? unreadCount : undefined;
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <>
      <Tabs
        screenOptions={{
          headerTitle: isLandlord
            ? () => <LandlordHeaderTitle onOpenSwitcher={openSwitcher} />
            : () => <TenantHeaderTitle houseName={tenantHouseName} />,
          headerRight: isLandlord
            ? () => (
                <TopbarBellButton
                  unreadCount={unreadCount}
                  onPress={() => router.push('/thong-bao/danh-sach')}
                />
              )
            : undefined,
          headerTintColor: theme.color.text,
          headerStyle: { backgroundColor: theme.color.surface },
          headerShadowVisible: false,
          tabBarStyle: {
            backgroundColor: theme.color.surface,
            borderTopWidth: 1,
            borderTopColor: theme.color.border,
            minHeight: 62 + bottomPad,
            paddingTop: 6,
            paddingBottom: bottomPad,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            lineHeight: 15,
            fontWeight: '600',
            marginTop: 2,
          },
          tabBarBadgeStyle: {
            backgroundColor: theme.color.badgeDanger,
            color: theme.color.white,
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarActiveTintColor: theme.color.primary,
          tabBarInactiveTintColor: theme.color.subtle,
          tabBarLabelPosition: 'below-icon',
        }}
      >
        <Tabs.Screen name="trang-chu" options={tabOptions('Trang chủ', 'house', 'home')} />
        <Tabs.Protected guard={isLandlord}>
          <Tabs.Screen name="thong-ke" options={tabOptions('Thống kê', 'chart.bar', 'bar_chart')} />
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
              tabBarBadge: badgeText,
            }}
          />
        </Tabs.Protected>
        <Tabs.Screen name="tai-khoan" options={tabOptions('Tôi', 'person.crop.circle', 'account_circle')} />
      </Tabs>
      {isLandlord ? (
        <HouseSwitcherDrawer
          visible={switcherVisible}
          onClose={closeSwitcher}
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
    minHeight: 44,
    maxWidth: 260,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.primaryBorder,
  },
  tenantHouseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    maxWidth: 260,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.primaryBorder,
  },
  housePressed: {
    backgroundColor: theme.color.primaryBadgePressed,
  },
  houseName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
    color: theme.color.primary,
  },
});
