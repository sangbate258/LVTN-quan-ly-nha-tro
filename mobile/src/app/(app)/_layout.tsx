import { Stack } from 'expo-router/stack';

import { theme } from '@/components/auth-ui';

export default function SignedInLayout() {
  return <Stack screenOptions={{
    animation: 'none',
    headerTitle: 'Quản lý nhà trọ',
    headerTintColor: theme.color.text,
    headerStyle: { backgroundColor: theme.color.background },
  }} />;
}
