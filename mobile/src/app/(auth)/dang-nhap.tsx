// SCR-03
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Body, Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { authRequest, type LoginResult } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { readLastRole } from '@/lib/auth-storage';

export default function LoginScreen() {
  const router = useRouter();
  const { datLai } = useLocalSearchParams<{ datLai?: string }>();
  const { signIn, startOtp } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [soDienThoai, setPhone] = useState('');
  const [matKhau, setPassword] = useState('');

  function submit() {
    void run(async () => {
      const vaiTroGanNhat = await readLastRole();
      const requestNewOtp = () => authRequest<LoginResult>('/login', { soDienThoai, matKhau, vaiTroGanNhat });
      const result = await requestNewOtp();
      if (result.canXacMinhOtp) {
        startOtp(result, soDienThoai, requestNewOtp);
        setPassword('');
        router.push('/xac-minh-otp');
      } else {
        await signIn(result);
      }
    });
  }

  return (
    <Screen title="Đăng nhập">
      {datLai === '1' && <Body>Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.</Body>}
      <TextField label="Số điện thoại" autoComplete="tel" keyboardType="phone-pad"
        value={soDienThoai} onChangeText={setPhone} editable={!busy} />
      <TextField label="Mật khẩu" autoComplete="current-password" secureTextEntry
        value={matKhau} onChangeText={setPassword} editable={!busy} onSubmitEditing={submit} />
      <FormError message={error} />
      <Button title={busy ? 'Đang đăng nhập…' : 'Đăng nhập'} disabled={busy} onPress={submit} />
      <Button title="Quên mật khẩu" secondary disabled={busy} onPress={() => router.push('/quen-mat-khau')} />
      <Button title="Đăng ký tài khoản Chủ trọ" secondary disabled={busy} onPress={() => router.push('/dang-ky')} />
    </Screen>
  );
}
