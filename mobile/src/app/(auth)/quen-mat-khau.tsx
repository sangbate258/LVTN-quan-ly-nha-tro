// SCR-06
import { AUTH_LIMITS } from '@lvtn/shared';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { Card } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { authRequest, type OtpRequired } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetToken, setResetToken, startOtp, setOtp } = useAuth();
  const { busy, error, run, setError } = useAuthAction();
  const [soDienThoai, setPhone] = useState('');
  const [matKhauMoi, setPassword] = useState('');
  const [xacNhanMatKhauMoi, setConfirmation] = useState('');

  useEffect(() => {
    return () => setResetToken(null);
  }, [setResetToken]);

  function submit() {
    void run(async () => {
      if (resetToken) {
        await authRequest('/forgot-password/reset', { resetToken, matKhauMoi, xacNhanMatKhauMoi });
        setResetToken(null);
        setOtp(null);
        router.dismissTo({ pathname: '/dang-nhap', params: { datLai: '1' } });
      } else {
        const requestNewOtp = () => authRequest<OtpRequired>('/forgot-password/request-otp', { soDienThoai });
        const result = await requestNewOtp();
        startOtp(result, soDienThoai, requestNewOtp);
        router.push('/xac-minh-otp');
      }
    });
  }

  const screenTitle = resetToken ? 'Đặt lại mật khẩu' : 'Quên mật khẩu';
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <Card>
        {resetToken ? (
          <>
            <TextField
              label="Mật khẩu mới"
              placeholder="Nhập mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              helper={`Mật khẩu mới từ ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`}
              value={matKhauMoi}
              onChangeText={setPassword}
              editable={!busy}
            />
            <TextField
              label="Nhập lại mật khẩu mới"
              placeholder="Nhập lại mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              value={xacNhanMatKhauMoi}
              onChangeText={setConfirmation}
              editable={!busy}
              onSubmitEditing={submit}
            />
          </>
        ) : (
          <TextField
            label="Số điện thoại đã đăng ký"
            placeholder="Nhập số điện thoại"
            helper="Hệ thống sẽ gửi mã OTP qua SMS để xác minh và đặt lại mật khẩu mới."
            autoComplete="tel"
            keyboardType="phone-pad"
            value={soDienThoai}
            onChangeText={setPhone}
            editable={!busy}
            onSubmitEditing={submit}
          />
        )}
        <FormError message={error} />
        <Button
          title={busy ? 'Đang xử lý…' : resetToken ? 'Đặt lại mật khẩu' : 'Gửi mã OTP'}
          disabled={busy}
          onPress={submit}
        />
        {resetToken ? (
          <Button
            title="Quay lại bước nhập số điện thoại"
            secondary
            disabled={busy}
            onPress={() => {
              setResetToken(null);
              setOtp(null);
              setPassword('');
              setConfirmation('');
              setError('');
            }}
          />
        ) : null}
      </Card>
    </Screen>
  );
}
