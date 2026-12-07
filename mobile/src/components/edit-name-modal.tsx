// SCR-08
import { AUTH_LIMITS } from '@lvtn/shared';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

export function EditNameModal({ initialName, onCancel, onSaved }: {
  initialName: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { account } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [hoTen, setName] = useState(initialName);

  function save() {
    void run(async () => {
      await account.updateProfile(hoTen);
      onSaved();
    });
  }

  return (
    <DialogModal onRequestClose={() => { if (!busy) onCancel(); }}>
      <Text accessibilityRole="header" style={styles.title}>Sửa họ tên</Text>
      <TextField label="Họ tên" autoCapitalize="words" autoComplete="name" autoFocus
        maxLength={AUTH_LIMITS.HO_TEN_MAX_LENGTH} value={hoTen} onChangeText={setName}
        editable={!busy} onSubmitEditing={save} />
      <FormError message={error} />
      <Button title={busy ? 'Đang lưu…' : 'Lưu'} disabled={busy} onPress={save} />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </DialogModal>
  );
}

const { color, font } = theme;
const styles = StyleSheet.create({
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
});
