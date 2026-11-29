// SCR-36
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Body,
  Button,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatVnd, recordCashPayment } from '@/lib/billing-api';
import { parseNonNegativeInt } from '@/lib/property-api';

function CashPaymentContent({
  maPhieu,
  tenPhong,
  kyThang,
  soConThieu,
  defaultPayerName,
  onClose,
  onSaved,
}: {
  maPhieu: number;
  tenPhong: string;
  kyThang: string;
  soConThieu: number;
  defaultPayerName: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const [soTienText, setSoTienText] = useState(String(soConThieu));
  const [tenNguoiTra, setTenNguoiTra] = useState(defaultPayerName ?? '');
  const [ghiChu, setGhiChu] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    const amount = parseNonNegativeInt(soTienText);
    if (amount === null || amount <= 0) {
      setError('Số tiền thu phải lớn hơn 0 đồng.');
      return;
    }
    if (amount > soConThieu) {
      setError(`Số tiền mặt không được vượt quá số còn thiếu (${formatVnd(soConThieu)}).`);
      return;
    }

    setSaving(true);
    try {
      await recordCashPayment(request, maPhieu, {
        soTien: amount,
        tenNguoiTra: tenNguoiTra.trim() || null,
        ghiChu: ghiChu.trim() || null,
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            Thu tiền mặt
          </Text>
          <Body>
            {tenPhong} • Kỳ {kyThang} • Còn thiếu: {formatVnd(soConThieu)}
          </Body>

          <TextField
            label="Số tiền thực nhận (đồng)"
            value={soTienText}
            onChangeText={setSoTienText}
            keyboardType="number-pad"
            placeholder="Nhập số tiền khách đưa"
          />
          <TextField
            label="Họ tên người trả (không bắt buộc)"
            value={tenNguoiTra}
            onChangeText={setTenNguoiTra}
            autoCapitalize="words"
            maxLength={100}
            placeholder="Ví dụ: Nguyễn Văn A"
          />
          <TextField
            label="Ghi chú (không bắt buộc)"
            value={ghiChu}
            onChangeText={setGhiChu}
            autoCapitalize="sentences"
            maxLength={255}
            placeholder="Ví dụ: Thu trực tiếp tại phòng"
          />

          <FormError message={error} />

          <Button
            title={saving ? 'Đang ghi nhận…' : 'Xác nhận đã thu'}
            disabled={saving}
            onPress={handleSave}
          />
          <Button title="Hủy" secondary disabled={saving} onPress={onClose} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function CashPaymentModal({
  visible,
  maPhieu,
  tenPhong,
  kyThang,
  soConThieu,
  defaultPayerName,
  onClose,
  onSaved,
}: {
  visible: boolean;
  maPhieu: number | null;
  tenPhong: string;
  kyThang: string;
  soConThieu: number;
  defaultPayerName?: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!visible || maPhieu === null) return null;
  return (
    <Modal visible transparent onRequestClose={onClose}>
      <CashPaymentContent
        key={`${maPhieu}-${soConThieu}`}
        maPhieu={maPhieu}
        tenPhong={tenPhong}
        kyThang={kyThang}
        soConThieu={soConThieu}
        defaultPayerName={defaultPayerName ?? null}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.large },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.medium,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
});
