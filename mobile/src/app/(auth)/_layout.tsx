import { Stack } from 'expo-router/stack';

import { theme } from '@/components/auth-ui';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{
      animation: 'none',
      headerBackTitle: 'Quay lại',
      headerTintColor: theme.color.text,
      headerStyle: { backgroundColor: theme.color.background },
      headerTitle: 'Quản lý nhà trọ',
    }} />
  );
}
