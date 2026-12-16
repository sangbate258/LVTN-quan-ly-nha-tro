// SCR-23
import { TrangThaiPhong, collapseSpaces, normalizeCompareText } from '@lvtn/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { Chip, ErrorRetryBox, InfoBanner, LoadingBox } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import {
  DEFAULT_KHU_DAY_SUGGESTIONS,
  getPhongDetail,
  listPhong,
  parseNonNegativeInt,
  parsePositiveDecimal,
  parseStrictNonNegativeInt,
  updatePhong,
  type PhongDetailDto,
} from '@/lib/property-api';

export default function EditPhongScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhong: string }>();
  const maPhong = Number(params.maPhong);
  const { request } = useAuth();

  const [room, setRoom] = useState<PhongDetailDto | null>(null);
  const [existingKhuDays, setExistingKhuDays] = useState<string[]>([]);
  const [existingRoomNames, setExistingRoomNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;

  const fetchDetail = useCallback(async () => {
    const detail = await getPhongDetail(request, maPhong);
    const roomsRes = await listPhong(request, detail.maNhaTro).catch(() => null);
    return {
      detail,
      khuDayList: roomsRes?.khuDayList ?? [],
      roomNames: (roomsRes?.danhSach ?? [])
        .filter((r) => r.maPhong !== detail.maPhong)
        .map((r) => r.tenPhong),
    };
  }, [request, maPhong]);

  useEffect(() => {
    if (invalidId) return;
    let active = true;
    void fetchDetail()
      .then((res) => {
        if (!active) return;
        setRoom(res.detail);
        setExistingKhuDays(res.khuDayList);
        setExistingRoomNames(res.roomNames);
        setLoadError('');
      })
      .catch((err) => {
        if (active) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDetail, invalidId]);

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    void fetchDetail()
      .then((res) => {
        setRoom(res.detail);
        setExistingKhuDays(res.khuDayList);
        setExistingRoomNames(res.roomNames);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Chỉnh sửa phòng" hideTitle>
        <FormError message="Mã phòng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Chỉnh sửa phòng" hideTitle>
        <LoadingBox label="Đang tải thông tin phòng…" />
      </Screen>
    );
  }

  if (loadError || !room) {
    return (
      <Screen title="Chỉnh sửa phòng" hideTitle>
        <ErrorRetryBox
          message={loadError || 'Không tìm thấy phòng.'}
          onRetry={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Chỉnh sửa phòng" hideTitle>
      <EditPhongForm
        key={room.maPhong}
        room={room}
        existingKhuDays={existingKhuDays}
        existingRoomNames={existingRoomNames}
        onCancel={() => safeBack(router, `/phong/${maPhong}`)}
        onSaved={() => safeBack(router, `/phong/${maPhong}`)}
      />
    </Screen>
  );
}

function EditPhongForm({
  room,
  existingKhuDays,
  existingRoomNames,
  onCancel,
  onSaved,
}: {
  room: PhongDetailDto;
  existingKhuDays: string[];
  existingRoomNames: string[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const { busy, error: serverError, run } = useAuthAction();

  const [tenPhong, setTenPhong] = useState(room.tenPhong);
  const [khuDay, setKhuDay] = useState(room.khuDay ?? '');
  const [dienTichText, setDienTichText] = useState(
    room.dienTich !== null ? String(room.dienTich) : '',
  );
  const [soNguoiText, setSoNguoiText] = useState(String(room.soNguoiToiDa));
  const [giaThueText, setGiaThueText] = useState(String(room.giaThueNiemYet));
  const [ghiChu, setGhiChu] = useState(room.ghiChu ?? '');
  const [localError, setLocalError] = useState('');

  function handleSave() {
    const trimmedName = collapseSpaces(tenPhong);
    if (!trimmedName) {
      setLocalError('Tên phòng không được để trống.');
      return;
    }

    const dupRoom = existingRoomNames.find(
      (n) => normalizeCompareText(n) === normalizeCompareText(trimmedName),
    );
    if (dupRoom) {
      setLocalError(`Tên phòng "${dupRoom}" đã tồn tại trong nhà trọ.`);
      return;
    }

    const trimmedKhuDay = collapseSpaces(khuDay);
    if (!trimmedKhuDay) {
      setLocalError('Vui lòng nhập khu hoặc dãy.');
      return;
    }

    const soNguoiToiDa = parseStrictNonNegativeInt(soNguoiText);
    if (soNguoiToiDa === null || soNguoiToiDa < 1) {
      setLocalError('Số người ở tối đa phải là số nguyên từ 1 trở lên.');
      return;
    }

    const giaThueNiemYet = parseNonNegativeInt(giaThueText);
    if (giaThueNiemYet === null) {
      setLocalError('Giá thuê niêm yết phải là số nguyên không âm (đồng).');
      return;
    }

    let dienTich: number | null = null;
    if (dienTichText.trim().length > 0) {
      dienTich = parsePositiveDecimal(dienTichText);
      if (dienTich === null || dienTich > 9999.99) {
        setLocalError('Diện tích phải là số dương tối đa 9999.99 m² (tối đa 2 chữ số thập phân).');
        return;
      }
    }

    setLocalError('');
    void run(async () => {
      await updatePhong(request, room.maPhong, {
        tenPhong: trimmedName,
        khuDay: trimmedKhuDay,
        dienTich,
        soNguoiToiDa,
        giaThueNiemYet,
        ghiChu: ghiChu.trim() || null,
      });
      onSaved();
    });
  }

  return (
    <View style={{ gap: 16 }}>
      {room.trangThai === TrangThaiPhong.DANG_THUE ? (
        <InfoBanner message="Phòng đang có hợp đồng hiệu lực. Giá thuê niêm yết mới chỉ áp dụng cho hợp đồng sau, không làm thay đổi giá thuê trong hợp đồng hiện tại." />
      ) : null}
      <TextField
        label="Tên phòng"
        autoCapitalize="words"
        maxLength={50}
        value={tenPhong}
        onChangeText={setTenPhong}
        editable={!busy}
      />
      <TextField
        label="Khu hoặc dãy *"
        autoCapitalize="words"
        maxLength={50}
        placeholder="Ví dụ: Dãy 1, Tầng 1, Khu A"
        value={khuDay}
        onChangeText={(val) => {
          setKhuDay(val);
          if (localError) setLocalError('');
        }}
        editable={!busy}
      />
      <View style={styles.chipSection}>
        <Text style={styles.chipCaption}>
          {existingKhuDays.length > 0 ? 'Chọn nhanh khu / dãy đã có:' : 'Gợi ý nhanh:'}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(existingKhuDays.length > 0 ? existingKhuDays : DEFAULT_KHU_DAY_SUGGESTIONS).map(
            (item) => (
              <Chip
                key={item}
                label={item}
                selected={khuDay.trim() === item}
                disabled={busy}
                onPress={() => {
                  setKhuDay(item);
                  if (localError) setLocalError('');
                }}
              />
            ),
          )}
        </ScrollView>
      </View>
      <TextField
        label="Diện tích (tùy chọn)"
        suffix="m²"
        keyboardType="decimal-pad"
        value={dienTichText}
        onChangeText={setDienTichText}
        editable={!busy}
      />
      <TextField
        label="Số người ở tối đa"
        keyboardType="number-pad"
        maxLength={3}
        value={soNguoiText}
        onChangeText={setSoNguoiText}
        editable={!busy}
      />
      <TextField
        label="Giá thuê niêm yết (đồng / tháng)"
        money
        value={giaThueText}
        onChangeText={setGiaThueText}
        editable={!busy}
      />
      <TextField
        label="Ghi chú đặc điểm phòng (tùy chọn)"
        autoCapitalize="sentences"
        maxLength={255}
        value={ghiChu}
        onChangeText={setGhiChu}
        editable={!busy}
        onSubmitEditing={handleSave}
      />

      <FormError message={localError || serverError} />
      <Button
        title={busy ? 'Đang lưu…' : 'Lưu thay đổi'}
        disabled={busy}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  chipSection: {
    gap: theme.space.small,
  },
  chipCaption: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.color.muted,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.small,
    paddingVertical: 2,
  },
});
