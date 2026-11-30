// SCR-07
import { VaiTro } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { EditNameModal } from '@/components/edit-name-modal';
import { SectionHeader, SettingRow } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';

export default function SignedInScreen() {
  const router = useRouter();
  const { session, account, signOut } = useAuth();
  const { houses, selectedHouse } = useNhaTro();
  const { busy, error, run } = useAuthAction();
  const [action, setAction] = useState<'switch' | 'logout'>();
  const [editingName, setEditingName] = useState(false);
  const [nameStatus, setNameStatus] = useState('');
  if (!session) return null;

  const { hoTen, soDienThoai, laChuTro, laKhachThue } = session.taiKhoan;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;
  const nextRole = isLandlord ? VaiTro.KHACH_THUE : VaiTro.CHU_TRO;
  const nextRoleLabel = isLandlord ? 'Khách thuê' : 'Chủ trọ';

  return (
    <Screen title="Tôi">
      <View style={styles.profile}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{hoTen}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sửa họ tên"
            disabled={busy}
            onPress={() => {
              setNameStatus('');
              setEditingName(true);
            }}
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
          >
            <SymbolView
              name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
              size={22}
              tintColor={color.primary}
            />
          </Pressable>
        </View>
        <Body>{soDienThoai}</Body>
      </View>
      <FormStatus message={nameStatus} />

      {isLandlord ? (
        <>
          <SectionHeader title="Quản lý nhà trọ" />
          <SettingRow
            label="Nhà trọ của tôi"
            hint={
              selectedHouse
                ? `Đang làm việc: ${selectedHouse.tenNhaTro} (${houses.length} nhà trọ)`
                : 'Thêm hoặc cập nhật nhà trọ'
            }
            disabled={busy}
            onPress={() => router.push('/nha-tro')}
          />
          <SettingRow
            label="Dịch vụ & đơn giá"
            hint={
              selectedHouse
                ? `Điện, nước, dịch vụ của ${selectedHouse.tenNhaTro}`
                : 'Cần chọn hoặc tạo nhà trọ trước'
            }
            disabled={busy}
            onPress={() => router.push('/dich-vu')}
          />

          <SectionHeader title="Thanh toán & đối soát" />
          <SettingRow
            label="Tài khoản nhận tiền"
            hint="Ngân hàng nhận VietQR dùng chung mọi nhà trọ"
            disabled={busy}
            onPress={() => router.push('/tai-khoan-ngan-hang')}
          />
          <SettingRow
            label="Kết nối thông báo biến động số dư"
            hint="Webhook tự động ghi nhận chuyển khoản"
            disabled={busy}
            onPress={() => router.push('/webhook')}
          />

          <SectionHeader title="Quản lý vận hành" />
          <SettingRow
            label="Thống kê thu chi"
            hint="Tổng hợp thực thu, công nợ, tiền cọc và phòng"
            disabled={busy}
            onPress={() => router.push('/thong-ke')}
          />
          <SettingRow
            label="Khoản thu chi khác"
            hint="Thu chi phát sinh ngoài phiếu báo phí"
            disabled={busy}
            onPress={() => router.push('/thu-chi')}
          />
          <SettingRow
            label="Thông báo"
            hint="Hộp thư thông báo và lịch sử tin đã gửi"
            disabled={busy}
            onPress={() => router.push('/thong-bao/danh-sach')}
          />
        </>
      ) : (
        <>
          <SectionHeader title="Thuê phòng" />
          <SettingRow
            label="Hợp đồng & Phòng của tôi"
            hint="Hợp đồng hiệu lực, lịch sử thuê, bàn giao và chỉ số"
            disabled={busy}
            onPress={() => router.push('/khach-thue/hop-dong')}
          />
        </>
      )}

      <SectionHeader title="Tài khoản" />
      <SettingRow
        label="Đổi mật khẩu"
        disabled={busy}
        onPress={() => router.push('/doi-mat-khau')}
      />
      <FormError message={error} />
      {laChuTro && laKhachThue ? (
        <Button
          title={
            busy && action === 'switch'
              ? 'Đang chuyển vai trò…'
              : `Chuyển sang giao diện ${nextRoleLabel}`
          }
          secondary
          disabled={busy}
          onPress={() =>
            void run(async () => {
              setAction('switch');
              await account.switchRole(nextRole);
            })
          }
        />
      ) : null}
      <Button
        title={busy && action === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
        secondary
        disabled={busy}
        onPress={() =>
          void run(async () => {
            setAction('logout');
            await signOut();
          })
        }
      />
      {editingName ? (
        <EditNameModal
          initialName={hoTen}
          onCancel={() => setEditingName(false)}
          onSaved={() => {
            setEditingName(false);
            setNameStatus('Đã cập nhật họ tên.');
          }}
        />
      ) : null}
    </Screen>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  profile: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.white,
    padding: space.medium,
    gap: space.small,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  name: { flexShrink: 1, fontSize: font.title, fontWeight: '700', color: color.text },
  editButton: {
    width: touch,
    minHeight: touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  pressed: { backgroundColor: color.disabled },
});
