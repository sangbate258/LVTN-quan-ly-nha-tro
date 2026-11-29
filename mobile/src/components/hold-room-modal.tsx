// SCR-24
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
import { InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { giuChoPhong, type PhongDto } from '@/lib/property-api';

export function HoldRoomModal({
  visible,
  maPhong,
  tenPhong,
  onCancel,
  onSaved,
}: {
  visible: boolean;
  maPhong: number;
  tenPhong: string;
  onCancel: () => void;
  onSaved: (updated: PhongDto) => void;
}) {
  if (!visible) return null;
  return (
    <HoldRoomPrompt
      maPhong={maPhong}
      tenPhong={tenPhong}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

function HoldRoomPrompt({
  maPhong,
  tenPhong,
  onCancel,
  onSaved,
}: {
  maPhong: number;
  tenPhong: string;
  onCancel: () => void;
  onSaved: (updated: PhongDto) => void;
}) {
  const { request } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [ghiChuGiuCho, setGhiChuGiuCho] = useState('');

  function submit() {
    void run(async () => {
      const clean = ghiChuGiuCho.trim();
      const updated = await giuChoPhong(request, maPhong, clean.length > 0 ? clean : null);
      onSaved(updated);
    });
  }

  return (
    <Modal visible transparent onRequestClose={() => { if (!busy) onCancel(); }}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>
                Đánh dấu giữ chỗ · {tenPhong}
              </Text>
              <Body>
                Ghi chú giữ chỗ được lưu tách biệt với ghi chú đặc điểm của phòng và sẽ tự xóa khi bỏ giữ chỗ hoặc lập hợp đồng.
              </Body>
              <TextField
                label="Ghi chú giữ chỗ"
                autoCapitalize="sentences"
                autoFocus
                maxLength={255}
                placeholder="Ví dụ: Anh Nam - 0901234567, hẹn 05/12 nhận phòng"
                value={ghiChuGiuCho}
                onChangeText={setGhiChuGiuCho}
                editable={!busy}
                onSubmitEditing={submit}
              />
              <InfoBanner message="Ứng dụng không lưu tiền giữ chỗ; việc nhận và hoàn tiền giữ chỗ do hai bên tự thỏa thuận ngoài ứng dụng." />
              <FormError message={error} />
              <Button
                title={busy ? 'Đang lưu…' : 'Xác nhận giữ chỗ'}
                disabled={busy}
                onPress={submit}
              />
              <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  fill: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.large },
  dialog: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.medium,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
});
