import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, DialogModal, theme } from '@/components/auth-ui';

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
    <DialogModal
      visible={visible}
      maxWidth={420}
      avoidKeyboard={false}
      accessibilityLabel={message}
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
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
    </DialogModal>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: theme.color.text,
  },
  actions: {
    gap: theme.space.small,
  },
});
