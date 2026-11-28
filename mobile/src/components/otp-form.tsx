import { AUTH_LIMITS } from '@lvtn/shared';
import { useEffect, useState } from 'react';

import { Body, Button, FormError, FormStatus, TextField } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, authRequest, type OtpResult, type OtpTiming } from '@/lib/api';
import type { OtpChallenge } from '@/lib/auth';

export function OtpForm({ challenge, onChallengeChange, onVerified, onRestart, restartTitle, submitTitle }: {
  challenge: OtpChallenge;
  onChallengeChange: (challenge: OtpChallenge) => void;
  onVerified: (result: OtpResult) => Promise<void>;
  onRestart: () => void;
  restartTitle?: string;
  submitTitle: string;
}) {
  const { busy, error, run, setError } = useAuthAction();
  const [maOtp, setCode] = useState('');
  const [now, setNow] = useState(Date.now);
  const [invalidChallenge, setInvalidChallenge] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const wait = Math.max(0, Math.ceil((challenge.resendAt - now) / 1000));
  const expired = now >= challenge.expiresAt;
  const canVerify = !busy && !expired && !invalidChallenge && maOtp.length === AUTH_LIMITS.OTP_LENGTH;

  function submit() {
    if (!canVerify) return;
    void run(async () => {
      const result = await send<OtpResult>('/otp/verify', { otpToken: challenge.otpToken, maOtp });
      await onVerified(result);
    });
  }

  async function send<T>(path: string, body: object) {
    try {
      return await authRequest<T>(path, body);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setInvalidChallenge(true);
      throw error;
    }
  }

  function resend() {
    void run(async () => {
      setNotice('');
      try {
        const timing = await send<OtpTiming>('/otp/resend', { otpToken: challenge.otpToken });
        const sentAt = Date.now();
        setNow(sentAt);
        onChallengeChange({
          ...challenge,
          resendAt: sentAt + timing.guiLaiSauGiay * 1000,
          expiresAt: sentAt + timing.hetHanSauGiay * 1000,
        });
        setCode('');
        setNotice('Đã gửi mã OTP mới.');
      } catch (error) {
        if (error instanceof ApiError && error.code === 'GUI_OTP_QUA_NHANH') {
          const details = error.details;
          if (details && typeof details === 'object' && 'guiLaiSauGiay' in details &&
              typeof details.guiLaiSauGiay === 'number') {
            const receivedAt = Date.now();
            setNow(receivedAt);
            onChallengeChange({ ...challenge, resendAt: receivedAt + details.guiLaiSauGiay * 1000 });
          }
        }
        throw error;
      }
    });
  }

  return (
    <>
      <Body>Nhập mã OTP gồm {AUTH_LIMITS.OTP_LENGTH} chữ số gửi đến {challenge.soDienThoai}.</Body>
      <TextField label="Mã OTP" keyboardType="number-pad" autoComplete="one-time-code"
        maxLength={AUTH_LIMITS.OTP_LENGTH} value={maOtp} onChangeText={(value) => {
          setCode(value.replace(/\D/g, ''));
          setError('');
        }} editable={!busy && !invalidChallenge} onSubmitEditing={submit} />
      <FormStatus message={notice} />
      {expired && !invalidChallenge && <Body>Mã OTP đã hết hạn. Hãy yêu cầu mã mới.</Body>}
      <FormError message={error} />
      <Button title={busy ? 'Đang xử lý…' : submitTitle} onPress={submit} disabled={!canVerify} />
      {!invalidChallenge && (
        <Button title={wait ? `Gửi lại sau ${wait} giây` : 'Gửi lại mã OTP'}
          secondary disabled={busy || wait > 0} onPress={resend} />
      )}
      {(invalidChallenge || restartTitle) && (
        <Button title={restartTitle ?? 'Quay lại để bắt đầu lại'} secondary disabled={busy} onPress={onRestart} />
      )}
    </>
  );
}
