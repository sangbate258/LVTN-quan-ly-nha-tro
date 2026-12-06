// SCR-26
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormStatus, theme } from '@/components/auth-ui';
import { Card, copyText } from '@/components/property-ui';
import type { KetQuaTaiKhoanKhachThue } from '@/lib/contract-api';

export function TenantAccountsModal({
  visible,
  items,
  roomName,
  doneLabel = 'Hoàn tất & Mở hợp đồng',
  onClose,
}: {
  visible: boolean;
  items: KetQuaTaiKhoanKhachThue[];
  roomName: string;
  doneLabel?: string;
  onClose: () => void;
}) {
  if (!visible || items.length === 0) return null;
  return (
    <TenantAccountsContent
      items={items}
      roomName={roomName}
      doneLabel={doneLabel}
      onClose={onClose}
    />
  );
}

function TenantAccountsContent({
  items,
  roomName,
  doneLabel,
  onClose,
}: {
  items: KetQuaTaiKhoanKhachThue[];
  roomName: string;
  doneLabel: string;
  onClose: () => void;
}) {
  const [copyFeedback, setCopyFeedback] = useState('');

  async function handleCopyAccount(item: Extract<KetQuaTaiKhoanKhachThue, { trangThai: 'TAO_MOI' }>) {
    const shareText =
      `Thông tin đăng nhập ứng dụng Quản lý nhà trọ (${roomName}):\n` +
      `Họ tên: ${item.hoTen}\n` +
      `Số điện thoại: ${item.soDienThoai}\n` +
      `Mật khẩu ban đầu: ${item.matKhauBanDau}\n` +
      `Lưu ý: Lần đăng nhập đầu tiên bạn cần xác minh mã OTP qua SMS.`;

    const status = await copyText(shareText);
    if (status === 'copied') {
      setCopyFeedback(`Đã sao chép thông tin đăng nhập của ${item.hoTen}.`);
    } else if (status === 'shared') {
      setCopyFeedback(`Đã mở bảng chia sẻ cho ${item.hoTen}.`);
    } else {
      setCopyFeedback('Hãy chép tay số điện thoại và mật khẩu ban đầu ở trên để gửi cho khách.');
    }
  }



  return (
    <Modal visible transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.title}>
              Tài khoản Khách thuê
            </Text>
            <Body>
              Hệ thống đã tự động tạo hoặc liên kết tài khoản cho các thành viên có số điện thoại của phòng {roomName}.
            </Body>



            <View style={styles.list}>
              {items.map((item) => (
                <Card key={item.soDienThoai}>
                  <Text style={styles.memberName}>{item.hoTen}</Text>
                  <Text style={styles.phone}>SĐT: {item.soDienThoai}</Text>
                  {item.trangThai === 'TAO_MOI' ? (
                    <View style={styles.newBox}>
                      <Text style={styles.statusNew}>Đã tạo tài khoản Khách thuê mới</Text>
                      <Text selectable style={styles.passwordText}>
                        Mật khẩu ban đầu: {item.matKhauBanDau}
                      </Text>
                      <Button
                        title="Sao chép để chia sẻ"
                        secondary
                        onPress={() => void handleCopyAccount(item)}
                      />
                    </View>
                  ) : (
                    <View style={styles.linkedBox}>
                      <Text style={styles.statusLinked}>Đã liên kết tài khoản sẵn có</Text>
                      <Text style={styles.linkedHint}>
                        Tên tài khoản: {item.taiKhoanHoTen}
                        {item.daCoVaiTroChuTro ? ' (đang có vai trò Chủ trọ, giữ nguyên)' : ''}. Mật khẩu cũ không thay đổi.
                      </Text>
                    </View>
                  )}
                </Card>
              ))}
            </View>

            <FormStatus message={copyFeedback} />
            <Button title={doneLabel} onPress={onClose} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.large },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  list: { gap: space.small },
  memberName: { fontSize: font.body, fontWeight: '700', color: color.text },
  phone: { fontSize: 15, color: color.text },
  newBox: { gap: space.small, marginTop: 4 },
  statusNew: { fontSize: 14, fontWeight: '700', color: color.success },
  passwordText: {
    fontSize: 16,
    fontWeight: '700',
    color: color.primary,
    backgroundColor: color.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  linkedBox: { gap: 4, marginTop: 4 },
  statusLinked: { fontSize: 14, fontWeight: '700', color: color.primary },
  linkedHint: { fontSize: 14, color: color.muted },
});
