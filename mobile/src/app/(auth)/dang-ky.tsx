// SCR-04
import { AUTH_LIMITS } from '@lvtn/shared';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';

import { Body, Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { OtpForm } from '@/components/otp-form';
import { Card, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { authRequest, isApiError, type LoginResult, type OtpRequired } from '@/lib/api';
import { createOtpChallenge, useAuth, type OtpChallenge } from '@/lib/auth';

export default function RegisterScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const { busy, error, run, setError } = useAuthAction();
  const [hoTen, setName] = useState('');
  const [soDienThoai, setPhone] = useState('');
  const [matKhau, setPassword] = useState('');
  const [xacNhanMatKhau, setConfirmation] = useState('');
  const [matKhauHienTai, setCurrentPassword] = useState('');
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [existingLandlord, setExistingLandlord] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const phone = soDienThoai.trim().replace(/[\s.-]/g, '').replace(/^\+84/, '0');
  const title = upgradeMessage ? 'Bổ sung vai trò Chủ trọ' : 'Đăng ký tài khoản Chủ trọ';

  function submit() {
    if (busy || confirming) return;
    setExistingLandlord(false);
    if (upgradeMessage) {
      if (!matKhauHienTai) return setError('Vui lòng nhập mật khẩu hiện tại.');
      requestRegistration();
      return;
    }
    if (!hoTen.trim()) return setError('Họ tên không được để trống.');
    if (!/^0\d{9}$/.test(phone)) return setError('Số điện thoại không hợp lệ.');
    if (!matKhau.trim() ||
      matKhau.length < AUTH_LIMITS.PASSWORD_MIN_LENGTH || matKhau.length > AUTH_LIMITS.PASSWORD_MAX_LENGTH) {
      return setError(`Mật khẩu phải có từ ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`);
    }
    if (matKhau !== xacNhanMatKhau) return setError('Mật khẩu xác nhận không khớp.');

    setError('');
    Keyboard.dismiss();
    setConfirming(true);
  }

  function requestRegistration() {
    setConfirming(false);
    void run(async () => {
      try {
        const requestNewOtp = () => upgradeMessage
          ? authRequest<LoginResult>('/register/upgrade-landlord', { soDienThoai: phone, matKhauHienTai })
          : authRequest<OtpRequired>('/register/request-otp', { hoTen, soDienThoai: phone, matKhau, xacNhanMatKhau });
        const result = await requestNewOtp();
        if (result.canXacMinhOtp) {
          setChallenge(createOtpChallenge(result, phone, requestNewOtp));
        } else {
          await signIn(result, { firstHouseOnboarding: true });
        }
      } catch (error) {
        if (isApiError(error) && error.code === 'TAI_KHOAN_KHACH_THUE_CAN_BO_SUNG_CHU_TRO') {
          setPassword('');
          setConfirmation('');
          setUpgradeMessage(error.message);
          return;
        }
        if (isApiError(error) &&
          ['SO_DIEN_THOAI_DA_LA_CHU_TRO', 'DA_CO_VAI_TRO_CHU_TRO'].includes(error.code)) {
          setExistingLandlord(true);
        }
        throw error;
      }
    });
  }

  function changePhone() {
    if (challenge) {
      setPassword('');
      setConfirmation('');
    }
    setChallenge(null);
    setUpgradeMessage('');
    setCurrentPassword('');
    setExistingLandlord(false);
    setError('');
  }

  if (challenge) {
    return (
      <Screen title={title} hideTitle>
        <Stack.Screen options={{ title }} />
        {!upgradeMessage && <Body>Họ và tên {hoTen.trim()}</Body>}
        <OtpForm
          challenge={challenge}
          onChallengeChange={setChallenge}
          submitTitle="Đăng ký ngay"
          onChangePhone={changePhone}
          onVerified={async (result) => {
            if ('resetToken' in result) throw new Error('Không thể hoàn tất đăng ký. Vui lòng thử lại.');
            await signIn(result, { firstHouseOnboarding: true });
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen title={title} hideTitle>
      <Stack.Screen options={{ title }} />
      <Card>
        {upgradeMessage ? (
          <>
            <InfoBanner message={upgradeMessage} />
            <Body>Số điện thoại {soDienThoai}</Body>
            <TextField
              label="Mật khẩu hiện tại"
              placeholder="Nhập mật khẩu hiện tại"
              autoComplete="current-password"
              secureTextEntry
              value={matKhauHienTai}
              onChangeText={setCurrentPassword}
              editable={!busy}
              onSubmitEditing={submit}
            />
          </>
        ) : (
          <>
            <TextField
              label="Họ và tên"
              placeholder="Ví dụ: Nguyễn Minh Quân"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={AUTH_LIMITS.HO_TEN_MAX_LENGTH}
              value={hoTen}
              onChangeText={setName}
              editable={!busy}
            />
            <TextField
              label="Số điện thoại"
              placeholder="Nhập số điện thoại"
              autoComplete="tel"
              keyboardType="phone-pad"
              value={soDienThoai}
              onChangeText={setPhone}
              editable={!busy && !confirming}
            />
            <TextField
              label="Mật khẩu"
              placeholder="Nhập mật khẩu"
              autoComplete="new-password"
              secureTextEntry
              helper={`Mật khẩu từ ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`}
              value={matKhau}
              onChangeText={setPassword}
              editable={!busy}
            />
            <TextField
              label="Nhập lại mật khẩu"
              placeholder="Nhập lại mật khẩu"
              autoComplete="new-password"
              secureTextEntry
              value={xacNhanMatKhau}
              onChangeText={setConfirmation}
              editable={!busy}
              onSubmitEditing={submit}
            />
          </>
        )}
        <FormError message={error} />
        <Button
          title={busy ? 'Đang xử lý…' : upgradeMessage ? 'Bổ sung vai trò' : 'Tiếp tục nhận mã OTP'}
          disabled={busy || confirming}
          onPress={submit}
        />
        {upgradeMessage ? (
          <Button title="Dùng số điện thoại khác" secondary disabled={busy} onPress={changePhone} />
        ) : null}
        {existingLandlord ? (
          <Button
            title="Đến màn hình đăng nhập"
            variant="soft"
            onPress={() => router.replace('/dang-nhap')}
          />
        ) : null}
      </Card>
      <ConfirmDialog
        visible={confirming}
        message={`Chúng tôi sẽ gửi mã OTP đến số ${phone} để xác minh.`}
        confirmTitle="Gửi OTP"
        onCancel={() => setConfirming(false)}
        onConfirm={requestRegistration}
      />
    </Screen>
  );
}
