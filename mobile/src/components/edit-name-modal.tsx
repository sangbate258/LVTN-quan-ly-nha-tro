// SCR-08
import { AUTH_LIMITS } from '@lvtn/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, FormError, TextField, theme } from '@/components/auth-ui';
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
    <Modal transparent onRequestClose={() => { if (!busy) onCancel(); }}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>Sửa họ tên</Text>
              <TextField label="Họ tên" autoCapitalize="words" autoComplete="name" autoFocus
                maxLength={AUTH_LIMITS.HO_TEN_MAX_LENGTH} value={hoTen} onChangeText={setName}
                editable={!busy} onSubmitEditing={save} />
              <FormError message={error} />
              <Button title={busy ? 'Đang lưu…' : 'Lưu'} disabled={busy} onPress={save} />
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
    width: '100%', maxWidth: 440, borderRadius: 12,
    backgroundColor: color.background, padding: space.large, gap: space.medium,
  },
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
});
