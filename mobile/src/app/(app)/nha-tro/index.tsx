// SCR-13
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, Screen, theme } from '@/components/auth-ui';
import {
  Card,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { useNhaTro } from '@/lib/nha-tro-context';

export default function NhaTroListScreen() {
  const router = useRouter();
  const { houses, selectedHouseId, loading, error, refreshHouses, selectHouse } = useNhaTro();

  useFocusEffect(
    useCallback(() => {
      void refreshHouses();
    }, [refreshHouses]),
  );

  return (
    <Screen title="Nhà trọ của tôi" hideTitle>
      <Button title="Thêm nhà trọ" onPress={() => router.push('/nha-tro/them')} />
      {loading && houses.length === 0 ? <LoadingBox label="Đang tải danh sách nhà trọ…" /> : null}
      {error && houses.length === 0 ? (
        <ErrorRetryBox message={error} onRetry={() => void refreshHouses()} />
      ) : null}
      {error && houses.length > 0 ? (
        <>
          <FormError message={error} />
          <Button
            title="Tải lại danh sách nhà trọ"
            secondary
            onPress={() => void refreshHouses()}
          />
        </>
      ) : null}
      {!loading && !error && houses.length === 0 ? (
        <EmptyBox
          title="Chưa có nhà trọ nào"
          description="Nhấn Thêm nhà trọ để bắt đầu thiết lập phòng và dịch vụ."
        />
      ) : null}
      {houses.map((house) => {
        const isCurrent = house.maNhaTro === selectedHouseId;
        return (
          <Card key={house.maNhaTro}>
            <View style={styles.header}>
              <Text style={styles.name}>{house.tenNhaTro}</Text>
              {isCurrent ? (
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
            <Body>{house.diaChi}</Body>
            <Text style={styles.meta}>
              {house.soPhong} phòng · Lập phiếu ngày {house.ngayLapPhieu} · Hạn thanh toán{' '}
              {house.soNgayHanThanhToan} ngày
            </Text>
            <View style={styles.actions}>
              {!isCurrent ? (
                <Button
                  title="Chọn làm nhà trọ đang làm việc"
                  secondary
                  onPress={() => void selectHouse(house.maNhaTro)}
                />
              ) : null}
              <Button
                title="Chỉnh sửa / Xóa"
                secondary
                onPress={() => router.push(`/nha-tro/${house.maNhaTro}`)}
              />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.space.small,
  },
  name: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: theme.color.text,
  },
  meta: {
    fontSize: 14,
    color: theme.color.muted,
  },
  actions: {
    gap: theme.space.small,
    marginTop: 4,
  },
});
