// SCR-21
import { taoTenPhong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { Chip, EmptyBox, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  DEFAULT_KHU_DAY_SUGGESTIONS,
  createPhong,
  listPhong,
  parseNonNegativeInt,
  parsePositiveDecimal,
  parseStrictNonNegativeInt,
} from '@/lib/property-api';

export default function AddPhongScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, refreshHouses } = useNhaTro();
  const { busy, error: serverError, run } = useAuthAction();

  const [tenPhong, setTenPhong] = useState('');
  const [soLuongText, setSoLuongText] = useState('1');
  const [khuDay, setKhuDay] = useState('');
  const [zoneState, setZoneState] = useState<{ houseId: number | null; list: string[] }>({
    houseId: null,
    list: [],
  });
  const [dienTichText, setDienTichText] = useState('');
  const [soNguoiText, setSoNguoiText] = useState('2');
  const [giaThueText, setGiaThueText] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [localError, setLocalError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!selectedHouseId) return;
      let active = true;
      void listPhong(request, selectedHouseId)
        .then((res) => {
          if (active) {
            setZoneState({ houseId: selectedHouseId, list: res.khuDayList });
          }
        })
        .catch(() => {
          if (active) {
            setZoneState({ houseId: selectedHouseId, list: [] });
          }
        });
      return () => {
        active = false;
      };
    }, [request, selectedHouseId]),
  );

  if (!selectedHouse) {
    return (
      <Screen title="Thêm phòng" hideTitle>
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ trước khi thêm phòng."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const existingKhuDays = zoneState.houseId === selectedHouse.maNhaTro ? zoneState.list : [];
  const khuDaySuggestions =
    existingKhuDays.length > 0 ? existingKhuDays : DEFAULT_KHU_DAY_SUGGESTIONS;

  const parsedCount = soLuongText.trim() === '' ? 1 : parseStrictNonNegativeInt(soLuongText);
  const trimmedName = tenPhong.trim();
  const previewNames =
    trimmedName && parsedCount !== null && parsedCount >= 1 && parsedCount <= 200
      ? taoTenPhong(trimmedName, parsedCount)
      : [];
  const tooLongName = previewNames.find((name) => name.length > 50);

  function handleSave() {
    if (!selectedHouse) return;

    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên phòng.');
      return;
    }
    const soLuong = parsedCount;
    if (soLuong === null || soLuong < 1 || soLuong > 200) {
      setLocalError('Số lượng phòng tạo phải là số nguyên từ 1 đến 200.');
      return;
    }
    if (tooLongName) {
      setLocalError(`Tên phòng "${tooLongName}" vượt quá 50 ký tự, vui lòng rút ngắn tên gốc.`);
      return;
    }

    const trimmedKhuDay = khuDay.trim();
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
      await createPhong(request, selectedHouse.maNhaTro, {
        tenPhong: trimmedName,
        khuDay: trimmedKhuDay,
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
    <Screen title="Thêm phòng" hideTitle>
      <TextField
        label={previewNames.length > 1 ? 'Mẫu tên phòng *' : 'Tên phòng *'}
        autoCapitalize="words"
        maxLength={50}
        placeholder="Ví dụ: P101"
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
      {previewNames.length > 0 ? (
        <InfoBanner
          tone={tooLongName ? 'warning' : 'info'}
          message={
            tooLongName
              ? `Tên phòng "${tooLongName}" vượt quá 50 ký tự, vui lòng rút ngắn tên gốc.`
              : previewNames.length === 1
                ? `Phòng sẽ được tạo là ${previewNames[0]}`
                : `Phòng sẽ được tạo từ ${previewNames[0]} đến ${previewNames[previewNames.length - 1]}`
          }
        />
      ) : null}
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
        <View style={styles.chipRow}>
          {khuDaySuggestions.map((item) => (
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
          ))}
        </View>
      </View>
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
        money
        placeholder="Ví dụ: 3.000.000đ"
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
    flexWrap: 'wrap',
    gap: theme.space.small,
  },
});
