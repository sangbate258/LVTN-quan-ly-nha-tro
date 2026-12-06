// SCR-19
import { CachTinhDichVu, LoaiDichVu } from '@lvtn/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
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
  onCancel,
  onSaved,
}: {
  service: DichVuDto | null;
  activeRooms?: ActiveRoomOptionDto[];
  onCancel: () => void;
  onSaved: (updated: DichVuDto) => void;
}) {
  if (!service) return null;
  return (
    <UpdatePricePrompt
      key={service.maDichVu}
      service={service}
      activeRooms={activeRooms}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

function UpdatePricePrompt({
  service,
  activeRooms,
  onCancel,
  onSaved,
}: {
  service: DichVuDto;
  activeRooms: ActiveRoomOptionDto[];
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

  function handleSave() {
    const cleanName = tenDichVu.trim();
    if (!cleanName) {
      setError('Tên dịch vụ không được để trống.');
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

    void run(async () => {
      const updated = await updateDichVu(request, service.maDichVu, {
        tenDichVu: cleanName,
        cachTinh,
        donViTinh: formatUnitDisplay(cleanUnit),
        donGia: parsed,
        apDungMaHopDong: selectedHopDongIds,
      });
      onSaved(updated);
    });
  }

  const parsedPrice = parseNonNegativeInt(priceText);
  const draftCount = service.soPhieuNhapLienQuan ?? 0;
  const priceOrMethodChanged =
    cachTinh !== service.cachTinh || (parsedPrice !== null && parsedPrice !== service.donGia);

  return (
    <Modal visible transparent onRequestClose={() => { if (!busy) onCancel(); }}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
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
                onSubmitEditing={handleSave}
              />

              <ServiceRoomPicker
                rooms={activeRooms}
                selectedHopDongIds={selectedHopDongIds}
                onChange={setSelectedHopDongIds}
                meterRequirements={[{ loaiDichVu: service.loaiDichVu, cachTinh }]}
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
              <FormError message={error} />
              <Button
                title={busy ? 'Đang lưu…' : 'Lưu thay đổi'}
                disabled={busy}
                onPress={handleSave}
              />
              <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  fill: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.large },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  group: { gap: space.small },
  label: { fontSize: font.label, fontWeight: '600', color: color.secondaryText },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
});
