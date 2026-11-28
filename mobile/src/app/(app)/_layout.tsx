import { Stack } from 'expo-router/stack';

import { theme } from '@/components/auth-ui';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function SignedInLayout() {
  return (
    <Stack screenOptions={{
      animation: 'none',
      headerBackTitle: 'Quay lại',
      headerTitle: 'Quản lý nhà trọ',
      headerTintColor: theme.color.text,
      headerStyle: { backgroundColor: theme.color.background },
    }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
