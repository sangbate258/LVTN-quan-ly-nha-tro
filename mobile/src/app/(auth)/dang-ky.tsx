// SCR-04
import { AUTH_LIMITS } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Body, Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, authRequest, type LoginResult, type OtpRequired } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function RegisterScreen() {
  const router = useRouter();
  const { signIn, startOtp } = useAuth();
  const { busy, error, run, setError } = useAuthAction();
  const [hoTen, setName] = useState('');
  const [soDienThoai, setPhone] = useState('');
  const [matKhau, setPassword] = useState('');
  const [xacNhanMatKhau, setConfirmation] = useState('');
  const [matKhauHienTai, setCurrentPassword] = useState('');
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [existingLandlord, setExistingLandlord] = useState(false);

  function submit() {
    void run(async () => {
      setExistingLandlord(false);
      try {
        const result = upgradeMessage
          ? await authRequest<LoginResult>('/register/upgrade-landlord', { soDienThoai, matKhauHienTai })
          : await authRequest<OtpRequired>('/register/request-otp', { hoTen, soDienThoai, matKhau, xacNhanMatKhau });
        if (result.canXacMinhOtp) {
          setPassword('');
          setConfirmation('');
          setCurrentPassword('');
          startOtp(result, soDienThoai, '/dang-ky');
          router.push('/xac-minh-otp');
        } else {
          await signIn(result);
        }
      } catch (error) {
        if (error instanceof ApiError && error.code === 'TAI_KHOAN_KHACH_THUE_CAN_BO_SUNG_CHU_TRO') {
          setPassword('');
          setConfirmation('');
          setUpgradeMessage(error.message);
          return;
        }
        if (error instanceof ApiError &&
            ['SO_DIEN_THOAI_DA_LA_CHU_TRO', 'DA_CO_VAI_TRO_CHU_TRO'].includes(error.code)) {
          setExistingLandlord(true);
        }
        throw error;
      }
    });
  }

  return (
    <Screen title={upgradeMessage ? 'Bổ sung vai trò Chủ trọ' : 'Đăng ký tài khoản Chủ trọ'}>
      {upgradeMessage ? (
        <>
          <Body>{upgradeMessage}</Body>
          <Body>Số điện thoại {soDienThoai}</Body>
          <TextField label="Mật khẩu hiện tại" autoComplete="current-password" secureTextEntry
            value={matKhauHienTai} onChangeText={setCurrentPassword} editable={!busy} onSubmitEditing={submit} />
        </>
      ) : (
        <>
          <TextField label="Họ và tên" autoComplete="name" autoCapitalize="words"
            maxLength={AUTH_LIMITS.HO_TEN_MAX_LENGTH} value={hoTen} onChangeText={setName} editable={!busy} />
          <TextField label="Số điện thoại" autoComplete="tel" keyboardType="phone-pad"
            value={soDienThoai} onChangeText={setPhone} editable={!busy} />
          <Body>Mật khẩu từ {AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến {AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.</Body>
          <TextField label="Mật khẩu" autoComplete="new-password" secureTextEntry
            value={matKhau} onChangeText={setPassword} editable={!busy} />
          <TextField label="Nhập lại mật khẩu" autoComplete="new-password" secureTextEntry
            value={xacNhanMatKhau} onChangeText={setConfirmation} editable={!busy} onSubmitEditing={submit} />
        </>
      )}
      <FormError message={error} />
      <Button title={busy ? 'Đang xử lý…' : upgradeMessage ? 'Bổ sung vai trò' : 'Gửi mã OTP'}
        disabled={busy} onPress={submit} />
      {upgradeMessage && (
        <Button title="Dùng số điện thoại khác" secondary disabled={busy} onPress={() => {
          setUpgradeMessage('');
          setCurrentPassword('');
          setExistingLandlord(false);
          setError('');
        }} />
      )}
      {existingLandlord && <Button title="Đến màn hình đăng nhập" secondary onPress={() => router.replace('/dang-nhap')} />}
    </Screen>
  );
}
