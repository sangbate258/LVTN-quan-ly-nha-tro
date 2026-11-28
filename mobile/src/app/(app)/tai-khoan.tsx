import { Body, Button, FormError, Screen } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export default function SignedInScreen() {
  const { session, signOut } = useAuth();
  const { busy, error, run } = useAuthAction();
  if (!session) return null;

  return (
    <Screen title="Tài khoản">
      <Body>{session.taiKhoan.hoTen}</Body>
      <FormError message={error} />
      <Button title={busy ? 'Đang đăng xuất…' : 'Đăng xuất'} disabled={busy}
        onPress={() => void run(signOut)} />
    </Screen>
  );
}
