// SCR-18
import { CachTinhDichVu, LoaiDichVu } from '@lvtn/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { Chip, EmptyBox, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  CACH_TINH_LABEL,
  LOAI_DICH_VU_LABEL,
  createDichVu,
  parseNonNegativeInt,
} from '@/lib/property-api';

const ALLOWED_CACH_TINH: Record<LoaiDichVu, readonly CachTinhDichVu[]> = {
  [LoaiDichVu.DIEN]: [CachTinhDichVu.THEO_CHI_SO],
  [LoaiDichVu.NUOC]: [
    CachTinhDichVu.THEO_CHI_SO,
    CachTinhDichVu.THEO_SO_SUAT,
    CachTinhDichVu.CO_DINH_THANG,
  ],
  [LoaiDichVu.KHAC]: [CachTinhDichVu.THEO_SO_SUAT, CachTinhDichVu.CO_DINH_THANG],
};

function defaultUnitFor(loai: LoaiDichVu, cachTinh: CachTinhDichVu): string {
  if (loai === LoaiDichVu.DIEN) return 'kWh';
  if (loai === LoaiDichVu.NUOC) {
    if (cachTinh === CachTinhDichVu.THEO_CHI_SO) return 'm3';
    if (cachTinh === CachTinhDichVu.THEO_SO_SUAT) return 'người/tháng';
    return 'phòng/tháng';
  }
  return cachTinh === CachTinhDichVu.THEO_SO_SUAT ? 'suất/tháng' : 'phòng/tháng';
}

export default function AddDichVuScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse } = useNhaTro();
  const { busy, error: serverError, run } = useAuthAction();

  const [loaiDichVu, setLoaiDichVu] = useState<LoaiDichVu>(LoaiDichVu.DIEN);
  const [cachTinh, setCachTinh] = useState<CachTinhDichVu>(CachTinhDichVu.THEO_CHI_SO);
  const [tenDichVu, setTenDichVu] = useState('');
  const [donViTinh, setDonViTinh] = useState('kWh');
  const [unitManuallyEdited, setUnitManuallyEdited] = useState(false);
  const [donGiaText, setDonGiaText] = useState('');
  const [localError, setLocalError] = useState('');

  if (!selectedHouse) {
    return (
      <Screen title="Thêm dịch vụ">
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ trước khi khai báo dịch vụ."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const allowedMethods = ALLOWED_CACH_TINH[loaiDichVu];

  function handleChangeLoai(nextLoai: LoaiDichVu) {
    setLoaiDichVu(nextLoai);
    const methods = ALLOWED_CACH_TINH[nextLoai];
    const nextMethod = methods.includes(cachTinh) ? cachTinh : methods[0]!;
    setCachTinh(nextMethod);
    if (!unitManuallyEdited) {
      setDonViTinh(defaultUnitFor(nextLoai, nextMethod));
    }
  }

  function handleChangeMethod(nextMethod: CachTinhDichVu) {
    setCachTinh(nextMethod);
    if (!unitManuallyEdited) {
      setDonViTinh(defaultUnitFor(loaiDichVu, nextMethod));
    }
  }

  function handleSubmit() {
    if (!selectedHouse) return;
    const trimmedName = tenDichVu.trim();
    const trimmedUnit = donViTinh.trim();
    const parsedPrice = parseNonNegativeInt(donGiaText);

    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên dịch vụ.');
      return;
    }
    if (!trimmedUnit) {
      setLocalError('Vui lòng nhập đơn vị tính.');
      return;
    }
    if (parsedPrice === null) {
      setLocalError('Đơn giá phải là số nguyên không âm (đồng).');
      return;
    }

    setLocalError('');
    void run(async () => {
      await createDichVu(request, selectedHouse.maNhaTro, {
        tenDichVu: trimmedName,
        loaiDichVu,
        cachTinh,
        donViTinh: trimmedUnit,
        donGia: parsedPrice,
      });
      router.back();
    });
  }

  return (
    <Screen title="Thêm dịch vụ mới">
      <Body>Nhà trọ: {selectedHouse.tenNhaTro}</Body>
      <InfoBanner message="Mỗi nhà trọ chỉ có tối đa một dịch vụ Điện đang dùng và một dịch vụ Nước tính theo chỉ số công tơ đang dùng." />

      <View style={styles.group}>
        <Text style={styles.label}>Loại khoản phí</Text>
        <View style={styles.chips}>
          {([LoaiDichVu.DIEN, LoaiDichVu.NUOC, LoaiDichVu.KHAC] as const).map((loai) => (
            <Chip
              key={loai}
              label={LOAI_DICH_VU_LABEL[loai]}
              selected={loaiDichVu === loai}
              disabled={busy}
              onPress={() => handleChangeLoai(loai)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>Phương pháp tính</Text>
        <View style={styles.chips}>
          {allowedMethods.map((method) => (
            <Chip
              key={method}
              label={CACH_TINH_LABEL[method]}
              selected={cachTinh === method}
              disabled={busy}
              onPress={() => handleChangeMethod(method)}
            />
          ))}
        </View>
      </View>

      <TextField
        label="Tên dịch vụ"
        autoCapitalize="sentences"
        maxLength={100}
        placeholder="Ví dụ: Điện sinh hoạt, Nước máy, Wifi..."
        value={tenDichVu}
        onChangeText={setTenDichVu}
        editable={!busy}
      />
      <TextField
        label="Đơn vị tính"
        maxLength={30}
        placeholder="kWh, m3, người/tháng, phòng/tháng..."
        value={donViTinh}
        onChangeText={(val) => {
          setUnitManuallyEdited(true);
          setDonViTinh(val);
        }}
        editable={!busy}
      />
      <TextField
        label="Đơn giá hiện hành (đồng)"
        keyboardType="number-pad"
        placeholder="Ví dụ: 3500"
        value={donGiaText}
        onChangeText={setDonGiaText}
        editable={!busy}
        onSubmitEditing={handleSubmit}
      />

      <FormError message={localError || serverError} />
      <Button title={busy ? 'Đang lưu…' : 'Lưu dịch vụ'} disabled={busy} onPress={handleSubmit} />
      <Button title="Hủy" secondary disabled={busy} onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: theme.space.small },
  label: { fontSize: theme.font.body, fontWeight: '600', color: theme.color.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.small },
});
