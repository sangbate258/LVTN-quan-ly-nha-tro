import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from './auth';
import { emitUnreadCount, listThongBao } from './operations-api';

const liveSyncListeners = new Set<() => void>();

export function emitLiveSync(): void {
  liveSyncListeners.forEach((listener) => listener());
}

export function subscribeLiveSync(listener: () => void): () => void {
  liveSyncListeners.add(listener);
  return () => {
    liveSyncListeners.delete(listener);
  };
}

function isForegroundVisible(): boolean {
  if (Platform.OS === 'web') {
    return typeof document === 'undefined' || document.visibilityState !== 'hidden';
  }
  return AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
}

export function useLiveSyncEngine(options?: {
  intervalMs?: number;
  forceEnableInTest?: boolean;
}): void {
  const { request, session } = useAuth();
  const userId = session?.taiKhoan.maTaiKhoan ?? null;
  const vaiTro = session?.vaiTro ?? null;
  const enabled =
    userId !== null &&
    vaiTro !== null &&
    (process.env.NODE_ENV !== 'test' || Boolean(options?.forceEnableInTest));
  const intervalMs = options?.intervalMs ?? 4000;

  const lastFingerprintRef = useRef('');
  const inFlightRef = useRef(false);
  const lastFocusAtRef = useRef(0);

  useEffect(() => {
    lastFingerprintRef.current = '';
    if (!enabled || userId === null || vaiTro === null) return undefined;

    let active = true;

    async function pollNotifications(forceEmit = false) {
      if (!active || inFlightRef.current || !isForegroundVisible()) return;
      inFlightRef.current = true;
      try {
        const res = await listThongBao(request, { limit: 1 });
        if (!active) return;
        emitUnreadCount(res.soChuaDoc);
        const latestId = res.danhSach[0]?.maThongBao ?? 0;
        const nextFp = `${userId}:${vaiTro}:${latestId}:${res.soChuaDoc}`;
        const prevFp = lastFingerprintRef.current;
        lastFingerprintRef.current = nextFp;
        if (forceEmit || (prevFp !== '' && prevFp !== nextFp)) {
          emitLiveSync();
        }
      } catch {
        // Bỏ qua lỗi mạng thoáng qua khi đồng bộ nền.
      } finally {
        inFlightRef.current = false;
      }
    }

    function onResume() {
      if (!active || !isForegroundVisible()) return;
      const now = Date.now();
      if (now - lastFocusAtRef.current <= 1000) return;
      lastFocusAtRef.current = now;
      void pollNotifications(true);
    }

    void pollNotifications(false);
    const timer = setInterval(() => {
      void pollNotifications(false);
    }, intervalMs);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', onResume);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onResume);
      }
      return () => {
        active = false;
        clearInterval(timer);
        window.removeEventListener('focus', onResume);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onResume);
        }
      };
    }

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onResume();
    });

    return () => {
      active = false;
      clearInterval(timer);
      appSub.remove();
    };
  }, [enabled, intervalMs, request, userId, vaiTro]);
}

export function useLiveRefresh(
  onRefresh: () => void | Promise<void>,
  enabled = true,
  options?: { intervalMs?: number; forceIntervalInTest?: boolean },
): void {
  const callbackRef = useRef(onRefresh);
  const inFlightRef = useRef(false);
  const intervalMs = options?.intervalMs ?? 8000;
  const runInterval =
    process.env.NODE_ENV !== 'test' || Boolean(options?.forceIntervalInTest);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      let focused = true;

      function trigger() {
        if (!focused || inFlightRef.current || !isForegroundVisible()) return;
        inFlightRef.current = true;
        void Promise.resolve(callbackRef.current())
          .catch(() => undefined)
          .finally(() => {
            inFlightRef.current = false;
          });
      }

      const unsubscribe = subscribeLiveSync(trigger);
      const timer = runInterval ? setInterval(trigger, intervalMs) : null;

      return () => {
        focused = false;
        unsubscribe();
        if (timer !== null) clearInterval(timer);
      };
    }, [enabled, intervalMs, runInterval]),
  );
}
