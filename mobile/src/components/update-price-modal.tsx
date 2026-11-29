// SCR-19
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import {
  formatVnd,
  parseNonNegativeInt,
  updateDonGia,
  type DichVuDto,
} from '@/lib/property-api';

export function UpdatePriceModal({
  service,
  onCancel,
  onSaved,
}: {
  service: DichVuDto | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  if (!service) return null;
  return <UpdatePricePrompt key={service.maDichVu} service={service} onCancel={onCancel} onSaved={onSaved} />;
}

function UpdatePricePrompt({
  service,
  onCancel,
  onSaved,
}: {
  service: DichVuDto;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const { busy, error, run, setError } = useAuthAction();
  const [priceText, setPriceText] = useState(String(service.donGia));

  function handleSave() {
    const parsed = parseNonNegativeInt(priceText);
    if (parsed === null) {
      setError('Đơn giá phải là số nguyên không âm (đồng).');
      return;
    }

    void run(async () => {
      await updateDonGia(request, service.maDichVu, parsed);
      onSaved();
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
                Cập nhật đơn giá
              </Text>
              <Body>
                {service.tenDichVu} ({service.donViTinh}) · Giá hiện tại: {formatVnd(service.donGia)}
              </Body>
              <TextField
                label="Đơn giá mới (đồng)"
                keyboardType="number-pad"
                autoFocus
                value={priceText}
                onChangeText={setPriceText}
                editable={!busy}
                onSubmitEditing={handleSave}
              />
              <Body>
                Đơn giá mới chỉ áp dụng cho các phiếu báo phí được lập sau thời điểm cập nhật; phiếu đã lập giữ nguyên đơn giá cũ.
              </Body>
              <FormError message={error} />
              <Button
                title={busy ? 'Đang lưu…' : 'Lưu đơn giá mới'}
                disabled={busy}
                onPress={handleSave}
              />
              <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space } = theme;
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
  title: { fontSize: font.title, fontWeight: '700', color: color.text },
});
