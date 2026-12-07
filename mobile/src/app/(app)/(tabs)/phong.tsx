// SCR-20
import { TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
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
  formatTenPhongDisplay,
  formatVnd,
  listPhong,
  type PhongListResponse,
} from '@/lib/property-api';

export default function RoomsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ trangThai?: string }>();
  const { request } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    houses = [],
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

  const rawParamTrangThai = typeof params.trangThai === 'string' ? params.trangThai : '';
  const matchedParamTrangThai = Object.values(TrangThaiPhong).find(
    (v) => v === rawParamTrangThai,
  );

  const [filterState, setFilterState] = useState<{
    houseId: number | null;
    paramKey: string;
    trangThai: TrangThaiPhong | undefined;
    khuDay: string | undefined;
    tuKhoa: string;
  }>({
    houseId: selectedHouseId,
    paramKey: rawParamTrangThai,
    trangThai: matchedParamTrangThai,
    khuDay: undefined,
    tuKhoa: '',
  });

  const isSameFilterHouse = filterState.houseId === selectedHouseId;
  const trangThaiFilter =
    isSameFilterHouse && filterState.paramKey === rawParamTrangThai
      ? filterState.trangThai
      : matchedParamTrangThai;
  const khuDayFilter = isSameFilterHouse ? filterState.khuDay : undefined;
  const tuKhoa = isSameFilterHouse ? filterState.tuKhoa : '';

  const [debouncedTuKhoa, setDebouncedTuKhoa] = useState('');

  const [dataState, setDataState] = useState<{
    houseId: number | null;
    res: PhongListResponse | null;
  }>({ houseId: null, res: null });
  const [settledHouseId, setSettledHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTuKhoa(tuKhoa), 300);
    return () => clearTimeout(timer);
  }, [tuKhoa]);

  const effectiveTuKhoa = tuKhoa === '' ? '' : debouncedTuKhoa;

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) {
      return { houseId: null, res: null as PhongListResponse | null };
    }
    const res = await listPhong(request, selectedHouseId, {
      trangThai: trangThaiFilter,
      khuDay: khuDayFilter,
      tuKhoa: effectiveTuKhoa,
    });
    return { houseId: selectedHouseId, res };
  }, [request, selectedHouseId, trangThaiFilter, khuDayFilter, effectiveTuKhoa]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const reqId = ++reqIdRef.current;
      setLoading(true);
      setError('');
      void fetchRooms()
        .then(({ houseId, res }) => {
          if (!active || reqId !== reqIdRef.current) return;
          setDataState({ houseId, res });
          setSettledHouseId(houseId);
          setError('');
          if (res && khuDayFilter && !res.khuDayList.includes(khuDayFilter)) {
            setFilterState((prev) => ({ ...prev, houseId, khuDay: undefined }));
          }
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setSettledHouseId(selectedHouseId);
          setError(errorMessage(err));
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms, khuDayFilter, selectedHouseId]),
  );

  function retry() {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    void fetchRooms()
      .then(({ houseId, res }) => {
        if (reqId !== reqIdRef.current) return;
        setDataState({ houseId, res });
        setSettledHouseId(houseId);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setSettledHouseId(selectedHouseId);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }

  function clearFilters() {
    if (params.trangThai !== undefined) {
      router.setParams({ trangThai: undefined });
    }
    setFilterState({
      houseId: selectedHouseId,
      paramKey: '',
      trangThai: undefined,
      khuDay: undefined,
      tuKhoa: '',
    });
    setDebouncedTuKhoa('');
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Phòng" inTab>
        <LoadingBox label="Đang tải nhà trọ…" />
      </Screen>
    );
  }

  if (houseError && !selectedHouse) {
    return (
      <Screen title="Phòng" inTab>
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Phòng" inTab>
        <EmptyBox
          title="Bạn chưa có nhà trọ nào"
          description="Hãy tạo nhà trọ đầu tiên trước khi thêm và quản lý phòng."
          actionTitle="Tạo nhà trọ đầu tiên"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const isPendingHouse = settledHouseId !== selectedHouse.maNhaTro;
  const currentData = dataState.houseId === selectedHouse.maNhaTro ? dataState.res : null;
  const visibleError = isPendingHouse ? '' : error;
  const stats = currentData?.thongKeTrangThai;
  const hasFilters = Boolean(trangThaiFilter || khuDayFilter || tuKhoa.trim());

  return (
    <Screen title="Phòng" inTab>
      <View style={styles.topRow}>
        <View style={styles.topTextWrap}>
          {stats ? (
            <Text style={styles.houseCount}>
              {stats.tongSo} phòng · {stats.DANG_THUE} đang thuê · {stats.TRONG} trống
            </Text>
          ) : null}
        </View>
        <Button title="Thêm phòng" compact onPress={() => router.push('/phong/them')} />
      </View>

      {houseError ? (
        <View style={{ gap: 8 }}>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            variant="secondary"
            compact
            onPress={() => void refreshHouses?.()}
          />
        </View>
      ) : null}

      {(stats?.tongSo ?? 0) > 0 || hasFilters ? (
        <Card>
          <TextField
            label="Tìm kiếm theo tên phòng"
            placeholder="Nhập tên phòng (ví dụ: P101)..."
            value={tuKhoa}
            onChangeText={(text) =>
              setFilterState({
                houseId: selectedHouseId,
                paramKey: rawParamTrangThai,
                trangThai: trangThaiFilter,
                khuDay: khuDayFilter,
                tuKhoa: text,
              })
            }
          />

          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Lọc theo trạng thái</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label={`Tất cả${stats ? ` (${stats.tongSo})` : ''}`}
                selected={trangThaiFilter === undefined}
                onPress={() => {
                  if (params.trangThai !== undefined) {
                    router.setParams({ trangThai: undefined });
                  }
                  setFilterState({
                    houseId: selectedHouseId,
                    paramKey: '',
                    trangThai: undefined,
                    khuDay: khuDayFilter,
                    tuKhoa,
                  });
                }}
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
                  onPress={() => {
                    if (params.trangThai !== undefined) {
                      router.setParams({ trangThai: undefined });
                    }
                    setFilterState({
                      houseId: selectedHouseId,
                      paramKey: '',
                      trangThai: trangThaiFilter === status ? undefined : status,
                      khuDay: khuDayFilter,
                      tuKhoa,
                    });
                  }}
                />
              ))}
            </ScrollView>
          </View>

          {currentData && currentData.khuDayList.length > 0 ? (
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Lọc theo khu / dãy</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterScrollRow}
              >
                <Chip
                  label="Tất cả khu/dãy"
                  selected={khuDayFilter === undefined}
                  onPress={() =>
                    setFilterState({
                      houseId: selectedHouseId,
                      paramKey: rawParamTrangThai,
                      trangThai: trangThaiFilter,
                      khuDay: undefined,
                      tuKhoa,
                    })
                  }
                />
                {currentData.khuDayList.map((khu) => (
                  <Chip
                    key={khu}
                    label={khu}
                    selected={khuDayFilter === khu}
                    onPress={() =>
                      setFilterState({
                        houseId: selectedHouseId,
                        paramKey: rawParamTrangThai,
                        trangThai: trangThaiFilter,
                        khuDay: khuDayFilter === khu ? undefined : khu,
                        tuKhoa,
                      })
                    }
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </Card>
      ) : null}

      {(loading || isPendingHouse) && !currentData && !visibleError ? (
        <LoadingBox label="Đang tải danh sách phòng…" />
      ) : null}
      {visibleError && !currentData ? (
        <ErrorRetryBox message={visibleError} onRetry={retry} />
      ) : null}
      {visibleError && currentData ? <FormError message={visibleError} /> : null}

      {currentData && currentData.danhSach.length === 0 ? (
        hasFilters ? (
          <EmptyBox
            icon={{ ios: 'building.2', android: 'apartment' }}
            title="Không tìm thấy phòng phù hợp"
            description="Không có phòng nào khớp với điều kiện tìm kiếm hoặc bộ lọc hiện tại."
            actionTitle="Xóa bộ lọc"
            onAction={clearFilters}
          />
        ) : (
          <EmptyBox
            icon={{ ios: 'building.2', android: 'apartment' }}
            title="Nhà trọ này chưa có phòng nào"
            description="Nhấn Thêm phòng để tạo một phòng hoặc hàng loạt phòng liên tiếp."
          />
        )
      ) : null}

      {currentData?.danhSach.map((room) => (
        <Card key={room.maPhong} onPress={() => router.push(`/phong/${room.maPhong}`)}>
          <View style={styles.cardHeader}>
            <View style={styles.roomTitleWrap}>
              <Text style={styles.roomName}>{formatTenPhongDisplay(room.tenPhong)}</Text>
              {room.khuDay ? <Text style={styles.khuDay}>{room.khuDay}</Text> : null}
            </View>
            <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
          </View>
          <View style={styles.roomFooter}>
            <Text style={styles.price}>{formatVnd(room.giaThueNiemYet)} / tháng</Text>
            <Text style={styles.meta}>
              Tối đa {room.soNguoiToiDa} người
              {room.dienTich !== null ? ` · ${room.dienTich} m²` : ''}
            </Text>
          </View>
          {room.trangThai === TrangThaiPhong.DA_GIU_CHO && room.ghiChuGiuCho ? (
            <View style={styles.holdPill}>
              <Text style={styles.holdNote}>Giữ chỗ: {room.ghiChuGiuCho}</Text>
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  topTextWrap: {
    flex: 1,
    gap: 2,
  },
  houseCount: {
    fontSize: 13,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  filterGroup: { gap: space.small },
  filterLabel: { fontSize: 13, fontWeight: '600', color: color.secondaryText },
  filterScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  roomTitleWrap: { flex: 1, gap: 2 },
  roomName: { fontSize: 18, fontWeight: '700', color: color.text },
  khuDay: { fontSize: 13, color: color.subtle, fontWeight: '600' },
  roomFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.small,
  },
  price: {
    fontSize: 17,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    fontSize: 13,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  holdPill: {
    backgroundColor: color.warningSoft,
    borderWidth: 1,
    borderColor: color.warningBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  holdNote: { fontSize: 13, color: color.warning, fontWeight: '600' },
});
