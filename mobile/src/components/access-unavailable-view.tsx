// SCR-64
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, theme } from '@/components/auth-ui';
import { Card } from '@/components/property-ui';
import { isApiError } from '@/lib/api';
import { safeBack } from '@/lib/navigation';

export function isAccessUnavailableError(error: unknown): boolean {
  return isApiError(error) && (error.status === 403 || error.status === 404);
}

export function AccessUnavailableView({
  title = 'Không thể truy cập nội dung',
  message,
}: {
  title?: string;
  message?: string;
}) {
  const router = useRouter();
  const displayMessage =
    message?.trim() ||
    'Nội dung này không tồn tại, đã bị hủy hoặc tài khoản của bạn không còn quyền truy cập.';

  return (
    <Card>
      <View style={styles.wrap}>
        <View style={styles.iconWrap}>
          <SymbolView
            name={{ ios: 'lock.shield', android: 'lock', web: 'lock' }}
            size={28}
            tintColor={color.error}
          />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Body>{displayMessage}</Body>
        <View style={styles.actions}>
          <Button title="Về Trang chủ" onPress={() => router.replace('/trang-chu')} />
          <Button
            title="Quay lại"
            secondary
            onPress={() => safeBack(router, '/trang-chu')}
          />
        </View>
      </View>
    </Card>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: space.medium,
    paddingVertical: space.small,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: color.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: color.text,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: space.small,
    paddingTop: space.small,
  },
});
