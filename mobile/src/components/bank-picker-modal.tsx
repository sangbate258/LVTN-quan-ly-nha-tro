import { VIETQR_BANKS, type VietQrBank } from '@lvtn/shared';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, TextField, theme } from '@/components/auth-ui';

export function BankPickerModal({
  visible,
  selectedBin,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedBin: string;
  onSelect: (bank: VietQrBank) => void;
  onClose: () => void;
}) {
  const [keyword, setKeyword] = useState('');

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return VIETQR_BANKS;
    return VIETQR_BANKS.filter(
      (bank) =>
        bank.shortName.toLowerCase().includes(q) ||
        bank.code.toLowerCase().includes(q) ||
        bank.name.toLowerCase().includes(q) ||
        bank.bin.includes(q),
    );
  }, [keyword]);

  function closeWithReset() {
    setKeyword('');
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={closeWithReset}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.center}>
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>
                Chọn ngân hàng (VietQR)
              </Text>
              <TextField
                label="Tìm tên hoặc mã BIN ngân hàng"
                placeholder="Ví dụ: Vietcombank, MBBank, 970436..."
                value={keyword}
                onChangeText={setKeyword}
              />
              <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
                {filtered.length === 0 ? (
                  <Text style={styles.empty}>Không tìm thấy ngân hàng phù hợp.</Text>
                ) : (
                  filtered.map((bank) => {
                    const selected = bank.bin === selectedBin;
                    return (
                      <Pressable
                        key={bank.bin}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setKeyword('');
                          onSelect(bank);
                        }}
                        style={({ pressed }) => [
                          styles.row,
                          selected && styles.rowSelected,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.rowHeader}>
                          <Text style={styles.shortName}>
                            {bank.shortName} ({bank.code})
                          </Text>
                          <Text style={styles.bin}>BIN {bank.bin}</Text>
                        </View>
                        <Text style={styles.fullName}>{bank.name}</Text>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
              <Button title="Đóng" secondary onPress={closeWithReset} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '86%',
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  list: { flexGrow: 0, maxHeight: 340 },
  listContent: { gap: space.small },
  empty: { fontSize: font.body, color: color.muted, textAlign: 'center', padding: space.medium },
  row: {
    minHeight: touch,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 8,
    backgroundColor: color.white,
    padding: 12,
    gap: 4,
  },
  rowSelected: { borderColor: color.primary, borderWidth: 2 },
  pressed: { backgroundColor: color.disabled },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  shortName: { fontSize: font.body, fontWeight: '700', color: color.text, flex: 1 },
  bin: { fontSize: 13, fontWeight: '700', color: color.primary },
  fullName: { fontSize: 13, color: color.muted },
});
