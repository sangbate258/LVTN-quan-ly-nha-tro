import { VIETQR_BANKS, type VietQrBank } from '@lvtn/shared';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, DialogModal, TextField, theme } from '@/components/auth-ui';

function bankMatchRank(bank: VietQrBank, q: string): number {
  const code = bank.code.toLowerCase();
  const short = bank.shortName.toLowerCase();
  if (code === q || short === q || bank.bin === q) return 0;
  if (code.startsWith(q) || short.startsWith(q) || bank.bin.startsWith(q)) return 1;
  if (code.includes(q) || short.includes(q) || bank.bin.includes(q)) return 2;
  if (bank.name.toLowerCase().includes(q)) return 3;
  return -1;
}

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
    return VIETQR_BANKS.map((bank) => ({ bank, rank: bankMatchRank(bank, q) }))
      .filter((entry) => entry.rank >= 0)
      .sort((a, b) => a.rank - b.rank)
      .map((entry) => entry.bank);
  }, [keyword]);

  function closeWithReset() {
    setKeyword('');
    onClose();
  }

  return (
    <DialogModal
      visible={visible}
      maxWidth={460}
      scrollable={false}
      avoidKeyboard
      fixedLayout
      onRequestClose={closeWithReset}
    >
      <Text accessibilityRole="header" style={styles.title}>
        Chọn ngân hàng (VietQR)
      </Text>
      <TextField
        label="Tìm tên ngân hàng"
        placeholder="Ví dụ: Vietcombank, MBBank, VCB..."
        value={keyword}
        onChangeText={setKeyword}
      />
      <FlatList
        data={filtered}
        keyExtractor={(bank) => bank.bin}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={<Text style={styles.empty}>Không tìm thấy ngân hàng phù hợp.</Text>}
        renderItem={({ item: bank }) => {
          const selected = bank.bin === selectedBin;
          return (
            <Pressable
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
              </View>
              <Text style={styles.fullName}>{bank.name}</Text>
            </Pressable>
          );
        }}
      />
      <Button title="Đóng" secondary onPress={closeWithReset} />
    </DialogModal>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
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
  fullName: { fontSize: 13, color: color.muted },
});
