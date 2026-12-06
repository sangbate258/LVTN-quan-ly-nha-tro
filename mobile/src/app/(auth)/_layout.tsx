import { Stack } from 'expo-router/stack';

import { theme } from '@/components/auth-ui';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        animation: 'none',
        headerBackTitle: 'Quay lại',
        headerTintColor: theme.color.text,
        headerStyle: { backgroundColor: theme.color.surface },
        headerShadowVisible: false,
        headerTitle: 'Quản lý nhà trọ',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="dang-nhap" options={{ title: 'Đăng nhập' }} />
      <Stack.Screen name="dang-ky" options={{ title: 'Đăng ký Chủ trọ' }} />
      <Stack.Screen name="quen-mat-khau" options={{ title: 'Quên mật khẩu' }} />
      <Stack.Screen name="xac-minh-otp" options={{ title: 'Xác minh OTP' }} />
    </Stack>
  );
}
