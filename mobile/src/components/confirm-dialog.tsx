import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, theme } from '@/components/auth-ui';

export function ConfirmDialog({
  visible,
  title = 'Xác nhận',
  message,
  confirmTitle,
  extraAction,
  busy = false,
  destructive = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title?: string;
  message: string;
  confirmTitle: string;
  extraAction?: { title: string; onPress: () => void };
  busy?: boolean;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      accessibilityLabel={message}
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <SafeAreaView style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Body>{message}</Body>
            <View style={styles.actions}>
              <Button
                title={confirmTitle}
                variant={destructive ? 'danger' : 'primary'}
                disabled={busy}
                onPress={onConfirm}
              />
              {extraAction ? (
                <Button
                  title={extraAction.title}
                  variant="soft"
                  disabled={busy}
                  onPress={extraAction.onPress}
                />
              ) : null}
              <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.color.surface,
    padding: theme.space.large,
    gap: theme.space.medium,
    ...theme.shadow.modal,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: theme.color.text,
  },
  actions: {
    gap: theme.space.small,
  },
});
