// SCR-10
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Body, Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';

interface ReAuthModalProps {
  visible: boolean;
  description?: string;
  onCancel: () => void;
  onVerified: (reAuthToken: string) => void;
}

export function ReAuthModal({ visible, ...props }: ReAuthModalProps) {
  return visible ? <ReAuthPrompt {...props} /> : null;
}

function ReAuthPrompt({
  description = 'Nhập mật khẩu hiện tại để xác nhận thao tác bảo mật này.',
  onCancel,
  onVerified,
}: Omit<ReAuthModalProps, 'visible'>) {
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
    <DialogModal onRequestClose={() => { if (!busy) onCancel(); }}>
      <Text accessibilityRole="header" style={styles.title}>Xác thực mật khẩu</Text>
      {description ? <Body>{description}</Body> : null}
      <TextField label="Mật khẩu hiện tại" autoComplete="current-password" secureTextEntry autoFocus
        value={password} onChangeText={setPassword} editable={!busy} onSubmitEditing={submit} />
      <FormError message={error} />
      <Button title={busy ? 'Đang xác thực…' : 'Xác thực'} disabled={busy} onPress={submit} />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </DialogModal>
  );
}

const { color, font } = theme;
const styles = StyleSheet.create({
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
});
