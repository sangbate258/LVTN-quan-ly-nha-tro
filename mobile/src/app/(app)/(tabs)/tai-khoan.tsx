// SCR-07
import { VaiTro } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Body, Button, FormError, Screen } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export default function SignedInScreen() {
  const router = useRouter();
  const { session, account, signOut } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [action, setAction] = useState<'switch' | 'logout'>();
  if (!session) return null;

  const { hoTen, soDienThoai, laChuTro, laKhachThue } = session.taiKhoan;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;
  const nextRole = isLandlord ? VaiTro.KHACH_THUE : VaiTro.CHU_TRO;

  return (
    <Screen title="Tôi">
      <Body>Họ tên: {hoTen}</Body>
      <Body>Số điện thoại: {soDienThoai}</Body>
      <Body>Vai trò hiện tại: {isLandlord ? 'Chủ trọ' : 'Khách thuê'}</Body>
      <FormError message={error} />
      <Button title="Thông tin tài khoản" disabled={busy} onPress={() => router.push('/thong-tin-tai-khoan')} />
      {laChuTro && laKhachThue && (
        <Button title={busy && action === 'switch' ? 'Đang chuyển vai trò…' : 'Chuyển vai trò'}
          secondary disabled={busy}
          onPress={() => void run(async () => {
            setAction('switch');
            await account.switchRole(nextRole);
          })} />
      )}
      <Button title={busy && action === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'} secondary disabled={busy}
        onPress={() => void run(async () => {
          setAction('logout');
          await signOut();
        })} />
    </Screen>
  );
}
