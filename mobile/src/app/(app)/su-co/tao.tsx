// SCR-45
import {
  OPERATIONS_CONFIG,
  TrangThaiHopDong,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { listHopDongKhachThue, type HopDongSummaryDto } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import { createSuCoAsLandlord, createSuCoAsTenant } from '@/lib/operations-api';
import { formatTenPhongDisplay, listPhong, type PhongDto } from '@/lib/property-api';

interface RoomOption {
  maPhong: number;
  label: string;
}

export default function TaoSuCoScreen() {
  const router = useRouter();
  const { request, session } = useAuth();
  const { selectedHouse, selectedHouseId, loading: houseLoading } = useNhaTro();

  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;

  const [roomOptions, setRoomOptions] = useState<RoomOption[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [moTa, setMoTa] = useState('');
  const [hinhAnh, setHinhAnh] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const reqIdRef = useRef(0);
  const submittingRef = useRef(false);

  const scopeKey = isLandlord ? `L:${selectedHouseId ?? 'none'}` : 'T';
  const needsFetch = !isLandlord || selectedHouseId !== null;
  const isStale = needsFetch && settledKey !== scopeKey;
  const effectiveLoading =
    isLandlord && houseLoading
      ? true
      : isLandlord && selectedHouseId === null
        ? false
        : loading || isStale;
  const visibleError = isStale ? '' : loadError;
  const visibleRoomOptions = isStale ? [] : roomOptions;
  const effectiveSelectedRoomId = visibleRoomOptions.some((r) => r.maPhong === selectedRoomId)
    ? selectedRoomId
    : (visibleRoomOptions[0]?.maPhong ?? null);

  const fetchRooms = useCallback(async (): Promise<RoomOption[]> => {
    if (isLandlord) {
      if (selectedHouseId === null) return [];
      const res = await listPhong(request, selectedHouseId);
      return res.danhSach.map((r: PhongDto) => ({
        maPhong: r.maPhong,
        label: formatTenPhongDisplay(r.tenPhong),
      }));
    }
    const res = await listHopDongKhachThue(request);
    const activeContracts = res.danhSach.filter(
      (hd: HopDongSummaryDto) => hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC,
    );
    const hasMultipleTenantHouses = new Set(activeContracts.map((hd) => hd.tenNhaTro)).size >= 2;
    return activeContracts.map((hd) => ({
      maPhong: hd.maPhong,
      label: `${formatTenPhongDisplay(hd.tenPhong)}${hasMultipleTenantHouses ? ` · ${hd.tenNhaTro}` : ''}`,
    }));
  }, [isLandlord, request, selectedHouseId]);

  const reload = useCallback(() => {
    if (isLandlord && (houseLoading || selectedHouseId === null)) return;
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    setLoadError('');
    setLoading(true);
    void fetchRooms()
      .then((list) => {
        if (reqId !== reqIdRef.current) return;
        setRoomOptions(list);
        setSelectedRoomId((prev) =>
          prev !== null && list.some((r) => r.maPhong === prev) ? prev : (list[0]?.maPhong ?? null),
        );
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchRooms, houseLoading, isLandlord, scopeKey, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      if (isLandlord && (houseLoading || selectedHouseId === null)) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      void fetchRooms()
        .then((list) => {
          if (!active || reqId !== reqIdRef.current) return;
          setRoomOptions(list);
          setSelectedRoomId((prev) =>
            prev !== null && list.some((r) => r.maPhong === prev)
              ? prev
              : (list[0]?.maPhong ?? null),
          );
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms, houseLoading, isLandlord, scopeKey, selectedHouseId]),
  );

  async function handleSubmit() {
    if (submittingRef.current || submitting || uploading) return;
    if (effectiveSelectedRoomId === null) {
      setSubmitError('Vui lòng chọn phòng xảy ra sự cố.');
      return;
    }
    if (isLandlord && selectedHouseId === null) {
      setSubmitError('Vui lòng chọn nhà trọ trước.');
      return;
    }
    const trimmed = moTa.trim();
    if (!trimmed) {
      setSubmitError('Vui lòng nhập mô tả sự cố.');
      return;
    }

    setSubmitError('');
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const payload = {
        maPhong: effectiveSelectedRoomId,
        moTa: trimmed,
        ...(hinhAnh.length > 0 ? { hinhAnh } : {}),
      };
      const created = isLandlord
        ? await createSuCoAsLandlord(request, selectedHouseId!, payload)
        : await createSuCoAsTenant(request, payload);
      router.replace(`/su-co/${created.maSuCo}`);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const singleOption = visibleRoomOptions.length === 1 ? visibleRoomOptions[0] : null;

  return (
    <Screen title="Báo sự cố mới" hideTitle>
      {effectiveLoading ? <LoadingBox /> : null}
      {!effectiveLoading && visibleError ? (
        <ErrorRetryBox message={visibleError} onRetry={reload} />
      ) : null}

      {!effectiveLoading && !visibleError && isLandlord && selectedHouse === null ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {!effectiveLoading &&
      !visibleError &&
      (!isLandlord || selectedHouse !== null) &&
      visibleRoomOptions.length === 0 ? (
        <EmptyBox
          title={isLandlord ? 'Chưa có phòng nào' : 'Chưa có phòng đang thuê'}
          description={
            isLandlord
              ? 'Vui lòng thêm phòng trước khi ghi nhận sự cố.'
              : 'Bạn cần có hợp đồng đang hiệu lực để gửi yêu cầu sự cố.'
          }
        />
      ) : null}

      {!effectiveLoading &&
      !visibleError &&
      (!isLandlord || selectedHouse !== null) &&
      visibleRoomOptions.length > 0 ? (
        <Card>
          {!isLandlord && singleOption ? (
            <Text style={styles.houseLabel}>Phòng: {singleOption.label}</Text>
          ) : (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Chọn phòng *</Text>
              <View style={styles.chipRow}>
                {visibleRoomOptions.map((opt) => (
                  <Chip
                    key={opt.maPhong}
                    label={opt.label}
                    selected={effectiveSelectedRoomId === opt.maPhong}
                    disabled={submitting || uploading}
                    onPress={() => setSelectedRoomId(opt.maPhong)}
                  />
                ))}
              </View>
            </View>
          )}

          <TextField
            label="Mô tả sự cố *"
            value={moTa}
            onChangeText={setMoTa}
            placeholder="Ví dụ: Hỏng vòi nước, rò điện, kẹt khóa cửa…"
            multiline
            numberOfLines={4}
            autoCapitalize="sentences"
            maxLength={OPERATIONS_CONFIG.SU_CO_MO_TA_MAX_LENGTH}
            editable={!submitting}
            style={styles.multilineInput}
          />

          <ImageAttachmentList
            label={`Ảnh đính kèm (tối đa ${OPERATIONS_CONFIG.SU_CO_MAX_IMAGES} ảnh)`}
            paths={hinhAnh}
            folder="su-co"
            maxImages={OPERATIONS_CONFIG.SU_CO_MAX_IMAGES}
            editable={!submitting}
            disabled={submitting}
            onUploadingChange={setUploading}
            onChange={setHinhAnh}
          />

          <FormError message={submitError} />

          <Button
            title={
              uploading
                ? 'Đang tải ảnh lên…'
                : submitting
                  ? 'Đang gửi…'
                  : isLandlord
                    ? 'Ghi nhận sự cố'
                    : 'Gửi yêu cầu sự cố'
            }
            disabled={submitting || uploading}
            onPress={() => void handleSubmit()}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  houseLabel: { fontSize: 15, fontWeight: '600', color: color.muted },
  fieldGroup: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  multilineInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    backgroundColor: color.white,
    paddingHorizontal: space.medium,
    paddingVertical: space.small + 4,
    fontSize: font.body,
    color: color.text,
    textAlignVertical: 'top',
  },
});
