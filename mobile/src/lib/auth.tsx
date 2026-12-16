import { createContext, type Dispatch, type PropsWithChildren, type SetStateAction, useCallback, useContext, useEffect, useState } from 'react';

import { createSessionClient, errorMessage, isApiError, type LoginResult, type OtpRequired, type Session } from './api';
import { persistSession, readRefreshToken } from './auth-storage';
import { installNativeImageUploader } from './native-upload';
import { clearLastRegisteredPushToken, getLastRegisteredPushToken, registerDevicePushToken } from './push-notifications';

installNativeImageUploader();

export type OtpChallenge = OtpRequired & {
  soDienThoai: string;
  requestNewOtp: () => Promise<LoginResult>;
  resendAt: number;
  expiresAt: number;
};

export function createOtpChallenge(
  result: OtpRequired, soDienThoai: string, requestNewOtp: OtpChallenge['requestNewOtp'],
): OtpChallenge {
  const now = Date.now();
  return {
    ...result,
    soDienThoai,
    requestNewOtp,
    resendAt: now + result.guiLaiSauGiay * 1000,
    expiresAt: now + result.hetHanSauGiay * 1000,
  };
}

interface AuthContextValue {
  session: Session | null;
  checkingSession: boolean;
  startupError: string;
  restore: () => Promise<void>;
  signIn: (session: Session, options?: { firstHouseOnboarding?: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  pendingFirstHouseOnboarding: boolean;
  clearFirstHouseOnboarding: () => void;
  request: ReturnType<typeof createSessionClient>['request'];
  uploadImage: ReturnType<typeof createSessionClient>['uploadImage'];
  account: Pick<ReturnType<typeof createSessionClient>,
    'refreshMe' | 'updateProfile' | 'changePassword' | 'reAuth' | 'switchRole' | 'getDeleteAccountPreview' | 'deleteLandlordAccount'>;
  otp: OtpChallenge | null;
  setOtp: Dispatch<SetStateAction<OtpChallenge | null>>;
  startOtp: (result: OtpRequired, soDienThoai: string, requestNewOtp: OtpChallenge['requestNewOtp']) => void;
  resetToken: string | null;
  setResetToken: (token: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [startupResult, setStartupResult] = useState<string>();
  const [otp, setOtp] = useState<OtpChallenge | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [pendingFirstHouseOnboarding, setPendingFirstHouseOnboarding] = useState(false);
  const [client] = useState(() => createSessionClient(async (next) => {
    await persistSession(next);
    setSession(next);
  }));

  const checkStoredSession = useCallback(async () => {
    const tryRefresh = async () => {
      const refreshToken = await readRefreshToken();
      if (refreshToken) await client.refresh(refreshToken);
    };

    try {
      await tryRefresh();
      return '';
    } catch (firstError) {
      const isTransient =
        !isApiError(firstError) || firstError.status === 0 || firstError.status >= 500;
      if (!isTransient) {
        return firstError.status === 401 || firstError.status === 403 ? '' : errorMessage(firstError);
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
      try {
        await tryRefresh();
        return '';
      } catch (retryError) {
        if (isApiError(retryError) && (retryError.status === 401 || retryError.status === 403)) {
          return '';
        }
        return errorMessage(retryError);
      }
    }
  }, [client]);

  useEffect(() => {
    void checkStoredSession().then(setStartupResult);
  }, [checkStoredSession]);

  const signedInUserId = session?.taiKhoan.maTaiKhoan ?? null;
  useEffect(() => {
    if (signedInUserId === null) return;
    void registerDevicePushToken(client.request);
  }, [client, signedInUserId]);

  const clearFirstHouseOnboarding = useCallback(() => {
    setPendingFirstHouseOnboarding(false);
  }, []);

  return (
    <AuthContext.Provider value={{
      session,
      checkingSession: startupResult === undefined,
      startupError: startupResult ?? '',
      restore: async () => {
        setStartupResult(undefined);
        setStartupResult(await checkStoredSession());
      },
      signIn: async (next, options) => {
        await client.setSession(next);
        setPendingFirstHouseOnboarding(Boolean(options?.firstHouseOnboarding));
        setOtp(null);
        setResetToken(null);
      },
      signOut: async () => {
        setPendingFirstHouseOnboarding(false);
        const deviceToken = getLastRegisteredPushToken();
        clearLastRegisteredPushToken();
        await client.signOut(deviceToken);
      },
      pendingFirstHouseOnboarding,
      clearFirstHouseOnboarding,
      request: client.request,
      uploadImage: client.uploadImage,
      account: client,
      otp,
      setOtp,
      startOtp: (result, soDienThoai, requestNewOtp) => {
        setOtp(createOtpChallenge(result, soDienThoai, requestNewOtp));
      },
      resetToken,
      setResetToken,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth cần AuthProvider.');
  return auth;
}
