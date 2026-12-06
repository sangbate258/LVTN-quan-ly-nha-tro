// SCR-49
import { LoaiKhoanThuChi, OPERATIONS_CONFIG } from '@lvtn/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, FormError, TextField, theme } from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { Chip } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateVi, parseDateViToIso, todayIsoLocal } from '@/lib/contract-api';
import {
  createThuChi,
  type KhoanThuChiDto,
  updateThuChi,
} from '@/lib/operations-api';
import { parseNonNegativeInt } from '@/lib/property-api';

function AddThuChiContent({
  maNhaTro,
  editingItem,
  onClose,
  onSaved,
}: {
  maNhaTro: number;
  editingItem: KhoanThuChiDto | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const [loai, setLoai] = useState<LoaiKhoanThuChi>(
    editingItem ? editingItem.loai : LoaiKhoanThuChi.CHI,
  );
  const [noiDung, setNoiDung] = useState(editingItem ? editingItem.noiDung : '');
  const [soTienText, setSoTienText] = useState(
    editingItem ? String(editingItem.soTien) : '',
  );
  const [ngayText, setNgayText] = useState(
    editingItem ? formatDateVi(editingItem.ngayPhatSinh) : formatDateVi(todayIsoLocal()),
  );
  const [ghiChu, setGhiChu] = useState(editingItem?.ghiChu ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    if (saving) return;
    setError('');
    const trimmedNoiDung = noiDung.trim();
    if (!trimmedNoiDung) {
      setError('Vui lòng nhập nội dung khoản thu chi.');
      return;
    }
    const amount = parseNonNegativeInt(soTienText);
    if (amount === null || amount <= 0) {
      setError('Số tiền phải là số nguyên lớn hơn 0 đồng.');
      return;
    }
    const isoDate = parseDateViToIso(ngayText);
    if (!isoDate) {
      setError('Vui lòng nhập ngày phát sinh hợp lệ (VD: 30/11/2026).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        loai,
        noiDung: trimmedNoiDung,
        soTien: amount,
        ngayPhatSinh: isoDate,
        ghiChu: ghiChu.trim() || null,
      };
      if (editingItem) {
        await updateThuChi(request, editingItem.maKhoanThuChi, payload);
      } else {
        await createThuChi(request, maNhaTro, payload);
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible
      transparent
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.modalTitle}>
                {editingItem ? 'Sửa khoản thu / chi' : 'Thêm khoản thu / chi khác'}
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Loại khoản</Text>
                <View style={styles.chipRow}>
                  <Chip
                    label="Khoản thu"
                    selected={loai === LoaiKhoanThuChi.THU}
                    disabled={saving}
                    onPress={() => setLoai(LoaiKhoanThuChi.THU)}
                  />
                  <Chip
                    label="Khoản chi"
                    selected={loai === LoaiKhoanThuChi.CHI}
                    disabled={saving}
                    onPress={() => setLoai(LoaiKhoanThuChi.CHI)}
                  />
                </View>
              </View>

              <TextField
                label="Nội dung *"
                value={noiDung}
                onChangeText={setNoiDung}
                placeholder="Ví dụ: Mua bóng đèn, bán phế liệu…"
                autoCapitalize="sentences"
                maxLength={OPERATIONS_CONFIG.THU_CHI_NOI_DUNG_MAX_LENGTH}
                editable={!saving}
              />

              <TextField
                label="Số tiền (đồng) *"
                money
                value={soTienText}
                onChangeText={setSoTienText}
                placeholder="Ví dụ: 150.000"
                editable={!saving}
              />

              <DateInput
                label="Ngày phát sinh (DD/MM/YYYY) *"
                value={ngayText}
                onChangeText={setNgayText}
                editable={!saving}
              />

              <TextField
                label="Ghi chú"
                value={ghiChu}
                onChangeText={setGhiChu}
                placeholder="Tùy chọn"
                autoCapitalize="sentences"
                maxLength={OPERATIONS_CONFIG.THU_CHI_GHI_CHU_MAX_LENGTH}
                editable={!saving}
              />

              <FormError message={error} />

              <Button
                title={saving ? 'Đang lưu…' : editingItem ? 'Lưu thay đổi' : 'Lưu khoản thu chi'}
                disabled={saving}
                onPress={() => void handleSave()}
              />
              <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function AddThuChiModal({
  visible,
  maNhaTro,
  editingItem,
  onClose,
  onSaved,
}: {
  visible: boolean;
  maNhaTro: number;
  editingItem: KhoanThuChiDto | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!visible) return null;
  return (
    <AddThuChiContent
      key={`${maNhaTro}-${editingItem?.maKhoanThuChi ?? 'new'}`}
      maNhaTro={maNhaTro}
      editingItem={editingItem}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  fill: { flex: 1 },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
  fieldGroup: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
});
