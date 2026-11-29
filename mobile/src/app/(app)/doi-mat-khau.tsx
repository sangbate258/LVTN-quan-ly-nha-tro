// SCR-09
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button, FormError, FormStatus, Screen, TextField } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { account } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [matKhauHienTai, setCurrentPassword] = useState('');
  const [matKhauMoi, setNewPassword] = useState('');
  const [xacNhanMatKhauMoi, setConfirmation] = useState('');
  const [status, setStatus] = useState('');

  function submit() {
    void run(async () => {
      setStatus('');
      await account.changePassword({ matKhauHienTai, matKhauMoi, xacNhanMatKhauMoi });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setStatus('Đã đổi mật khẩu. Đang quay về Trang chủ…');
      // Giữ thông báo thành công (đặc tả 2.3.1.5) một lúc rồi mới về Trang chủ.
      setTimeout(() => router.replace('/trang-chu'), 1500);
    });
  }

  return (
    <Screen title="Đổi mật khẩu">
      <TextField label="Mật khẩu hiện tại" autoComplete="current-password" secureTextEntry
        value={matKhauHienTai} onChangeText={setCurrentPassword} editable={!busy} />
      <TextField label="Mật khẩu mới" autoComplete="new-password" secureTextEntry
        value={matKhauMoi} onChangeText={setNewPassword} editable={!busy} />
      <TextField label="Nhập lại mật khẩu mới" autoComplete="new-password" secureTextEntry
        value={xacNhanMatKhauMoi} onChangeText={setConfirmation} editable={!busy} onSubmitEditing={submit} />
      <FormError message={error} />
      <FormStatus message={status} />
      <Button title={busy ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'} disabled={busy} onPress={submit} />
    </Screen>
  );
}
