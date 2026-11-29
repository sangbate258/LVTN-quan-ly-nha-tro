// SCR-23
import { TrangThaiPhong } from '@lvtn/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { ErrorRetryBox, InfoBanner, LoadingBox } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  getPhongDetail,
  parseNonNegativeInt,
  parsePositiveDecimal,
  updatePhong,
  type PhongDetailDto,
} from '@/lib/property-api';

export default function EditPhongScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhong: string }>();
  const maPhong = Number(params.maPhong);
  const { request } = useAuth();

  const [room, setRoom] = useState<PhongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;

  const fetchDetail = useCallback(async () => {
    return getPhongDetail(request, maPhong);
  }, [request, maPhong]);

  useEffect(() => {
    if (invalidId) return;
    let active = true;
    void fetchDetail()
      .then((res) => {
        if (!active) return;
        setRoom(res);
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
      .then(setRoom)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Chỉnh sửa phòng">
        <FormError message="Mã phòng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Chỉnh sửa phòng">
        <LoadingBox label="Đang tải thông tin phòng…" />
      </Screen>
    );
  }

  if (loadError || !room) {
    return (
      <Screen title="Chỉnh sửa phòng">
        <ErrorRetryBox
          message={loadError || 'Không tìm thấy phòng.'}
          onRetry={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Chỉnh sửa phòng">
      <EditPhongForm
        key={room.maPhong}
        room={room}
        onCancel={() => router.back()}
        onSaved={() => router.back()}
      />
    </Screen>
  );
}

function EditPhongForm({
  room,
  onCancel,
  onSaved,
}: {
  room: PhongDetailDto;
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
    const trimmedName = tenPhong.trim();
    if (!trimmedName) {
      setLocalError('Tên phòng không được để trống.');
      return;
    }

    const soNguoiToiDa = parseNonNegativeInt(soNguoiText);
    if (soNguoiToiDa === null || soNguoiToiDa < 1) {
      setLocalError('Số người ở tối đa phải là số nguyên từ 1 trở lên.');
      return;
    }

    const giaThueNiemYet = parseNonNegativeInt(giaThueText);
    if (giaThueNiemYet === null || giaThueNiemYet < 0) {
      setLocalError('Giá thuê niêm yết phải là số nguyên không âm (đồng).');
      return;
    }

    let dienTich: number | null = null;
    if (dienTichText.trim().length > 0) {
      dienTich = parsePositiveDecimal(dienTichText);
      if (dienTich === null) {
        setLocalError('Diện tích phải là số dương (tối đa 2 chữ số thập phân).');
        return;
      }
    }

    setLocalError('');
    void run(async () => {
      await updatePhong(request, room.maPhong, {
        tenPhong: trimmedName,
        khuDay: khuDay.trim() || null,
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
        label="Khu hoặc dãy (tùy chọn)"
        autoCapitalize="words"
        maxLength={50}
        value={khuDay}
        onChangeText={setKhuDay}
        editable={!busy}
      />
      <TextField
        label="Diện tích m² (tùy chọn)"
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
        keyboardType="number-pad"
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
