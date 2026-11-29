// SCR-21
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Body, Button, FormError, Screen, TextField } from '@/components/auth-ui';
import { EmptyBox, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  createPhong,
  parseNonNegativeInt,
  parsePositiveDecimal,
} from '@/lib/property-api';

export default function AddPhongScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, refreshHouses } = useNhaTro();
  const { busy, error: serverError, run } = useAuthAction();

  const [tenPhong, setTenPhong] = useState('');
  const [soLuongText, setSoLuongText] = useState('1');
  const [khuDay, setKhuDay] = useState('');
  const [dienTichText, setDienTichText] = useState('');
  const [soNguoiText, setSoNguoiText] = useState('2');
  const [giaThueText, setGiaThueText] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [localError, setLocalError] = useState('');

  if (!selectedHouse) {
    return (
      <Screen title="Thêm phòng">
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ trước khi thêm phòng."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const parsedCount = parseNonNegativeInt(soLuongText);
  const trimmedName = tenPhong.trim();
  const showBulkPreview =
    parsedCount !== null && parsedCount > 1 && parsedCount <= 200 && trimmedName.length > 0;

  function handleSave() {
    if (!selectedHouse) return;
    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên phòng.');
      return;
    }

    const soLuong = parseNonNegativeInt(soLuongText);
    if (soLuong === null || soLuong < 1 || soLuong > 200) {
      setLocalError('Số lượng phòng tạo phải là số nguyên từ 1 đến 200.');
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
      await createPhong(request, selectedHouse.maNhaTro, {
        tenPhong: trimmedName,
        khuDay: khuDay.trim() || null,
        dienTich,
        soNguoiToiDa,
        giaThueNiemYet,
        ghiChu: ghiChu.trim() || null,
        soLuong,
      });
      await refreshHouses(selectedHouse.maNhaTro);
      router.back();
    });
  }

  return (
    <Screen title="Thêm phòng">
      <Body>Nhà trọ: {selectedHouse.tenNhaTro}</Body>
      <TextField
        label={
          parsedCount && parsedCount > 1
            ? 'Tên gốc (hệ thống tự đánh số từ 1)'
            : 'Tên phòng'
        }
        autoCapitalize="words"
        maxLength={50}
        placeholder="Ví dụ: P101 hoặc Phòng"
        value={tenPhong}
        onChangeText={setTenPhong}
        editable={!busy}
      />
      <TextField
        label="Số lượng phòng cần tạo"
        keyboardType="number-pad"
        maxLength={3}
        placeholder="1"
        value={soLuongText}
        onChangeText={setSoLuongText}
        editable={!busy}
      />
      {showBulkPreview ? (
        <InfoBanner
          message={`Dự kiến tạo ${parsedCount} phòng trạng thái Trống: "${trimmedName} 1", "${trimmedName} 2", … đến "${trimmedName} ${parsedCount}". Nếu trùng bất kỳ tên nào, hệ thống sẽ báo lỗi và chưa lưu phòng nào.`}
        />
      ) : null}
      <TextField
        label="Khu hoặc dãy (tùy chọn)"
        autoCapitalize="words"
        maxLength={50}
        placeholder="Ví dụ: Dãy A, Tầng 2"
        value={khuDay}
        onChangeText={setKhuDay}
        editable={!busy}
      />
      <TextField
        label="Diện tích m² (tùy chọn)"
        keyboardType="decimal-pad"
        placeholder="Ví dụ: 20"
        value={dienTichText}
        onChangeText={setDienTichText}
        editable={!busy}
      />
      <TextField
        label="Số người ở tối đa"
        keyboardType="number-pad"
        maxLength={3}
        placeholder="2"
        value={soNguoiText}
        onChangeText={setSoNguoiText}
        editable={!busy}
      />
      <TextField
        label="Giá thuê niêm yết (đồng / tháng)"
        keyboardType="number-pad"
        placeholder="Ví dụ: 3000000"
        value={giaThueText}
        onChangeText={setGiaThueText}
        editable={!busy}
      />
      <TextField
        label="Ghi chú đặc điểm phòng (tùy chọn)"
        autoCapitalize="sentences"
        maxLength={255}
        placeholder="Ví dụ: Có gác lửng, cửa sổ hướng đông..."
        value={ghiChu}
        onChangeText={setGhiChu}
        editable={!busy}
        onSubmitEditing={handleSave}
      />

      <FormError message={localError || serverError} />
      <Button
        title={busy ? 'Đang tạo phòng…' : 'Lưu phòng'}
        disabled={busy}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={() => router.back()} />
    </Screen>
  );
}
