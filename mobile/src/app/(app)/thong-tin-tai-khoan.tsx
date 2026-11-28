// SCR-08
import { AUTH_LIMITS } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { Body, Button, FormError, FormStatus, Screen, TextField } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export default function AccountDetailsScreen() {
  const router = useRouter();
  const { session, account } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [hoTen, setName] = useState(session?.taiKhoan.hoTen ?? '');
  const [status, setStatus] = useState('');

  useEffect(() => {
    void run(async () => setName((await account.getAccount()).hoTen));
  }, [account, run]);

  if (!session) return null;

  function save() {
    void run(async () => {
      setStatus('');
      await account.updateProfile(hoTen);
      setName(hoTen.trim());
      setStatus('Đã cập nhật họ tên.');
    });
  }

  return (
    <Screen title="Thông tin tài khoản">
      <Body>Số điện thoại đăng nhập: {session.taiKhoan.soDienThoai}</Body>
      <TextField label="Họ tên" autoCapitalize="words" autoComplete="name"
        maxLength={AUTH_LIMITS.HO_TEN_MAX_LENGTH} value={hoTen} editable={!busy}
        onChangeText={(value) => {
          setStatus('');
          setName(value);
        }}
        onSubmitEditing={save} />
      <FormError message={error} />
      <FormStatus message={status} />
      <Button title="Lưu" disabled={busy} onPress={save} />
      <Button title="Đổi mật khẩu" secondary disabled={busy} onPress={() => router.push('/doi-mat-khau')} />
    </Screen>
  );
}
