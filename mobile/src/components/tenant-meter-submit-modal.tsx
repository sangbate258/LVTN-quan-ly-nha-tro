import { BILLING_CONFIG, TrangThaiDuyet } from '@lvtn/shared';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageAttachmentList, ModalOverlayHost } from '@/components/image-attachment-list';
import { InfoBanner } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  currentKyThangVN,
  formatKyThangVi,
  submitTenantChiSo,
  type ChiSoHistoryItemDto,
  type ChiSoRowDto,
} from '@/lib/billing-api';
import { parseStrictNonNegativeInt } from '@/lib/property-api';

export function TenantMeterSubmitModal({
  visible,
  maHopDong,
  kyThang = currentKyThangVN(),
  canDien,
  canNuoc,
  prevDien,
  prevNuoc,
  existingReading,
  onClose,
  onSubmitted,
}: {
  visible: boolean;
  maHopDong: number;
  kyThang?: string;
  canDien: boolean;
  canNuoc: boolean;
  prevDien: number | null;
  prevNuoc: number | null;
  existingReading: ChiSoHistoryItemDto | null;
  onClose: () => void;
  onSubmitted: (saved: ChiSoRowDto) => void;
}) {
  if (!visible) return null;
  return (
    <TenantMeterSubmitContent
      maHopDong={maHopDong}
      kyThang={kyThang}
      canDien={canDien}
      canNuoc={canNuoc}
      prevDien={prevDien}
      prevNuoc={prevNuoc}
      existingReading={existingReading}
      onClose={onClose}
      onSubmitted={onSubmitted}
    />
  );
}

