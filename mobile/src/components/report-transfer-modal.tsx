// SCR-57
import { BILLING_CONFIG } from '@lvtn/shared';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { reportTransferProof } from '@/lib/billing-api';
import { formatVnd, parseNonNegativeInt } from '@/lib/property-api';

export function ReportTransferModal({
  visible,
  maPhieu,
  tenPhong,
  kyThang,
  soConThieu,
  onClose,
  onSaved,
}: {
  visible: boolean;
  maPhieu: number;
  tenPhong: string;
  kyThang: string;
  soConThieu: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const [soTienText, setSoTienText] = useState('');
  const [paths, setPaths] = useState<string[]>([]);
  const [ghiChu, setGhiChu] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      setSoTienText(soConThieu > 0 ? String(soConThieu) : '');
      setPaths([]);
      setGhiChu('');
      setError('');
    }, 0);
    return () => clearTimeout(t);
  }, [soConThieu, visible]);

  async function handleSubmit() {
    setError('');
    const amount = parseNonNegativeInt(soTienText);
    if (amount === null || amount <= 0) {
      setError('Số tiền đã chuyển phải là số nguyên lớn hơn 0 đồng.');
      return;
    }
    if (!paths[0]) {
      setError('Vui lòng đính kèm ảnh chụp biên lai hoặc màn hình chuyển khoản.');
      return;
    }

    setSaving(true);
    try {
      await reportTransferProof(request, maPhieu, {
        soTien: amount,
        hinhAnhChungTu: paths[0],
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
    <Modal visible={visible} transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text style={styles.title}>Báo đã chuyển khoản</Text>
            <Body>
              {tenPhong} · Kỳ {kyThang} · Còn thiếu {formatVnd(soConThieu)}
            </Body>

            <TextField
              label="Số tiền đã chuyển (đồng) *"
              value={soTienText}
              onChangeText={setSoTienText}
              keyboardType="numeric"
              placeholder="Ví dụ: 1500000"
              editable={!saving}
            />

            <ImageAttachmentList
              label="Ảnh chứng từ chuyển khoản *"
              paths={paths}
              folder="thanh-toan"
              maxImages={1}
              editable
              disabled={saving}
              emptyText="Chưa có ảnh chứng từ."
              onChange={setPaths}
            />

            <TextField
              label="Ghi chú cho Chủ trọ"
              value={ghiChu}
              onChangeText={setGhiChu}
              placeholder="Tùy chọn (ví dụ: chuyển từ VCB)"
              autoCapitalize="sentences"
              maxLength={BILLING_CONFIG.GHI_CHU_MAX_LENGTH}
              editable={!saving}
            />

            <FormError message={error} />

            <Button
              title={saving ? 'Đang gửi báo chuyển khoản…' : 'Gửi báo đã chuyển'}
              disabled={saving}
              onPress={() => void handleSubmit()}
            />
            <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.medium,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
});
