// SCR-09
import { AUTH_LIMITS } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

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
  const [redirecting, setRedirecting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const locked = busy || redirecting;

  function submit() {
    if (redirecting) return;
    void run(async () => {
      setStatus('');
      await account.changePassword({ matKhauHienTai, matKhauMoi, xacNhanMatKhauMoi });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setStatus('Đã đổi mật khẩu. Đang quay về Trang chủ…');
      setRedirecting(true);
      // Giữ thông báo thành công (đặc tả 2.3.1.5) một lúc rồi mới về Trang chủ.
      timerRef.current = setTimeout(() => router.replace('/trang-chu'), 1500);
    });
  }

  return (
    <Screen title="Đổi mật khẩu" hideTitle>
      <TextField label="Mật khẩu hiện tại" autoComplete="current-password" secureTextEntry
        value={matKhauHienTai} onChangeText={setCurrentPassword} editable={!locked} />
      <TextField label="Mật khẩu mới" autoComplete="new-password" secureTextEntry
        helper={`Mật khẩu mới từ ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} đến ${AUTH_LIMITS.PASSWORD_MAX_LENGTH} ký tự.`}
        value={matKhauMoi} onChangeText={setNewPassword} editable={!locked} />
      <TextField label="Nhập lại mật khẩu mới" autoComplete="new-password" secureTextEntry
        value={xacNhanMatKhauMoi} onChangeText={setConfirmation} editable={!locked} onSubmitEditing={submit} />
      <FormError message={error} />
      <FormStatus message={status} />
      <Button title={busy ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'} disabled={locked} onPress={submit} />
    </Screen>
  );
}