function TenantMeterSubmitContent({
  maHopDong,
  kyThang,
  canDien,
  canNuoc,
  prevDien,
  prevNuoc,
  existingReading,
  onClose,
  onSubmitted,
}: {
  maHopDong: number;
  kyThang: string;
  canDien: boolean;
  canNuoc: boolean;
  prevDien: number | null;
  prevNuoc: number | null;
  existingReading: ChiSoHistoryItemDto | null;
  onClose: () => void;
  onSubmitted: (saved: ChiSoRowDto) => void;
}) {
  const { request } = useAuth();
  const isResubmit =
    existingReading !== null &&
    (existingReading.trangThai === TrangThaiDuyet.CHO_DUYET ||
      existingReading.trangThai === TrangThaiDuyet.TU_CHOI);
  const isLockedOfficial =
    existingReading !== null &&
    (existingReading.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET;

  const [chiSoDienText, setChiSoDienText] = useState(
    isResubmit && existingReading.chiSoDien !== null ? String(existingReading.chiSoDien) : '',
  );
  const [chiSoNuocText, setChiSoNuocText] = useState(
    isResubmit && existingReading.chiSoNuoc !== null ? String(existingReading.chiSoNuoc) : '',
  );
  const [hinhAnhDien, setHinhAnhDien] = useState<string[]>(
    isResubmit ? existingReading.hinhAnhDien : [],
  );
  const [hinhAnhNuoc, setHinhAnhNuoc] = useState<string[]>(
    isResubmit ? existingReading.hinhAnhNuoc : [],
  );
  const [uploadingDien, setUploadingDien] = useState(false);
  const [uploadingNuoc, setUploadingNuoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const dismissOverlayRef = useRef<() => boolean>(() => false);

  const uploadingImage = uploadingDien || uploadingNuoc;
  const parsedDien = chiSoDienText.trim() ? parseStrictNonNegativeInt(chiSoDienText) : null;
  const dienDelta =
    parsedDien !== null && prevDien !== null && parsedDien >= prevDien
      ? parsedDien - prevDien
      : null;
  const parsedNuoc = chiSoNuocText.trim() ? parseStrictNonNegativeInt(chiSoNuocText) : null;
  const nuocDelta =
    parsedNuoc !== null && prevNuoc !== null && parsedNuoc >= prevNuoc
      ? parsedNuoc - prevNuoc
      : null;

  async function handleSubmit() {
    if (savingRef.current || saving || isLockedOfficial) return;
    setError('');

    let nextDien: number | null = null;
    if (canDien) {
      nextDien = parseStrictNonNegativeInt(chiSoDienText);
      if (nextDien === null || nextDien > 99_999_999) {
        setError('Vui lòng nhập chỉ số điện là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (prevDien !== null && nextDien < prevDien) {
        setError(`Chỉ số điện mới (${nextDien}) không được nhỏ hơn kỳ trước (${prevDien}).`);
        return;
      }
    }

    let nextNuoc: number | null = null;
    if (canNuoc) {
      nextNuoc = parseStrictNonNegativeInt(chiSoNuocText);
      if (nextNuoc === null || nextNuoc > 99_999_999) {
        setError('Vui lòng nhập chỉ số nước là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (prevNuoc !== null && nextNuoc < prevNuoc) {
        setError(`Chỉ số nước mới (${nextNuoc}) không được nhỏ hơn kỳ trước (${prevNuoc}).`);
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await submitTenantChiSo(request, maHopDong, {
        kyThang,
        ...(canDien ? { chiSoDien: nextDien, hinhAnhDien } : {}),
        ...(canNuoc ? { chiSoNuoc: nextNuoc, hinhAnhNuoc } : {}),
      });
      onSubmitted(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <DialogModal
      maxWidth={460}
      scrollable={false}
      fixedLayout
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        if (!saving && !uploadingImage) onClose();
      }}
      wrapHost={(content) => (
        <ModalOverlayHost dismissRef={dismissOverlayRef}>{content}</ModalOverlayHost>
      )}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" style={styles.title}>
          Gửi chỉ số · {formatKyThangVi(kyThang)}
        </Text>
        <Body>
          Chủ trọ sẽ kiểm tra và bấm duyệt để chốt chỉ số chính thức trước khi tính hóa đơn.
        </Body>

        {isLockedOfficial ? (
          <InfoBanner
            tone="warning"
            message={`Chỉ số ${formatKyThangVi(kyThang)} đã được Chủ trọ chốt chính thức nên không thể gửi lại.`}
          />
        ) : existingReading?.trangThai === TrangThaiDuyet.TU_CHOI ? (
          <InfoBanner
            tone="warning"
            message={
              existingReading.lyDoTuChoi
                ? `Lần gửi trước bị từ chối: ${existingReading.lyDoTuChoi}. Bạn có thể chỉnh sửa và gửi lại.`
                : 'Lần gửi trước bị từ chối. Bạn có thể chỉnh sửa và gửi lại.'
            }
          />
        ) : existingReading?.trangThai === TrangThaiDuyet.CHO_DUYET ? (
          <InfoBanner message="Bạn đã gửi chỉ số kỳ này (đang chờ duyệt). Lưu mới sẽ cập nhật lại thông tin đã gửi." />
        ) : null}

        {canDien ? (
          <View style={styles.group}>
            <Text style={styles.groupTitle}>Công tơ điện</Text>
            <Body>Chỉ số kỳ trước đã chốt: {prevDien ?? 'Chưa có'}</Body>
            <TextField
              label="Chỉ số điện hiện tại *"
              value={chiSoDienText}
              onChangeText={setChiSoDienText}
              keyboardType="number-pad"
              editable={!isLockedOfficial && !saving}
              placeholder="Nhập số công tơ điện"
            />
            {dienDelta !== null ? <Body>Tiêu thụ tạm tính: +{dienDelta} kWh</Body> : null}
            <ImageAttachmentList
              label="Ảnh công tơ điện (tùy chọn)"
              paths={hinhAnhDien}
              folder="chi-so"
              maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
              editable={!isLockedOfficial}
              disabled={saving}
              emptyText="Chưa đính kèm ảnh công tơ điện."
              onUploadingChange={setUploadingDien}
              onChange={setHinhAnhDien}
            />
          </View>
        ) : null}

        {canNuoc ? (
          <View style={styles.group}>
            <Text style={styles.groupTitle}>Công tơ nước</Text>
            <Body>Chỉ số kỳ trước đã chốt: {prevNuoc ?? 'Chưa có'}</Body>
            <TextField
              label="Chỉ số nước hiện tại *"
              value={chiSoNuocText}
              onChangeText={setChiSoNuocText}
              keyboardType="number-pad"
              editable={!isLockedOfficial && !saving}
              placeholder="Nhập số đồng hồ nước"
            />
            {nuocDelta !== null ? <Body>Tiêu thụ tạm tính: +{nuocDelta} m³</Body> : null}
            <ImageAttachmentList
              label="Ảnh đồng hồ nước (tùy chọn)"
              paths={hinhAnhNuoc}
              folder="chi-so"
              maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
              editable={!isLockedOfficial}
              disabled={saving}
              emptyText="Chưa đính kèm ảnh đồng hồ nước."
              onUploadingChange={setUploadingNuoc}
              onChange={setHinhAnhNuoc}
            />
          </View>
        ) : null}

        <FormError message={error} />

        <View style={styles.actions}>
          {!isLockedOfficial && (canDien || canNuoc) ? (
            <Button
              title={
                saving
                  ? 'Đang gửi…'
                  : uploadingImage
                    ? 'Đang tải ảnh…'
                    : isResubmit
                      ? 'Gửi lại chỉ số'
                      : 'Gửi chỉ số chờ duyệt'
              }
              disabled={saving || uploadingImage}
              onPress={() => void handleSubmit()}
            />
          ) : null}
          <Button
            title="Đóng"
            variant="secondary"
            disabled={saving || uploadingImage}
            onPress={onClose}
          />
        </View>
      </ScrollView>
    </DialogModal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  scroll: {
    maxHeight: 540,
  },
  content: {
    gap: space.medium,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
  },
  group: {
    gap: space.small,
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: color.text,
  },
  actions: {
    gap: space.small,
  },
});
