import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, theme } from '@/components/auth-ui';

export function ConfirmDialog({ visible, message, confirmTitle, onCancel, onConfirm }: {
  visible: boolean;
  message: string;
  confirmTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent accessibilityLabel={message} onRequestClose={onCancel}>
      <SafeAreaView style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={styles.dialog}>
            <Body>{message}</Body>
            <Button title={confirmTitle} onPress={onConfirm} />
            <Button title="Hủy" secondary onPress={onCancel} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  center: {
    flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: theme.space.large,
  },
  dialog: {
    width: '100%', maxWidth: 440, borderRadius: 12,
    backgroundColor: theme.color.background, padding: theme.space.large, gap: theme.space.medium,
  },
});
