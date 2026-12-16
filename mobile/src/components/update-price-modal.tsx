// SCR-19
import { CachTinhDichVu, LoaiDichVu, collapseSpaces, normalizeServiceCompareKey } from '@lvtn/shared';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { Chip, InfoBanner } from '@/components/property-ui';
import { ServiceRoomPicker } from '@/components/service-room-picker';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import {
  CACH_TINH_LABEL,
  defaultServiceUnit,
  formatUnitDisplay,
  formatVnd,
  LOAI_DICH_VU_LABEL,
  parseNonNegativeInt,
  updateDichVu,
  type ActiveRoomOptionDto,
  type DichVuDto,
} from '@/lib/property-api';

function allowedMethodsForLoai(loai: LoaiDichVu): CachTinhDichVu[] {
  if (loai === LoaiDichVu.DIEN) return [CachTinhDichVu.THEO_CHI_SO];
  if (loai === LoaiDichVu.NUOC) {
    return [
      CachTinhDichVu.THEO_CHI_SO,
      CachTinhDichVu.THEO_SO_SUAT,
      CachTinhDichVu.CO_DINH_THANG,
    ];
  }
  return [CachTinhDichVu.THEO_SO_SUAT, CachTinhDichVu.CO_DINH_THANG];
}

export function UpdatePriceModal({
  service,
  activeRooms = [],
  existingServices = [],
  onCancel,
  onSaved,
}: {
  service: DichVuDto | null;
  activeRooms?: ActiveRoomOptionDto[];
  existingServices?: DichVuDto[];
  onCancel: () => void;
  onSaved: (updated: DichVuDto) => void;
}) {
  if (!service) return null;
  return (
    <UpdatePricePrompt
      key={service.maDichVu}
      service={service}
      activeRooms={activeRooms}
      existingServices={existingServices}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

function UpdatePricePrompt({
  service,
  activeRooms,
  existingServices,
  onCancel,
  onSaved,
}: {
  service: DichVuDto;
  activeRooms: ActiveRoomOptionDto[];
  existingServices: DichVuDto[];
  onCancel: () => void;
  onSaved: (updated: DichVuDto) => void;
}) {
  const { request } = useAuth();
  const { busy, error, run, setError } = useAuthAction();
  const methods = allowedMethodsForLoai(service.loaiDichVu);

  const [tenDichVu, setTenDichVu] = useState(service.tenDichVu);
  const [cachTinh, setCachTinh] = useState<CachTinhDichVu>(service.cachTinh);
  const [donViTinh, setDonViTinh] = useState(formatUnitDisplay(service.donViTinh));
  const [priceText, setPriceText] = useState(String(service.donGia));
  const [lyDo, setLyDo] = useState('');
  const [selectedHopDongIds, setSelectedHopDongIds] = useState<number[]>(
    () => (service.danhSachPhongDangApDung ?? []).map((r) => r.maHopDong),
  );

  function handleSelectMethod(nextMethod: CachTinhDichVu) {
    setCachTinh(nextMethod);
    const defaultPrev = defaultServiceUnit(service.loaiDichVu, cachTinh);
    const cleanCurrent = donViTinh.trim();
    if (!cleanCurrent || formatUnitDisplay(cleanCurrent) === defaultPrev || cleanCurrent === 'tháng') {
      setDonViTinh(defaultServiceUnit(service.loaiDichVu, nextMethod));
    }
  }

  const parsedPrice = parseNonNegativeInt(priceText);
  const priceOrMethodChanged =
    cachTinh !== service.cachTinh || (parsedPrice !== null && parsedPrice !== service.donGia);

  function handleSave() {
    const cleanName = collapseSpaces(tenDichVu);
    if (!cleanName) {
      setError('Tên dịch vụ không được để trống.');
      return;
    }

    const dupService = existingServices.find(
      (s) =>
        s.maDichVu !== service.maDichVu &&
        normalizeServiceCompareKey(s.tenDichVu) === normalizeServiceCompareKey(cleanName),
    );
    if (dupService) {
      setError(`Dịch vụ "${cleanName}" bị trùng với "${dupService.tenDichVu}" đã tồn tại.`);
      return;
    }

    const cleanUnit = donViTinh.trim();
    if (!cleanUnit) {
      setError('Đơn vị tính không được để trống.');
      return;
    }

    const parsed = parseNonNegativeInt(priceText);
    if (parsed === null) {
      setError('Đơn giá phải là số nguyên không âm (đồng).');
      return;
    }

    const trimmedLyDo = lyDo.trim();
    if (priceOrMethodChanged && !trimmedLyDo) {
      setError('Vui lòng nhập lý do khi thay đổi đơn giá hoặc cách tính dịch vụ.');
      return;
    }

    void run(async () => {
      const updated = await updateDichVu(request, service.maDichVu, {
        tenDichVu: cleanName,
        cachTinh,
        donViTinh: formatUnitDisplay(cleanUnit),
        donGia: parsed,
        apDungMaHopDong: selectedHopDongIds,
        ...(priceOrMethodChanged ? { lyDo: trimmedLyDo } : {}),
      });
      onSaved(updated);
    });
  }

  const draftCount = service.soPhieuNhapLienQuan ?? 0;

  return (
    <DialogModal
      maxWidth={460}
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
      footer={
        <>
          <FormError message={error} />
          <Button
            title={busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            disabled={busy}
            onPress={handleSave}
          />
          <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
        </>
      }
    >
      <Text accessibilityRole="header" style={styles.title}>
        Chỉnh sửa dịch vụ
      </Text>
      <Body>
        {LOAI_DICH_VU_LABEL[service.loaiDichVu]} · Giá hiện tại:{' '}
        {formatVnd(service.donGia)} / {formatUnitDisplay(service.donViTinh)}
      </Body>

      <TextField
        label="Tên dịch vụ *"
        value={tenDichVu}
        onChangeText={setTenDichVu}
        autoCapitalize="sentences"
        maxLength={100}
        editable={!busy}
      />

      {methods.length > 1 ? (
        <View style={styles.group}>
          <Text style={styles.label}>Phương pháp tính</Text>
          <View style={styles.chips}>
            {methods.map((method) => (
              <Chip
                key={method}
                label={CACH_TINH_LABEL[method]}
                selected={cachTinh === method}
                disabled={busy}
                onPress={() => handleSelectMethod(method)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <TextField
        label="Đơn vị tính *"
        value={donViTinh}
        onChangeText={setDonViTinh}
        maxLength={30}
        editable={!busy}
      />

      <TextField
        label="Đơn giá hiện hành (đồng) *"
        money
        value={priceText}
        onChangeText={setPriceText}
        editable={!busy}
        onSubmitEditing={priceOrMethodChanged ? undefined : handleSave}
      />

      {priceOrMethodChanged ? (
        <TextField
          label="Lý do điều chỉnh giá *"
          value={lyDo}
          onChangeText={(val) => {
            setLyDo(val);
            if (error) setError('');
          }}
          placeholder="Ví dụ: Điều chỉnh theo biểu giá điện mới"
          helper="Hệ thống tự động gửi thông báo kèm lý do tới các phòng đang áp dụng."
          autoCapitalize="sentences"
          maxLength={255}
          editable={!busy}
          onSubmitEditing={handleSave}
        />
      ) : null}

      <ServiceRoomPicker
        rooms={activeRooms}
        selectedHopDongIds={selectedHopDongIds}
        onChange={setSelectedHopDongIds}
        meterRequirements={[{ loaiDichVu: service.loaiDichVu, cachTinh }]}
        maxListHeight={200}
        disabled={busy}
      />

      {draftCount > 0 && priceOrMethodChanged ? (
        <InfoBanner
          tone="warning"
          message={`Đang có ${draftCount} phiếu Nháp dùng cấu hình cũ; nếu muốn áp dụng giá/cách mới ngay cho kỳ đó, hãy xóa và lập lại phiếu Nháp.`}
        />
      ) : null}

      <Body>
        Tên mới tự đồng bộ với hợp đồng và phiếu Nháp; đơn giá và cách tính mới áp dụng cho các phiếu báo phí lập sau thời điểm sửa (phiếu đã lập giữ nguyên).
      </Body>
    </DialogModal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  group: { gap: space.small },
  label: { fontSize: font.label, fontWeight: '600', color: color.secondaryText },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
});
