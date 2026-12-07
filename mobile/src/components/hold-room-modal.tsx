// SCR-24
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import {
  formatTenPhongDisplay,
  giuChoPhong,
  updateGhiChuGiuCho,
  type PhongDto,
} from '@/lib/property-api';

export function HoldRoomModal({
  visible,
  mode = 'create',
  maPhong,
  tenPhong,
  initialNote = '',
  onCancel,
  onSaved,
}: {
  visible: boolean;
  mode?: 'create' | 'edit';
  maPhong: number;
  tenPhong: string;
  initialNote?: string;
  onCancel: () => void;
  onSaved: (updated: PhongDto) => void;
}) {
  if (!visible) return null;
  return (
    <HoldRoomPrompt
      key={`${mode}-${maPhong}-${initialNote}`}
      mode={mode}
      maPhong={maPhong}
      tenPhong={tenPhong}
      initialNote={initialNote}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

function HoldRoomPrompt({
  mode,
  maPhong,
  tenPhong,
  initialNote,
  onCancel,
  onSaved,
}: {
  mode: 'create' | 'edit';
  maPhong: number;
  tenPhong: string;
  initialNote: string;
  onCancel: () => void;
  onSaved: (updated: PhongDto) => void;
}) {
  const { request } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [ghiChuGiuCho, setGhiChuGiuCho] = useState(initialNote);
  const isEdit = mode === 'edit';
  const roomDisplay = formatTenPhongDisplay(tenPhong);

  function submit() {
    void run(async () => {
      const clean = ghiChuGiuCho.trim();
      const noteValue = clean.length > 0 ? clean : null;
      const updated = isEdit
        ? await updateGhiChuGiuCho(request, maPhong, noteValue)
        : await giuChoPhong(request, maPhong, noteValue);
      onSaved(updated);
    });
  }

  return (
    <DialogModal onRequestClose={() => { if (!busy) onCancel(); }}>
      <Text accessibilityRole="header" style={styles.title}>
        {isEdit ? `Sửa ghi chú giữ chỗ · ${roomDisplay}` : `Đánh dấu giữ chỗ · ${roomDisplay}`}
      </Text>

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
        title={busy ? 'Đang lưu…' : isEdit ? 'Lưu ghi chú' : 'Xác nhận giữ chỗ'}
        disabled={busy}
        onPress={submit}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </DialogModal>
  );
}

const { color } = theme;
const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', color: color.text },
});
