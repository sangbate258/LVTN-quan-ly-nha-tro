// SCR-02
import { useRouter } from 'expo-router';

import { Button, Screen } from '@/components/auth-ui';

export default function WelcomeScreen() {
  const router = useRouter();
  return (
    <Screen title="Chào mừng">
      <Button title="Đăng nhập" onPress={() => router.push('/dang-nhap')} />
      <Button title="Đăng ký tài khoản Chủ trọ" secondary onPress={() => router.push('/dang-ky')} />
    </Screen>
  );
}
