// SCR-07
import { VaiTro } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { EditNameModal } from '@/components/edit-name-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export default function SignedInScreen() {
  const router = useRouter();
  const { session, account, signOut } = useAuth();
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
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={22} tintColor={color.primary} />
          </Pressable>
        </View>
        <Body>{soDienThoai}</Body>
      </View>
      <FormStatus message={nameStatus} />
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => router.push('/doi-mat-khau')}
        style={({ pressed }) => [styles.settingRow, pressed && styles.pressed]}
      >
        <Text style={styles.settingLabel}>Đổi mật khẩu</Text>
        <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={20} tintColor={color.muted} />
      </Pressable>
      <FormError message={error} />
      {laChuTro && laKhachThue && (
        <Button title={busy && action === 'switch' ? 'Đang chuyển vai trò…' : `Chuyển sang giao diện ${nextRoleLabel}`}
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
      {editingName && (
        <EditNameModal
          initialName={hoTen}
          onCancel={() => setEditingName(false)}
          onSaved={() => {
            setEditingName(false);
            setNameStatus('Đã cập nhật họ tên.');
          }}
        />
      )}
    </Screen>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  profile: {
    borderWidth: 1, borderColor: color.border, borderRadius: 12,
    backgroundColor: color.white, padding: space.medium, gap: space.small,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  name: { flexShrink: 1, fontSize: font.title, fontWeight: '700', color: color.text },
  editButton: {
    width: touch, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: 8,
  },
  settingRow: {
    minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: space.small, paddingHorizontal: space.medium, paddingVertical: space.small,
    backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 8,
  },
  settingLabel: { flexShrink: 1, fontSize: font.body, color: color.text },
  pressed: { backgroundColor: color.disabled },
});
