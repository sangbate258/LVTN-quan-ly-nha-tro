// SCR-07
import { VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EditNameModal } from '@/components/edit-name-modal';
import { Card, SectionHeader, SettingGroup, SettingRow, StatusBadge } from '@/components/property-ui';
import { ReAuthModal } from '@/components/re-auth-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import type { DeleteAccountPreview } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';

function avatarLetters(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildDeleteConfirmMessage(preview: DeleteAccountPreview): string {
  const { soNhaTro, soPhong, soHopDongCu, soGiaoDichNganHang } = preview.thongKe;
  const scopeText =
    `Sẽ xóa vĩnh viễn ${soNhaTro} nhà trọ, ${soPhong} phòng, ${soHopDongCu} hợp đồng cũ, ` +
    `${soGiaoDichNganHang} giao dịch ngân hàng đối soát cùng thông tin tài khoản nhận tiền / webhook của bạn.`;
  if (preview.giuTaiKhoanKhachThue) {
    return (
      `${scopeText}\n\n` +
      'Tài khoản Khách thuê cùng hợp đồng, phiếu phí và thông báo tại phòng bạn đang đi thuê vẫn được giữ nguyên.'
    );
  }
  return (
    `${scopeText}\n\n` +
    'Thao tác này sẽ xóa vĩnh viễn tài khoản đăng nhập của bạn và không thể khôi phục.'
  );
}

export default function SignedInScreen() {
  const router = useRouter();
  const { session, account, signOut, clearFirstHouseOnboarding } = useAuth();
  const { houses, selectedHouse } = useNhaTro();
  const { busy, error, run } = useAuthAction();
  const [action, setAction] = useState<'switch' | 'logout' | 'deletePreview' | 'delete'>();
  const [editingName, setEditingName] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [deletePreview, setDeletePreview] = useState<DeleteAccountPreview | null>(null);
  const [reAuthDeleteVisible, setReAuthDeleteVisible] = useState(false);
  const [nameStatus, setNameStatus] = useState('');

  useFocusEffect(
    useCallback(() => {
      void account.refreshMe().catch(() => undefined);
      return () => setNameStatus('');
    }, [account]),
  );

  if (!session) return null;

  const { hoTen, soDienThoai, laChuTro, laKhachThue } = session.taiKhoan;
  const isLandlord = session.vaiTro === VaiTro.CHU_TRO;
  const nextRole = isLandlord ? VaiTro.KHACH_THUE : VaiTro.CHU_TRO;
  const nextRoleLabel = isLandlord ? 'Khách thuê' : 'Chủ trọ';

  return (
    <Screen title="Tôi" inTab>
      <Card>
        <View style={styles.profileRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{avatarLetters(hoTen)}</Text>
          </View>
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text numberOfLines={2} style={styles.name}>
                {hoTen}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sửa họ tên"
                hitSlop={6}
                disabled={busy}
                onPress={() => {
                  setNameStatus('');
                  setEditingName(true);
                }}
                style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
              >
                <SymbolView
                  name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                  size={17}
                  tintColor={color.primary}
                />
              </Pressable>
            </View>
            <Text style={styles.phoneText}>{soDienThoai}</Text>
            <View style={styles.roleWrap}>
              <StatusBadge
                meta={
                  isLandlord
                    ? {
                      label: 'Chủ trọ',
                      bg: color.primarySoft,
                      border: color.primaryBorder,
                      text: color.primary,
                    }
                    : {
                      label: 'Khách thuê',
                      bg: color.successSoft,
                      border: color.successBorder,
                      text: color.success,
                    }
                }
              />
            </View>
          </View>
        </View>
      </Card>
      <FormStatus message={nameStatus} />

      {isLandlord ? (
        <>
          <SectionHeader title="Quản lý nhà trọ" />
          <SettingGroup>
            <SettingRow
              grouped
              icon={{ ios: 'house', android: 'home' }}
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
              grouped
              isLast
              icon={{ ios: 'wrench.and.screwdriver', android: 'build' }}
              iconTint={color.warning}
              iconBg={color.warningSoft}
              label="Dịch vụ & đơn giá"
              hint={
                selectedHouse
                  ? 'Điện, nước và các dịch vụ khác'
                  : 'Cần chọn hoặc tạo nhà trọ trước'
              }
              disabled={busy}
              onPress={() => router.push('/dich-vu')}
            />
          </SettingGroup>

          <SectionHeader title="Thanh toán & đối soát" />
          <SettingGroup>
            <SettingRow
              grouped
              icon={{ ios: 'banknote', android: 'account_balance' }}
              iconTint={color.success}
              iconBg={color.successSoft}
              label="Tài khoản nhận tiền"
              hint="Ngân hàng nhận VietQR dùng chung mọi nhà trọ"
              disabled={busy}
              onPress={() => router.push('/tai-khoan-ngan-hang')}
            />
            <SettingRow
              grouped
              isLast
              icon={{ ios: 'arrow.left.arrow.right', android: 'swap_horiz' }}
              label="Kết nối thông báo biến động số dư"
              hint="Webhook tự động ghi nhận chuyển khoản"
              disabled={busy}
              onPress={() => router.push('/webhook')}
            />
          </SettingGroup>

          <SectionHeader title="Quản lý vận hành" />
          <SettingGroup>
            <SettingRow
              grouped
              icon={{ ios: 'chart.bar', android: 'bar_chart' }}
              label="Thống kê thu chi"
              hint="Tổng hợp thực thu, công nợ, tiền cọc và phòng"
              disabled={busy}
              onPress={() => router.push('/thong-ke')}
            />
            <SettingRow
              grouped
              icon={{ ios: 'creditcard', android: 'payments' }}
              iconTint={color.warning}
              iconBg={color.warningSoft}
              label="Khoản thu chi khác"
              hint="Thu chi phát sinh ngoài phiếu báo phí"
              disabled={busy}
              onPress={() => router.push('/thu-chi')}
            />
            <SettingRow
              grouped
              isLast
              icon={{ ios: 'bell', android: 'notifications' }}
              label="Thông báo"
              hint="Hộp thư thông báo và lịch sử tin đã gửi"
              disabled={busy}
              onPress={() => router.push('/thong-bao/danh-sach')}
            />
          </SettingGroup>
        </>
      ) : (
        <>
          <SectionHeader title="Thuê phòng" />
          <SettingGroup>
            <SettingRow
              grouped
              isLast
              icon={{ ios: 'building.2', android: 'apartment' }}
              label="Hợp đồng & Phòng của tôi"
              hint="Hợp đồng hiệu lực, lịch sử thuê, bàn giao và chỉ số"
              disabled={busy}
              onPress={() => router.push('/khach-thue/hop-dong')}
            />
          </SettingGroup>
        </>
      )}

      <SectionHeader title="Tài khoản" />
      <SettingGroup>
        <SettingRow
          grouped
          isLast={!isLandlord}
          icon={{ ios: 'key', android: 'key' }}
          label="Đổi mật khẩu"
          disabled={busy}
          onPress={() => router.push('/doi-mat-khau')}
        />
        {isLandlord ? (
          <SettingRow
            grouped
            isLast
            destructive
            icon={{ ios: 'trash', android: 'delete' }}
            label={laKhachThue ? 'Xóa vai trò & dữ liệu Chủ trọ' : 'Xóa tài khoản'}
            hint={
              busy && (action === 'deletePreview' || action === 'delete')
                ? 'Đang xử lý…'
                : laKhachThue
                  ? 'Xóa toàn bộ nhà trọ của bạn, giữ tài khoản Khách thuê'
                  : 'Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu nhà trọ'
            }
            disabled={busy}
            onPress={() =>
              void run(async () => {
                setNameStatus('');
                setAction('deletePreview');
                const preview = await account.getDeleteAccountPreview();
                setDeletePreview(preview);
              })
            }
          />
        ) : null}
      </SettingGroup>
      <FormError message={error} />
      {laChuTro && laKhachThue ? (
        <Button
          title={
            busy && action === 'switch'
              ? 'Đang chuyển vai trò…'
              : `Chuyển sang giao diện ${nextRoleLabel}`
          }
          variant="soft"
          disabled={busy}
          onPress={() =>
            void run(async () => {
              setNameStatus('');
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
        onPress={() => setConfirmLogout(true)}
      />
      <ConfirmDialog
        visible={confirmLogout}
        destructive
        title="Đăng xuất tài khoản"
        message="Bạn có chắc muốn đăng xuất khỏi tài khoản hiện tại?"
        confirmTitle={busy && action === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
        busy={busy && action === 'logout'}
        onCancel={() => {
          if (!busy) setConfirmLogout(false);
        }}
        onConfirm={() => {
          setConfirmLogout(false);
          void run(async () => {
            setAction('logout');
            await signOut();
          });
        }}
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
      <ConfirmDialog
        visible={deletePreview !== null && !deletePreview.coTheXoa}
        title={
          deletePreview?.giuTaiKhoanKhachThue
            ? 'Chưa thể xóa vai trò Chủ trọ'
            : 'Chưa thể xóa tài khoản'
        }
        message={
          deletePreview?.lyDoChan ??
          'Vui lòng thanh lý hợp đồng và bỏ giữ chỗ ở tất cả nhà trọ trước.'
        }
        confirmTitle="Mở Nhà trọ của tôi"
        onCancel={() => setDeletePreview(null)}
        onConfirm={() => {
          setDeletePreview(null);
          router.push('/nha-tro');
        }}
      />
      <ConfirmDialog
        visible={deletePreview !== null && deletePreview.coTheXoa}
        destructive
        title={
          deletePreview?.giuTaiKhoanKhachThue
            ? 'Xóa vai trò & dữ liệu Chủ trọ'
            : 'Xóa tài khoản'
        }
        message={deletePreview ? buildDeleteConfirmMessage(deletePreview) : ''}
        confirmTitle="Tiếp tục xác thực mật khẩu"
        onCancel={() => setDeletePreview(null)}
        onConfirm={() => {
          setDeletePreview(null);
          setReAuthDeleteVisible(true);
        }}
      />
      <ReAuthModal
        visible={reAuthDeleteVisible}
        onCancel={() => setReAuthDeleteVisible(false)}
        onVerified={(reAuthToken) => {
          setReAuthDeleteVisible(false);
          void run(async () => {
            setAction('delete');
            const res = await account.deleteLandlordAccount(reAuthToken);
            clearFirstHouseOnboarding();
            if (res.hanhDong === 'CHUYEN_KHACH_THUE') {
              router.replace('/(app)/(tabs)/trang-chu');
            }
          });
        }}
      />
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: color.white,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
  },
  name: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
  editButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: color.primarySoft,
  },
  pressed: { backgroundColor: '#DBEAFE' },
  phoneText: {
    fontSize: 14,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  roleWrap: {
    marginTop: 2,
  },
});
