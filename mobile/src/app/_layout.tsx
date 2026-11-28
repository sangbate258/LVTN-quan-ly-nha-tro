// SCR-01
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Body, Button, FormError, theme } from '@/components/auth-ui';
import { AuthProvider, useAuth } from '@/lib/auth';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { checkingSession, startupError, restore, session } = useAuth();

  useEffect(() => {
    if (!checkingSession && Platform.OS !== 'web') SplashScreen.hide();
  }, [checkingSession]);

  if (checkingSession || startupError) {
    return (
      <View style={styles.splash}>
        {checkingSession ? (
          <>
            <ActivityIndicator color={theme.color.primary} size="large" />
            <Body>Đang kiểm tra phiên đăng nhập…</Body>
          </>
        ) : (
          <>
            <FormError message={startupError} />
            <Button title="Thử lại" onPress={() => void restore()} />
          </>
        )}
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1, justifyContent: 'center', alignItems: 'center', gap: theme.space.medium,
    backgroundColor: theme.color.background, padding: theme.space.large,
  },
});
