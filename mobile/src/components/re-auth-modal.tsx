// SCR-10
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, FormError, TextField, theme } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

interface ReAuthModalProps {
  visible: boolean;
  onCancel: () => void;
  onVerified: (reAuthToken: string) => void;
}

export function ReAuthModal({ visible, ...props }: ReAuthModalProps) {
  return visible ? <ReAuthPrompt {...props} /> : null;
}

function ReAuthPrompt({ onCancel, onVerified }: Omit<ReAuthModalProps, 'visible'>) {
  const { account } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [password, setPassword] = useState('');

  function submit() {
    void run(async () => {
      const { reAuthToken } = await account.reAuth(password);
      setPassword('');
      onVerified(reAuthToken);
    });
  }

  return (
    <Modal transparent onRequestClose={() => { if (!busy) onCancel(); }}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>Xác thực mật khẩu</Text>
              <TextField label="Mật khẩu hiện tại" autoComplete="current-password" secureTextEntry autoFocus
                value={password} onChangeText={setPassword} editable={!busy} onSubmitEditing={submit} />
              <FormError message={error} />
              <Button title={busy ? 'Đang xác thực…' : 'Xác thực'} disabled={busy} onPress={submit} />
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
