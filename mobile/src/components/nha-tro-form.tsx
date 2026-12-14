import { collapseSpaces, normalizeCompareText } from '@lvtn/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
import { Card, InfoBanner, SectionHeader } from '@/components/property-ui';
import {
  formatSoTangMoTa,
  MAX_KHOI_TAO_PHONG_NHA_TRO,
  MAX_SO_DAY_KHOI_TAO_PHONG,
  MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG,
  parseNonNegativeInt,
  parsePositiveDecimal,
  parseStrictNonNegativeInt,
  type KhoiTaoPhongInput,
} from '@/lib/property-api';

export interface NhaTroFormValues {
  tenNhaTro: string;
  diaChi: string;
  ngayLapPhieu: number;
  soNgayHanThanhToan: number;
  khoiTaoPhong?: KhoiTaoPhongInput;
}

export function NhaTroForm({
  initialValues,
  existingHouseNames = [],
  submitLabel,
  cancelLabel = 'Hủy',
  busy = false,
  serverError = '',
  allowInitialRooms = false,
  onSubmit,
  onCancel,
}: {
  initialValues?: Partial<NhaTroFormValues>;
  existingHouseNames?: string[];
  submitLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  serverError?: string;
  allowInitialRooms?: boolean;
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

  const [soDayText, setSoDayText] = useState('');
  const [soTangMoiDayText, setSoTangMoiDayText] = useState('');
  const [soPhongMoiTangText, setSoPhongMoiTangText] = useState('');
  const [dienTichText, setDienTichText] = useState('');
  const [giaThueText, setGiaThueText] = useState('');
  const [localError, setLocalError] = useState('');

  const soDayTrimmed = soDayText.trim();
  const parsedSoDay = soDayTrimmed ? parseStrictNonNegativeInt(soDayText) : null;
  const isSoDayValid =
    parsedSoDay !== null && parsedSoDay >= 1 && parsedSoDay <= MAX_SO_DAY_KHOI_TAO_PHONG;

  const soTangTrimmed = soTangMoiDayText.trim();
  const parsedSoTang = soTangTrimmed ? parseStrictNonNegativeInt(soTangMoiDayText) : null;
  const isSoTangValid =
    isSoDayValid &&
    parsedSoTang !== null &&
    parsedSoTang >= 0 &&
    parsedSoTang <= MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG;

  const soPhongTrimmed = soPhongMoiTangText.trim();
  const parsedSoPhong = soPhongTrimmed ? parseStrictNonNegativeInt(soPhongMoiTangText) : null;
  const rawTotalRooms =
    isSoTangValid && parsedSoPhong !== null && parsedSoPhong >= 1
      ? parsedSoDay * (parsedSoTang + 1) * parsedSoPhong
      : null;
  const isOverRoomLimit = rawTotalRooms !== null && rawTotalRooms > MAX_KHOI_TAO_PHONG_NHA_TRO;
  const isSoPhongValid = rawTotalRooms !== null && !isOverRoomLimit;

  const soDayWarning = !soDayTrimmed
    ? ''
    : parsedSoDay === null || parsedSoDay < 1
      ? 'Số dãy phải là số nguyên từ 1 trở lên.'
      : parsedSoDay > MAX_SO_DAY_KHOI_TAO_PHONG
        ? `Số dãy tối đa ${MAX_SO_DAY_KHOI_TAO_PHONG}.`
        : '';

  const soTangWarning =
    isSoDayValid &&
      soTangTrimmed &&
      (parsedSoTang === null || parsedSoTang > MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG)
      ? `Số tầng mỗi dãy phải là số nguyên từ 0 đến ${MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG}.`
      : '';

  const soPhongWarning =
    isSoTangValid && soPhongTrimmed
      ? parsedSoPhong === null || parsedSoPhong < 1
        ? 'Số phòng mỗi tầng phải là số nguyên từ 1 trở lên.'
        : isOverRoomLimit
          ? `Tổng ${rawTotalRooms} phòng vượt giới hạn ${MAX_KHOI_TAO_PHONG_NHA_TRO} phòng mỗi lần tạo nhanh.`
          : ''
      : '';

  const stepWarning = soDayWarning || soTangWarning || soPhongWarning;

  const soTangHelper = !soTangTrimmed
    ? 'Nhập 0 nếu chỉ có tầng trệt (không có lầu)'
    : isSoTangValid && parsedSoTang !== null
      ? formatSoTangMoTa(parsedSoTang)
      : undefined;

  function handleSave() {
    const trimmedName = collapseSpaces(tenNhaTro);
    const trimmedAddress = diaChi.trim();
    const ngayLap = parseStrictNonNegativeInt(ngayLapPhieuText);
    const hanThanhToan = parseStrictNonNegativeInt(hanThanhToanText);

    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên nhà trọ.');
      return;
    }
    const targetHouseKey = normalizeCompareText(trimmedName);
    const dupHouse = existingHouseNames.find(
      (name) => normalizeCompareText(name) === targetHouseKey,
    );
    if (dupHouse) {
      setLocalError(`Bạn đã có nhà trọ mang tên "${dupHouse}".`);
      return;
    }
    if (!trimmedAddress) {
      setLocalError('Vui lòng nhập địa chỉ nhà trọ.');
      return;
    }
    if (ngayLap === null || ngayLap < 1 || ngayLap > 28) {
      setLocalError('Ngày lập phiếu thanh toán phải nằm trong khoảng từ ngày 1 đến ngày 28.');
      return;
    }
    if (hanThanhToan === null || hanThanhToan < 1 || hanThanhToan > 365) {
      setLocalError('Hạn thanh toán phải là số nguyên từ 1 đến 365 ngày.');
      return;
    }

    if (allowInitialRooms && soDayTrimmed !== '') {
      if (!isSoDayValid || parsedSoDay === null) {
        setLocalError(`Số dãy phải là số nguyên từ 1 đến ${MAX_SO_DAY_KHOI_TAO_PHONG}.`);
        return;
      }
      if (!isSoTangValid || parsedSoTang === null) {
        setLocalError(
          `Số tầng mỗi dãy phải là số nguyên từ 0 đến ${MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG}.`,
        );
        return;
      }
      if (parsedSoPhong === null || parsedSoPhong < 1) {
        setLocalError('Số phòng mỗi tầng phải là số nguyên từ 1 trở lên.');
        return;
      }
      if (parsedSoDay * (parsedSoTang + 1) * parsedSoPhong > MAX_KHOI_TAO_PHONG_NHA_TRO) {
        setLocalError(`Tổng số phòng tạo nhanh tối đa ${MAX_KHOI_TAO_PHONG_NHA_TRO} phòng mỗi lần.`);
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

      const giaThueNiemYet = parseNonNegativeInt(giaThueText);
      if (giaThueNiemYet === null || giaThueNiemYet > 999_999_999_999) {
        setLocalError('Vui lòng nhập giá thuê mỗi phòng (số nguyên không âm, đồng).');
        return;
      }

      setLocalError('');
      onSubmit({
        tenNhaTro: trimmedName,
        diaChi: trimmedAddress,
        ngayLapPhieu: ngayLap,
        soNgayHanThanhToan: hanThanhToan,
        khoiTaoPhong: {
          soDay: parsedSoDay,
          soTangMoiDay: parsedSoTang,
          soPhongMoiTang: parsedSoPhong,
          dienTich,
          giaThueNiemYet,
        },
      });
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

  const resolvedSubmitTitle =
    allowInitialRooms && isSoPhongValid && rawTotalRooms !== null
      ? `${submitLabel} & tạo ${rawTotalRooms} phòng`
      : submitLabel;

  return (
    <View style={styles.container}>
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
        label="Ngày lập phiếu thanh toán"
        helper="Từ ngày 1 đến ngày 28 hằng tháng"
        keyboardType="number-pad"
        maxLength={2}
        placeholder="1"
        value={ngayLapPhieuText}
        onChangeText={setNgayLapPhieuText}
        editable={!busy}
      />
      <TextField
        label="Hạn thanh toán"
        helper="Số ngày cho phép thanh toán kể từ ngày phát hành phiếu"
        keyboardType="number-pad"
        maxLength={3}
        placeholder="5"
        value={hanThanhToanText}
        onChangeText={setHanThanhToanText}
        editable={!busy}
        onSubmitEditing={allowInitialRooms && isSoPhongValid ? undefined : handleSave}
      />

      {allowInitialRooms ? (
        <Card style={styles.quickCard}>
          <SectionHeader
            title="Tạo nhanh danh sách phòng (tùy chọn)"
            subtitle="Nhập lần lượt để tạo sẵn dãy, tầng và phòng; bỏ trống Số dãy nếu muốn thêm phòng sau."
          />

          <View style={styles.quickBody}>
            <TextField
              label="Số dãy"
              helper="Ít nhất 1 dãy"
              keyboardType="number-pad"
              maxLength={2}
              placeholder="Ví dụ: 2"
              value={soDayText}
              onChangeText={(val) => {
                setSoDayText(val);
                if (localError) setLocalError('');
              }}
              editable={!busy}
            />

            {isSoDayValid ? (
              <TextField
                label="Số tầng mỗi dãy"
                helper={soTangHelper}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="0 nếu chỉ có tầng trệt"
                value={soTangMoiDayText}
                onChangeText={(val) => {
                  setSoTangMoiDayText(val);
                  if (localError) setLocalError('');
                }}
                editable={!busy}
              />
            ) : null}

            {isSoTangValid ? (
              <TextField
                label="Số phòng mỗi tầng"
                keyboardType="number-pad"
                maxLength={3}
                placeholder="Ví dụ: 5"
                value={soPhongMoiTangText}
                onChangeText={(val) => {
                  setSoPhongMoiTangText(val);
                  if (localError) setLocalError('');
                }}
                editable={!busy}
              />
            ) : null}

            {isSoPhongValid ? (
              <>
                <TextField
                  label="Diện tích (tùy chọn)"
                  suffix="m²"
                  keyboardType="decimal-pad"
                  placeholder="Ví dụ: 20"
                  value={dienTichText}
                  onChangeText={(val) => {
                    setDienTichText(val);
                    if (localError) setLocalError('');
                  }}
                  editable={!busy}
                />
                <TextField
                  label="Giá thuê"
                  money
                  placeholder="Ví dụ: 3.000.000đ"
                  value={giaThueText}
                  onChangeText={(val) => {
                    setGiaThueText(val);
                    if (localError) setLocalError('');
                  }}
                  editable={!busy}
                  onSubmitEditing={handleSave}
                />
              </>
            ) : null}

            {stepWarning ? <InfoBanner tone="warning" message={stepWarning} /> : null}
          </View>
        </Card>
      ) : null}

      {initialValues ? (
        <Body>
          Thay đổi ngày lập phiếu thanh toán hoặc hạn thanh toán chỉ áp dụng cho các phiếu chưa phát hành.
        </Body>
      ) : null}
      <FormError message={localError || serverError} />
      <Button
        title={busy ? 'Đang lưu…' : resolvedSubmitTitle}
        disabled={busy}
        onPress={handleSave}
      />
      {onCancel ? (
        <Button title={cancelLabel} secondary disabled={busy} onPress={onCancel} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  quickCard: {
    gap: theme.space.medium,
  },
  quickBody: {
    gap: theme.space.medium,
  },
});
