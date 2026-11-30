import { createContext, type Dispatch, type PropsWithChildren, type SetStateAction, useCallback, useContext, useEffect, useState } from 'react';

import { ApiError, createSessionClient, errorMessage, type LoginResult, type OtpRequired, type Session } from './api';
import { persistSession, readRefreshToken } from './auth-storage';
import { registerDevicePushToken } from './push-notifications';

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
  signIn: (session: Session) => Promise<void>;
  signOut: () => Promise<void>;
  request: ReturnType<typeof createSessionClient>['request'];
  uploadImage: ReturnType<typeof createSessionClient>['uploadImage'];
  account: Pick<ReturnType<typeof createSessionClient>,
    'getAccount' | 'updateProfile' | 'changePassword' | 'reAuth' | 'switchRole'>;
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
  const [client] = useState(() => createSessionClient(async (next) => {
    await persistSession(next);
    setSession(next);
  }));

  const checkStoredSession = useCallback(async () => {
    try {
      const refreshToken = await readRefreshToken();
      if (refreshToken) await client.refresh(refreshToken);
    } catch (error) {
      if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 403)) {
        return errorMessage(error);
      }
    }
    return '';
  }, [client]);

  useEffect(() => {
    void checkStoredSession().then(setStartupResult);
  }, [checkStoredSession]);

  const signedInUserId = session?.taiKhoan.maTaiKhoan ?? null;
  useEffect(() => {
    if (signedInUserId === null) return;
    void registerDevicePushToken(client.request);
  }, [client, signedInUserId]);

  return (
    <AuthContext.Provider value={{
      session,
      checkingSession: startupResult === undefined,
      startupError: startupResult ?? '',
      restore: async () => {
        setStartupResult(undefined);
        setStartupResult(await checkStoredSession());
      },
      signIn: async (next) => {
        await client.setSession(next);
        setOtp(null);
        setResetToken(null);
      },
      signOut: client.signOut,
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
