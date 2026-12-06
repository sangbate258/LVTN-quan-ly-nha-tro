// SCR-12
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, theme } from '@/components/auth-ui';
import { StatusBadge } from '@/components/property-ui';
import { useNhaTro } from '@/lib/nha-tro-context';

export function HouseSwitcherDrawer({
  visible,
  onClose,
  onManageHouses,
}: {
  visible: boolean;
  onClose: () => void;
  onManageHouses?: () => void;
}) {
  const { houses, selectedHouseId, selectHouse } = useNhaTro();

  function handleSelect(maNhaTro: number) {
    void selectHouse(maNhaTro).then(onClose);
  }

  function openManageHouses() {
    onClose();
    onManageHouses?.();
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.backdropRow}>
          <View accessibilityViewIsModal style={styles.drawer}>
            <Text accessibilityRole="header" style={styles.title}>
              Chọn nhà trọ đang làm việc
            </Text>
            <Body>
              Mọi danh sách phòng, dịch vụ và công nợ sẽ lọc theo nhà trọ bạn chọn.
            </Body>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {houses.map((house) => {
                const active = house.maNhaTro === selectedHouseId;
                return (
                  <Pressable
                    key={house.maNhaTro}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => handleSelect(house.maNhaTro)}
                    style={({ pressed }) => [
                      styles.item,
                      active && styles.itemActive,
                      pressed && styles.itemPressed,
                    ]}
                  >
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemName}>{house.tenNhaTro}</Text>
                      {active ? (
                        <StatusBadge
                          meta={{
                            label: 'Đang làm việc',
                            bg: theme.color.primarySoft,
                            border: theme.color.primaryBorder,
                            text: theme.color.primary,
                          }}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.itemMeta}>{house.diaChi}</Text>
                    <Text style={styles.itemMeta}>
                      {house.soPhong} phòng · Lập phiếu ngày {house.ngayLapPhieu} hằng tháng
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {onManageHouses ? (
              <Button title="Quản lý & thêm nhà trọ" onPress={openManageHouses} />
            ) : null}
            <Button title="Đóng" secondary onPress={onClose} />
          </View>
          <Pressable
            accessibilityLabel="Đóng bộ chọn nhà trọ"
            style={styles.backdrop}
            onPress={onClose}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space, touch, shadow } = theme;
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdropRow: {
    flex: 1,
    flexDirection: 'row',
  },
  drawer: {
    width: '86%',
    maxWidth: 380,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    borderRightWidth: 1,
    borderRightColor: color.border,
    ...shadow.modal,
  },
  backdrop: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: color.text,
  },
  list: {
    flexGrow: 0,
    maxHeight: 380,
  },
  listContent: {
    gap: space.small,
  },
  item: {
    minHeight: touch,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 14,
    backgroundColor: color.surface,
    padding: 14,
    gap: 4,
  },
  itemActive: {
    borderColor: color.primary,
    borderWidth: 1.5,
    backgroundColor: color.primarySoft,
  },
  itemPressed: {
    backgroundColor: color.surfaceMuted,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  itemName: {
    flex: 1,
    fontSize: font.body,
    fontWeight: '700',
    color: color.text,
  },
  itemMeta: {
    fontSize: font.label,
    color: color.subtle,
  },
});
