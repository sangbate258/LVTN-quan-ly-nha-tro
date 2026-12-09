import {
  BILLING_CONFIG,
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
} from '@lvtn/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField, theme } from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import { Card, InfoBanner, SectionHeader } from '@/components/property-ui';
import {
  CACH_TINH_LABEL,
  formatUnitDisplay,
  formatVnd,
  parseStrictNonNegativeInt,
  type DichVuDto,
} from '@/lib/property-api';

export function ContractServicePicker({
  services,
  selectedServices,
  serviceNotice,
  memberCount,
  disabled,
  sectionTitle,
  sectionSubtitle,
  emptyMessage,
  markStopped = false,
  waterMismatchText,
  onToggleService,
  onChangeSlot,
  meterLayout,
  meterSectionTitle = '3. Chỉ số ban đầu',
  meterSectionSubtitle,
  showDien,
  showNuoc,
  lockedDienMessage,
  lockedNuocMessage,
  chiSoDienText,
  onChangeChiSoDien,
  hinhAnhDienList,
  onChangeHinhAnhDien,
  onUploadingDien,
  chiSoNuocText,
  onChangeChiSoNuoc,
  hinhAnhNuocList,
  onChangeHinhAnhNuoc,
  onUploadingNuoc,
}: {
  services: DichVuDto[];
  selectedServices: Record<number, string>;
  serviceNotice: string;
  memberCount: number;
  disabled: boolean;
  sectionTitle: string;
  sectionSubtitle?: string;
  emptyMessage: string;
  markStopped?: boolean;
  waterMismatchText: (slots: number) => string;
  onToggleService: (dv: DichVuDto) => void;
  onChangeSlot: (maDichVu: number, text: string) => void;
  meterLayout: 'card' | 'inline';
  meterSectionTitle?: string;
  meterSectionSubtitle?: string;
  showDien: boolean;
  showNuoc: boolean;
  lockedDienMessage?: string | null;
  lockedNuocMessage?: string | null;
  chiSoDienText: string;
  onChangeChiSoDien: (text: string) => void;
  hinhAnhDienList: string[];
  onChangeHinhAnhDien: (paths: string[]) => void;
  onUploadingDien: (val: boolean) => void;
  chiSoNuocText: string;
  onChangeChiSoNuoc: (text: string) => void;
  hinhAnhNuocList: string[];
  onChangeHinhAnhNuoc: (paths: string[]) => void;
  onUploadingNuoc: (val: boolean) => void;
}) {
  const meterContent = (
    <>
      {showDien ? (
        <View style={styles.meterBlock}>
          <TextField
            label="Chỉ số điện ban đầu (kWh) *"
            keyboardType="number-pad"
            placeholder={meterLayout === 'card' ? 'Ví dụ: 1200' : undefined}
            value={chiSoDienText}
            onChangeText={onChangeChiSoDien}
            editable={!disabled}
          />
          <ImageAttachmentList
            label="Ảnh công tơ điện ban đầu (tùy chọn)"
            folder="chi-so"
            maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
            paths={hinhAnhDienList}
            onUploadingChange={onUploadingDien}
            onChange={onChangeHinhAnhDien}
            disabled={disabled}
            emptyText="Chưa đính kèm ảnh công tơ điện."
          />
        </View>
      ) : lockedDienMessage ? (
        <InfoBanner message={lockedDienMessage} />
      ) : null}

      {showNuoc ? (
        <View style={styles.meterBlock}>
          <TextField
            label="Chỉ số nước ban đầu (m³) *"
            keyboardType="number-pad"
            placeholder={meterLayout === 'card' ? 'Ví dụ: 300' : undefined}
            value={chiSoNuocText}
            onChangeText={onChangeChiSoNuoc}
            editable={!disabled}
          />
          <ImageAttachmentList
            label="Ảnh công tơ nước ban đầu (tùy chọn)"
            folder="chi-so"
            maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
            paths={hinhAnhNuocList}
            onUploadingChange={onUploadingNuoc}
            onChange={onChangeHinhAnhNuoc}
            disabled={disabled}
            emptyText="Chưa đính kèm ảnh công tơ nước."
          />
        </View>
      ) : lockedNuocMessage ? (
        <InfoBanner message={lockedNuocMessage} />
      ) : null}
    </>
  );

  const hasMeterContent = Boolean(showDien || showNuoc || lockedDienMessage || lockedNuocMessage);
  const resolvedSectionSubtitle =
    sectionSubtitle ??
    (services.filter((s) => s.loaiDichVu === LoaiDichVu.NUOC).length > 1
      ? 'Mỗi hợp đồng áp dụng tối đa 1 dịch vụ nước.'
      : undefined);

  return (
    <>
      <SectionHeader title={sectionTitle} subtitle={resolvedSectionSubtitle} />
      <Card>
        {services.length === 0 ? (
          <InfoBanner tone={meterLayout === 'card' ? 'warning' : 'info'} message={emptyMessage} />
        ) : (
          services.map((dv) => {
            const checked = Object.prototype.hasOwnProperty.call(selectedServices, dv.maDichVu);
            return (
              <View key={dv.maDichVu} style={[styles.serviceCard, checked && styles.serviceCardActive]}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  disabled={disabled}
                  onPress={() => onToggleService(dv)}
                  style={styles.serviceRow}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
                  </View>
                  <View style={styles.serviceTextWrap}>
                    <Text style={styles.serviceName}>
                      {dv.tenDichVu}
                      {markStopped && dv.trangThai === TrangThaiDichVu.NGUNG ? ' (Đã ngừng)' : ''}
                    </Text>
                    <Text style={styles.serviceMeta}>
                      {formatVnd(dv.donGia)} / {formatUnitDisplay(dv.donViTinh)} · {CACH_TINH_LABEL[dv.cachTinh]}
                    </Text>
                  </View>
                </Pressable>
                {checked && dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT ? (() => {
                  const slotCount = parseStrictNonNegativeInt(selectedServices[dv.maDichVu] ?? '1');
                  const showWaterMismatch =
                    dv.loaiDichVu === LoaiDichVu.NUOC &&
                    memberCount > 0 &&
                    slotCount !== null &&
                    slotCount >= 1 &&
                    slotCount !== memberCount;
                  return (
                    <>
                      <TextField
                        label={`Số suất (${formatUnitDisplay(dv.donViTinh)})`}
                        keyboardType="number-pad"
                        maxLength={3}
                        value={selectedServices[dv.maDichVu] ?? '1'}
                        onChangeText={(txt) => onChangeSlot(dv.maDichVu, txt)}
                        editable={!disabled}
                      />
                      {showWaterMismatch ? (
                        <InfoBanner tone="warning" message={waterMismatchText(slotCount)} />
                      ) : null}
                    </>
                  );
                })() : null}
              </View>
            );
          })
        )}
        {serviceNotice ? <InfoBanner message={serviceNotice} /> : null}
        {meterLayout === 'inline' && hasMeterContent ? (
          <View style={styles.inlineMeters}>{meterContent}</View>
        ) : null}
      </Card>

      {meterLayout === 'card' && hasMeterContent ? (
        <>
          <SectionHeader title={meterSectionTitle} subtitle={meterSectionSubtitle} />
          <Card>{meterContent}</Card>
        </>
      ) : null}
    </>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  serviceCard: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 8,
    padding: 12,
    gap: space.small,
    backgroundColor: color.white,
  },
  serviceCardActive: {
    borderColor: color.primary,
    backgroundColor: color.surfaceTint,
  },
  serviceRow: {
    minHeight: touch - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: color.border,
    backgroundColor: color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: color.primary,
    backgroundColor: color.primary,
  },
  checkboxMark: { color: color.white, fontSize: 15, fontWeight: '700' },
  serviceTextWrap: { flex: 1, gap: 2 },
  serviceName: { fontSize: font.body, fontWeight: '700', color: color.text },
  serviceMeta: { fontSize: 13, color: color.muted },
  meterBlock: { gap: space.small },
  inlineMeters: { gap: space.small, paddingTop: 4 },
});
