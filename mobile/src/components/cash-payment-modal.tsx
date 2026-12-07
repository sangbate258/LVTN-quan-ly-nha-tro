// SCR-36
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatVnd, recordCashPayment } from '@/lib/billing-api';
import { formatTenPhongDisplay, parseNonNegativeInt } from '@/lib/property-api';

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
  const savingRef = useRef(false);

  async function handleSave() {
    if (savingRef.current || saving) return;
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

    savingRef.current = true;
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
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <DialogModal
      maxWidth={460}
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        Thu tiền mặt
      </Text>
      <Body>
        {formatTenPhongDisplay(tenPhong)} • Kỳ {kyThang} • Còn thiếu: {formatVnd(soConThieu)}
      </Body>

      <TextField
        label="Số tiền thực nhận (đồng)"
        money
        editable={!saving}
        value={soTienText}
        onChangeText={setSoTienText}
        placeholder="Nhập số tiền khách đưa"
      />
      <TextField
        label="Họ tên người trả (không bắt buộc)"
        editable={!saving}
        value={tenNguoiTra}
        onChangeText={setTenNguoiTra}
        autoCapitalize="words"
        maxLength={100}
        placeholder="Ví dụ: Nguyễn Văn A"
      />
      <TextField
        label="Ghi chú (không bắt buộc)"
        editable={!saving}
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
    </DialogModal>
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
  );
}

const { color } = theme;
const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', color: color.text },
});
