import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  AndroidImportance,
  addNotificationResponseReceivedListener,
  getExpoPushTokenAsync,
  getLastNotificationResponseAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';

import type { RequestFn } from '@/lib/property-api';

let handlerConfigured = false;
let lastRegisteredPushToken: string | null = null;
const handledNotificationIds = new Set<string>();

export function getLastRegisteredPushToken(): string | null {
  return lastRegisteredPushToken;
}

export function clearLastRegisteredPushToken(): void {
  lastRegisteredPushToken = null;
}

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

    const ok = await request(
      '/api/account/device-token',
      { maThietBiNhanThongBao: token },
      'PATCH',
    )
      .then(() => true)
      .catch(() => false);
    if (ok) {
      lastRegisteredPushToken = token;
    }

    return ok ? token : null;
  } catch {
    return null;
  }
}

export function subscribeNotificationResponses(
  onResponse: (data: unknown, identifier: string) => void,
): () => void {
  if (Platform.OS === 'web') {
    return () => undefined;
  }

  ensureNotificationHandler();
  let active = true;

  function dispatch(response: NotificationResponse | null) {
    if (!active || !response) return;
    const id = response.notification.request.identifier;
    if (!id || handledNotificationIds.has(id)) return;
    if (handledNotificationIds.size >= 200) {
      handledNotificationIds.clear();
    }
    handledNotificationIds.add(id);
    onResponse(response.notification.request.content.data, id);
  }

  void getLastNotificationResponseAsync()
    .then(dispatch)
    .catch(() => undefined);

  const sub = addNotificationResponseReceivedListener(dispatch);
  return () => {
    active = false;
    sub.remove();
  };
}
