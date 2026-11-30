import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

import type { RequestFn } from '@/lib/property-api';

let handlerConfigured = false;

function ensureNotificationHandler() {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function registerDevicePushToken(request: RequestFn): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  ensureNotificationHandler();

  if (!Device.isDevice) {
    return null;
  }

  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync('default', {
        name: 'Thông báo chung',
        importance: AndroidImportance.DEFAULT,
      });
    }

    const current = await getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== 'granted') {
      const asked = await requestPermissionsAsync();
      finalStatus = asked.status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants.easConfig as { projectId?: string } | null)?.projectId;

    const tokenRes = await getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const token = tokenRes.data?.trim();
    if (!token) {
      return null;
    }

    await request(
      '/api/account/device-token',
      { maThietBiNhanThongBao: token },
      'PATCH',
    ).catch(() => undefined);

    return token;
  } catch {
    return null;
  }
}
