import { useState } from 'react';
import { View } from 'react-native';

import { Body, Button, FormError, TextField } from '@/components/auth-ui';
import { parseStrictNonNegativeInt } from '@/lib/property-api';

export interface NhaTroFormValues {
  tenNhaTro: string;
  diaChi: string;
  ngayLapPhieu: number;
  soNgayHanThanhToan: number;
}

export function NhaTroForm({
  initialValues,
  submitLabel,
  cancelLabel = 'Hủy',
  busy = false,
  serverError = '',
  onSubmit,
  onCancel,
}: {
  initialValues?: Partial<NhaTroFormValues>;
  submitLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  serverError?: string;
  onSubmit: (values: NhaTroFormValues) => void;
  onCancel?: () => void;
}) {
  const [tenNhaTro, setTenNhaTro] = useState(initialValues?.tenNhaTro ?? '');
  const [diaChi, setDiaChi] = useState(initialValues?.diaChi ?? '');
  const [ngayLapPhieuText, setNgayLapPhieuText] = useState(
    String(initialValues?.ngayLapPhieu ?? 1),
  );
  const [hanThanhToanText, setHanThanhToanText] = useState(
    String(initialValues?.soNgayHanThanhToan ?? 5),
  );
  const [localError, setLocalError] = useState('');

  function handleSave() {
    const trimmedName = tenNhaTro.trim();
    const trimmedAddress = diaChi.trim();
    const ngayLap = parseStrictNonNegativeInt(ngayLapPhieuText);
    const hanThanhToan = parseStrictNonNegativeInt(hanThanhToanText);

    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên nhà trọ.');
      return;
    }
    if (!trimmedAddress) {
      setLocalError('Vui lòng nhập địa chỉ nhà trọ.');
      return;
    }
    if (ngayLap === null || ngayLap < 1 || ngayLap > 28) {
      setLocalError('Ngày dự kiến lập phiếu phải nằm trong khoảng từ ngày 1 đến ngày 28.');
      return;
    }
    if (hanThanhToan === null || hanThanhToan < 1 || hanThanhToan > 365) {
      setLocalError('Số ngày cho phép thanh toán phải là số nguyên từ 1 đến 365.');
      return;
    }

    setLocalError('');
    onSubmit({
      tenNhaTro: trimmedName,
      diaChi: trimmedAddress,
      ngayLapPhieu: ngayLap,
      soNgayHanThanhToan: hanThanhToan,
    });
  }

  return (
    <View style={{ gap: 16 }}>
      <TextField
        label="Tên nhà trọ"
        autoCapitalize="words"
        maxLength={100}
        placeholder="Ví dụ: Nhà trọ Hoa Mai"
        value={tenNhaTro}
        onChangeText={setTenNhaTro}
        editable={!busy}
      />
      <TextField
        label="Địa chỉ"
        autoCapitalize="sentences"
        maxLength={255}
        placeholder="Số nhà, tên đường, phường/xã..."
        value={diaChi}
        onChangeText={setDiaChi}
        editable={!busy}
      />
      <TextField
        label="Ngày dự kiến lập phiếu hằng tháng (1–28)"
        keyboardType="number-pad"
        maxLength={2}
        placeholder="1"
        value={ngayLapPhieuText}
        onChangeText={setNgayLapPhieuText}
        editable={!busy}
      />
      <TextField
        label="Số ngày cho phép thanh toán"
        keyboardType="number-pad"
        maxLength={3}
        placeholder="5"
        value={hanThanhToanText}
        onChangeText={setHanThanhToanText}
        editable={!busy}
        onSubmitEditing={handleSave}
      />
      {initialValues ? (
        <Body>
          Thay đổi ngày lập phiếu hoặc số ngày hạn thanh toán chỉ áp dụng cho các phiếu chưa phát hành.
        </Body>
      ) : null}
      <FormError message={localError || serverError} />
      <Button title={busy ? 'Đang lưu…' : submitLabel} disabled={busy} onPress={handleSave} />
      {onCancel ? (
        <Button title={cancelLabel} secondary disabled={busy} onPress={onCancel} />
      ) : null}
    </View>
  );
}
