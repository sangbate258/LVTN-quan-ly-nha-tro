import { BILLING_CONFIG, LoaiGhiNhanChiSo, TrangThaiDuyet } from '@lvtn/shared';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageAttachmentList, ModalOverlayHost } from '@/components/image-attachment-list';
import { Chip, InfoBanner } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatKyThangVi,
  submitTenantChiSo,
  type ChiSoHistoryItemDto,
  type ChiSoRowDto,
} from '@/lib/billing-api';
import { parseStrictNonNegativeInt } from '@/lib/property-api';

interface InitialMeterValues {
  chiSoDien: number | null;
  chiSoNuoc: number | null;
}

function findPeriodicReading(
  meterHistory: ChiSoHistoryItemDto[],
  kyThang: string,
): ChiSoHistoryItemDto | null {
  return (
    meterHistory.find(
      (item) => item.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && item.kyThang === kyThang,
    ) ?? null
  );
}

function isEditableReading(reading: ChiSoHistoryItemDto | null): reading is ChiSoHistoryItemDto {
  return (
    reading !== null &&
    (reading.trangThai === TrangThaiDuyet.CHO_DUYET ||
      reading.trangThai === TrangThaiDuyet.TU_CHOI)
  );
}

function resolvePrevOfficialValue(
  meterHistory: ChiSoHistoryItemDto[],
  initialMeters: InitialMeterValues | null,
  selectedKy: string,
  existingReading: ChiSoHistoryItemDto | null,
  kind: 'dien' | 'nuoc',
): number | null {
  const precomputed =
    kind === 'dien' ? existingReading?.chiSoDienTruoc : existingReading?.chiSoNuocTruoc;
  if (precomputed !== undefined && precomputed !== null) {
    return precomputed;
  }

  const field = kind === 'dien' ? 'chiSoDien' : 'chiSoNuoc';
  const priorApproved = meterHistory
    .filter(
      (item) =>
        item.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY &&
        (item.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET &&
        item.kyThang !== null &&
        item.kyThang < selectedKy &&
        item[field] !== null,
    )
    .sort(
      (a, b) =>
        b.kyThang!.localeCompare(a.kyThang!) ||
        b.ngayGhi.localeCompare(a.ngayGhi) ||
        b.maChiSo - a.maChiSo,
    );

  if (priorApproved.length > 0) {
    return priorApproved[0]![field];
  }

  const initialReading = meterHistory.find(
    (item) => item.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU && item[field] !== null,
  );
  if (initialReading) {
    return initialReading[field];
  }

  return initialMeters?.[field] ?? null;
}

export function TenantMeterSubmitModal({
  visible,
  maHopDong,
  availablePeriods,
  initialKyThang,
  canDien,
  canNuoc,
  meterHistory,
  initialMeters,
  onClose,
  onSubmitted,
}: {
  visible: boolean;
  maHopDong: number;
  availablePeriods: string[];
  initialKyThang: string;
  canDien: boolean;
  canNuoc: boolean;
  meterHistory: ChiSoHistoryItemDto[];
  initialMeters: InitialMeterValues | null;
  onClose: () => void;
  onSubmitted: (saved: ChiSoRowDto) => void;
}) {
  if (!visible) return null;
  const periods = availablePeriods.length > 0 ? availablePeriods : [initialKyThang];
  return (
    <TenantMeterSubmitContent
      maHopDong={maHopDong}
      availablePeriods={periods}
      initialKyThang={initialKyThang}
      canDien={canDien}
      canNuoc={canNuoc}
      meterHistory={meterHistory}
      initialMeters={initialMeters}
      onClose={onClose}
      onSubmitted={onSubmitted}
    />
  );
}

function TenantMeterSubmitContent({
  maHopDong,
  availablePeriods,
  initialKyThang,
  canDien,
  canNuoc,
  meterHistory,
  initialMeters,
  onClose,
  onSubmitted,
}: {
  maHopDong: number;
  availablePeriods: string[];
  initialKyThang: string;
  canDien: boolean;
  canNuoc: boolean;
  meterHistory: ChiSoHistoryItemDto[];
  initialMeters: InitialMeterValues | null;
  onClose: () => void;
  onSubmitted: (saved: ChiSoRowDto) => void;
}) {
  const { request } = useAuth();
  const [selectedKy, setSelectedKy] = useState(initialKyThang);
  const existingReading = findPeriodicReading(meterHistory, selectedKy);
  const isResubmit = isEditableReading(existingReading);
  const isLockedOfficial =
    existingReading !== null &&
    (existingReading.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET;

  const prevDien = resolvePrevOfficialValue(
    meterHistory,
    initialMeters,
    selectedKy,
    existingReading,
    'dien',
  );
  const prevNuoc = resolvePrevOfficialValue(
    meterHistory,
    initialMeters,
    selectedKy,
    existingReading,
    'nuoc',
  );

  const initialExisting = findPeriodicReading(meterHistory, initialKyThang);
  const initialResubmit = isEditableReading(initialExisting);

  const [chiSoDienText, setChiSoDienText] = useState(
    initialResubmit && initialExisting.chiSoDien !== null ? String(initialExisting.chiSoDien) : '',
  );
  const [chiSoNuocText, setChiSoNuocText] = useState(
    initialResubmit && initialExisting.chiSoNuoc !== null ? String(initialExisting.chiSoNuoc) : '',
  );
  const [hinhAnhDien, setHinhAnhDien] = useState<string[]>(
    initialResubmit ? initialExisting.hinhAnhDien : [],
  );
  const [hinhAnhNuoc, setHinhAnhNuoc] = useState<string[]>(
    initialResubmit ? initialExisting.hinhAnhNuoc : [],
  );
  const [uploadingDien, setUploadingDien] = useState(false);
  const [uploadingNuoc, setUploadingNuoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const dismissOverlayRef = useRef<() => boolean>(() => false);

  function selectPeriod(nextKy: string) {
    if (saving || uploadingDien || uploadingNuoc || nextKy === selectedKy) return;
    const nextExisting = findPeriodicReading(meterHistory, nextKy);
    const nextResubmit = isEditableReading(nextExisting);
    setSelectedKy(nextKy);
    setChiSoDienText(
      nextResubmit && nextExisting.chiSoDien !== null ? String(nextExisting.chiSoDien) : '',
    );
    setChiSoNuocText(
      nextResubmit && nextExisting.chiSoNuoc !== null ? String(nextExisting.chiSoNuoc) : '',
    );
    setHinhAnhDien(nextResubmit ? nextExisting.hinhAnhDien : []);
    setHinhAnhNuoc(nextResubmit ? nextExisting.hinhAnhNuoc : []);
    setError('');
  }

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
        kyThang: selectedKy,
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
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        if (!saving && !uploadingImage) onClose();
      }}
      wrapHost={(content) => (
        <ModalOverlayHost dismissRef={dismissOverlayRef}>{content}</ModalOverlayHost>
      )}
    >
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Gửi chỉ số · {formatKyThangVi(selectedKy)}
        </Text>
        <Body>
          Chủ trọ sẽ kiểm tra và bấm duyệt để chốt chỉ số chính thức trước khi tính hóa đơn.
        </Body>

        {availablePeriods.length > 1 ? (
          <View style={styles.periodGroup}>
            <Body>Chọn kỳ chốt chỉ số</Body>
            <View style={styles.periodRow}>
              {availablePeriods.map((period, idx) => (
                <Chip
                  key={period}
                  label={
                    availablePeriods.length === 2 && idx === 0
                      ? `${formatKyThangVi(period)} (kỳ trước)`
                      : formatKyThangVi(period)
                  }
                  selected={selectedKy === period}
                  onPress={() => selectPeriod(period)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {isLockedOfficial ? (
          <InfoBanner
            tone="warning"
            message={`Chỉ số ${formatKyThangVi(selectedKy)} đã được Chủ trọ chốt chính thức nên không thể gửi lại.`}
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
      </View>
    </DialogModal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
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
  periodGroup: {
    gap: 6,
  },
  periodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
});
