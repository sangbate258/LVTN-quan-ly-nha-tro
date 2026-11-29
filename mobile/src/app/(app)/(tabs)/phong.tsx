// SCR-20
import { TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  PHONG_STATUS_META,
  formatVnd,
  listPhong,
  type PhongListResponse,
} from '@/lib/property-api';

export default function RoomsScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, houses, loading: houseLoading } = useNhaTro();

  const [trangThaiFilter, setTrangThaiFilter] = useState<TrangThaiPhong | undefined>(undefined);
  const [khuDayFilter, setKhuDayFilter] = useState<string | undefined>(undefined);
  const [tuKhoa, setTuKhoa] = useState('');

  const [data, setData] = useState<PhongListResponse | null>(null);
  const [loadedHouseId, setLoadedHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) {
      return { houseId: null, res: null as PhongListResponse | null };
    }
    const res = await listPhong(request, selectedHouseId, {
      trangThai: trangThaiFilter,
      khuDay: khuDayFilter,
      tuKhoa,
    });
    return { houseId: selectedHouseId, res };
  }, [request, selectedHouseId, trangThaiFilter, khuDayFilter, tuKhoa]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchRooms()
        .then(({ houseId, res }) => {
          if (!active) return;
          setData(res);
          setLoadedHouseId(houseId);
          setError('');
        })
        .catch((err) => {
          if (active) setError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms]),
  );

  function retry() {
    setLoading(true);
    setError('');
    void fetchRooms()
      .then(({ houseId, res }) => {
        setData(res);
        setLoadedHouseId(houseId);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function clearFilters() {
    setTrangThaiFilter(undefined);
    setKhuDayFilter(undefined);
    setTuKhoa('');
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Phòng">
        <LoadingBox label="Đang tải nhà trọ…" />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Phòng">
        <EmptyBox
          title="Bạn chưa có nhà trọ nào"
          description="Hãy tạo nhà trọ đầu tiên trước khi thêm và quản lý phòng."
          actionTitle="Tạo nhà trọ đầu tiên"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const currentData = loadedHouseId === selectedHouse.maNhaTro ? data : null;
  const stats = currentData?.thongKeTrangThai;
  const hasFilters = Boolean(trangThaiFilter || khuDayFilter || tuKhoa.trim());

  return (
    <Screen title="Phòng">
      <Body>Nhà trọ đang làm việc: {selectedHouse.tenNhaTro}</Body>
      <Button title="Thêm phòng" onPress={() => router.push('/phong/them')} />

      <TextField
        label="Tìm kiếm theo tên phòng"
        placeholder="Nhập tên phòng..."
        value={tuKhoa}
        onChangeText={setTuKhoa}
      />

      <View style={styles.filterGroup}>
        <Text style={styles.filterLabel}>Lọc theo trạng thái</Text>
        <View style={styles.chips}>
          <Chip
            label={`Tất cả${stats ? ` (${stats.tongSo})` : ''}`}
            selected={trangThaiFilter === undefined}
            onPress={() => setTrangThaiFilter(undefined)}
          />
          {(
            [
              TrangThaiPhong.TRONG,
              TrangThaiPhong.DA_GIU_CHO,
              TrangThaiPhong.DANG_THUE,
              TrangThaiPhong.TAM_NGUNG,
            ] as const
          ).map((status) => (
            <Chip
              key={status}
              label={`${PHONG_STATUS_META[status].label}${stats ? ` (${stats[status]})` : ''}`}
              selected={trangThaiFilter === status}
              onPress={() =>
                setTrangThaiFilter((prev) => (prev === status ? undefined : status))
              }
            />
          ))}
        </View>
      </View>

      {currentData && currentData.khuDayList.length > 0 ? (
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Lọc theo khu / dãy</Text>
          <View style={styles.chips}>
            <Chip
              label="Tất cả khu/dãy"
              selected={khuDayFilter === undefined}
              onPress={() => setKhuDayFilter(undefined)}
            />
            {currentData.khuDayList.map((khu) => (
              <Chip
                key={khu}
                label={khu}
                selected={khuDayFilter === khu}
                onPress={() => setKhuDayFilter((prev) => (prev === khu ? undefined : khu))}
              />
            ))}
          </View>
        </View>
      ) : null}

      {loading && !currentData ? <LoadingBox label="Đang tải danh sách phòng…" /> : null}
      {error && !currentData ? <ErrorRetryBox message={error} onRetry={retry} /> : null}

      {currentData && currentData.danhSach.length === 0 ? (
        hasFilters ? (
          <EmptyBox
            title="Không tìm thấy phòng phù hợp"
            description="Không có phòng nào khớp với điều kiện tìm kiếm hoặc bộ lọc hiện tại."
            actionTitle="Xóa bộ lọc"
            onAction={clearFilters}
          />
        ) : (
          <EmptyBox
            title="Nhà trọ này chưa có phòng nào"
            description="Nhấn Thêm phòng để tạo một phòng hoặc hàng loạt phòng liên tiếp."
          />
        )
      ) : null}

      {currentData?.danhSach.map((room) => (
        <Card key={room.maPhong} onPress={() => router.push(`/phong/${room.maPhong}`)}>
          <View style={styles.cardHeader}>
            <View style={styles.roomTitleWrap}>
              <Text style={styles.roomName}>{room.tenPhong}</Text>
              {room.khuDay ? <Text style={styles.khuDay}>{room.khuDay}</Text> : null}
            </View>
            <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
          </View>
          <Text style={styles.price}>{formatVnd(room.giaThueNiemYet)} / tháng</Text>
          <Text style={styles.meta}>
            Tối đa {room.soNguoiToiDa} người
            {room.dienTich !== null ? ` · ${room.dienTich} m²` : ''}
          </Text>
          {room.trangThai === TrangThaiPhong.DA_GIU_CHO && room.ghiChuGiuCho ? (
            <Text style={styles.holdNote}>Giữ chỗ: {room.ghiChuGiuCho}</Text>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterGroup: { gap: theme.space.small },
  filterLabel: { fontSize: 14, fontWeight: '600', color: theme.color.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.small },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: theme.space.small,
  },
  roomTitleWrap: { flex: 1, gap: 2 },
  roomName: { fontSize: 18, fontWeight: '700', color: theme.color.text },
  khuDay: { fontSize: 14, color: theme.color.muted, fontWeight: '600' },
  price: { fontSize: 16, fontWeight: '700', color: theme.color.primary },
  meta: { fontSize: 14, color: theme.color.muted },
  holdNote: { fontSize: 14, color: '#92400E', fontWeight: '600' },
});
