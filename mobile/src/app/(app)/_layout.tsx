import { VaiTro } from '@lvtn/shared';
import { Stack } from 'expo-router/stack';

import { theme } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { useLiveSyncEngine } from '@/lib/live-sync';
import { NhaTroProvider } from '@/lib/nha-tro-context';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function SignedInLayout() {
  const { session } = useAuth();
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;
  useLiveSyncEngine();

  return (
    <NhaTroProvider>
      <Stack
        screenOptions={{
          headerBackTitle: 'Quay lại',
          title: 'Quản lý nhà trọ',
          headerTintColor: theme.color.text,
          headerStyle: { backgroundColor: theme.color.surface },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="doi-mat-khau" options={{ title: 'Đổi mật khẩu' }} />
        <Stack.Screen name="hop-dong/[maHopDong]/index" options={{ title: 'Chi tiết hợp đồng' }} />
        <Stack.Screen name="thu-phi/phieu/[maPhieu]" options={{ title: 'Chi tiết phiếu báo phí' }} />
        <Stack.Screen name="thu-phi/vietqr/[maPhieu]" options={{ title: 'Thanh toán VietQR' }} />
        <Stack.Screen name="su-co/tao" options={{ title: 'Báo sự cố mới' }} />
        <Stack.Screen name="su-co/[maSuCo]" options={{ title: 'Chi tiết sự cố' }} />

        <Stack.Protected guard={isLandlord}>
          <Stack.Screen name="nha-tro/index" options={{ title: 'Nhà trọ của tôi' }} />
          <Stack.Screen name="nha-tro/them" options={{ title: 'Thêm nhà trọ' }} />
          <Stack.Screen name="nha-tro/[maNhaTro]" options={{ title: 'Cập nhật nhà trọ' }} />
          <Stack.Screen name="tai-khoan-ngan-hang" options={{ title: 'Tài khoản nhận tiền' }} />
          <Stack.Screen name="webhook" options={{ title: 'Biến động số dư' }} />
          <Stack.Screen name="dich-vu/index" options={{ title: 'Dịch vụ & đơn giá' }} />
          <Stack.Screen name="dich-vu/them" options={{ title: 'Thêm dịch vụ' }} />
          <Stack.Screen name="phong/index" options={{ title: 'Danh sách phòng' }} />
          <Stack.Screen name="phong/them" options={{ title: 'Thêm phòng' }} />
          <Stack.Screen name="phong/dieu-chinh-gia" options={{ title: 'Điều chỉnh giá thuê' }} />
          <Stack.Screen name="phong/[maPhong]/index" options={{ title: 'Chi tiết phòng' }} />
          <Stack.Screen name="phong/[maPhong]/sua" options={{ title: 'Chỉnh sửa phòng' }} />
          <Stack.Screen name="phong/[maPhong]/lap-hop-dong" options={{ title: 'Lập hợp đồng mới' }} />
          <Stack.Screen name="hop-dong/[maHopDong]/sua" options={{ title: 'Cập nhật hợp đồng' }} />
          <Stack.Screen name="hop-dong/[maHopDong]/ban-giao-nhan" options={{ title: 'Bàn giao nhận phòng' }} />
          <Stack.Screen name="hop-dong/[maHopDong]/thanh-ly" options={{ title: 'Trả phòng & Thanh lý' }} />
          <Stack.Screen name="thu-phi/chi-so/hang-loat" options={{ title: 'Chốt chỉ số hàng loạt' }} />
          <Stack.Screen name="thu-phi/chi-so/[maPhong]" options={{ title: 'Chốt chỉ số điện nước' }} />
          <Stack.Screen name="thu-chi/index" options={{ title: 'Thu chi khác' }} />
          <Stack.Screen name="thong-bao/danh-sach" options={{ title: 'Thông báo' }} />
          <Stack.Screen name="thong-bao/tao" options={{ title: 'Gửi thông báo chung' }} />
        </Stack.Protected>

        <Stack.Protected guard={!isLandlord}>
          <Stack.Screen name="khach-thue/hop-dong" options={{ title: 'Hợp đồng & Phòng của tôi' }} />
        </Stack.Protected>
      </Stack>
    </NhaTroProvider>
  );
}
