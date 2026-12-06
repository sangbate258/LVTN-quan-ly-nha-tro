import { AUTH_LIMITS } from '@lvtn/shared';
import { useEffect, useState } from 'react';

import { Body, Button, FormError, FormStatus, TextField } from '@/components/auth-ui';
import { InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, authRequest, isOtpSessionError, resendOtp, type OtpResult } from '@/lib/api';
import { createOtpChallenge, type OtpChallenge } from '@/lib/auth';

export function OtpForm({ challenge, onChallengeChange, onVerified, onChangePhone, submitTitle }: {
  challenge: OtpChallenge;
  onChallengeChange: (challenge: OtpChallenge) => void;
  onVerified: (result: OtpResult) => Promise<void>;
  onChangePhone?: () => void;
  submitTitle: string;
}) {
  const { busy, error, run, setError } = useAuthAction();
  const [maOtp, setCode] = useState('');
  const [now, setNow] = useState(Date.now);
  const [notice, setNotice] = useState('');
  const [needsNewCode, setNeedsNewCode] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const wait = Math.max(0, Math.ceil((challenge.resendAt - now) / 1000));
  const expired = needsNewCode || now >= challenge.expiresAt;
  const canVerify = !busy && !expired && maOtp.length === AUTH_LIMITS.OTP_LENGTH;

  function submit() {
    if (!canVerify) return;
    void run(async () => {
      const result = await authRequest<OtpResult>('/otp/verify', { otpToken: challenge.otpToken, maOtp })
        .catch((error: unknown) => {
          if (!isOtpSessionError(error) && !(error instanceof ApiError && error.code === 'OTP_HET_HAN')) throw error;
          setNotice('');
          setNeedsNewCode(true);
          return null;
        });
      if (result) await onVerified(result);
    });
  }

  function resend() {
    void run(async () => {
      setNotice('');
      try {
        const result = await resendOtp(challenge.otpToken, () => {
          setNeedsNewCode(true);
          return challenge.requestNewOtp();
        });
        if (!result.canXacMinhOtp) {
          await onVerified(result);
          return;
        }
        setNow(Date.now());
        onChallengeChange(createOtpChallenge(result, challenge.soDienThoai, challenge.requestNewOtp));
        setNeedsNewCode(false);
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
        }} editable={!busy} onSubmitEditing={submit} />
      {expired ? (
        <InfoBanner
          tone="warning"
          message="Mã OTP đã hết hạn, bấm Gửi lại mã để nhận mã mới."
        />
      ) : (
        <FormStatus message={notice} />
      )}
      <FormError message={error} />
      <Button title={busy ? 'Đang xử lý…' : submitTitle} onPress={submit} disabled={!canVerify} />
      <Button title={wait ? `Gửi lại mã (${wait} giây)` : 'Gửi lại mã'}
        secondary disabled={busy || wait > 0} onPress={resend} />
      {onChangePhone && (
        <Button title="Đổi số điện thoại" secondary disabled={busy} onPress={onChangePhone} />
      )}
    </>
  );
}
