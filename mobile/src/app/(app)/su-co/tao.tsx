// SCR-45
import {
  OPERATIONS_CONFIG,
  TrangThaiHopDong,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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
import { listPhong, type PhongDto } from '@/lib/property-api';

interface RoomOption {
  maPhong: number;
  label: string;
}

export default function TaoSuCoScreen() {
  const router = useRouter();
  const { request, session } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;

  const [roomOptions, setRoomOptions] = useState<RoomOption[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [moTa, setMoTa] = useState('');
  const [hinhAnh, setHinhAnh] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchRooms = useCallback(async (): Promise<RoomOption[]> => {
    if (isLandlord) {
      if (selectedHouseId === null) return [];
      const res = await listPhong(request, selectedHouseId);
      return res.danhSach.map((r: PhongDto) => ({
        maPhong: r.maPhong,
        label: r.tenPhong,
      }));
    }
    const res = await listHopDongKhachThue(request);
    return res.danhSach
      .filter((hd: HopDongSummaryDto) => hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC)
      .map((hd) => ({
        maPhong: hd.maPhong,
        label: `${hd.tenPhong} · ${hd.tenNhaTro}`,
      }));
  }, [isLandlord, request, selectedHouseId]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchRooms()
      .then((list) => {
        setRoomOptions(list);
        setSelectedRoomId((prev) =>
          prev !== null && list.some((r) => r.maPhong === prev) ? prev : (list[0]?.maPhong ?? null),
        );
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchRooms]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchRooms()
        .then((list) => {
          if (!active) return;
          setRoomOptions(list);
          setSelectedRoomId((prev) =>
            prev !== null && list.some((r) => r.maPhong === prev)
              ? prev
              : (list[0]?.maPhong ?? null),
          );
          setLoadError('');
        })
        .catch((err) => {
          if (active) setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms]),
  );

  async function handleSubmit() {
    if (selectedRoomId === null) {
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
    setSubmitting(true);
    try {
      const payload = {
        maPhong: selectedRoomId,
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
      setSubmitting(false);
    }
  }

  const singleOption = roomOptions.length === 1 ? roomOptions[0] : null;

  return (
    <Screen title="Báo sự cố mới">
      {loading ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && isLandlord && selectedHouse === null ? (
        <EmptyBox title="Chưa có nhà trọ" description="Vui lòng tạo nhà trọ trước." />
      ) : null}

      {!loading &&
      !loadError &&
      (!isLandlord || selectedHouse !== null) &&
      roomOptions.length === 0 ? (
        <EmptyBox
          title={isLandlord ? 'Chưa có phòng nào' : 'Chưa có phòng đang thuê'}
          description={
            isLandlord
              ? 'Vui lòng thêm phòng trước khi ghi nhận sự cố.'
              : 'Bạn cần có hợp đồng đang hiệu lực để gửi yêu cầu sự cố.'
          }
        />
      ) : null}

      {!loading && !loadError && (!isLandlord || selectedHouse !== null) && roomOptions.length > 0 ? (
        <Card>
          {isLandlord && selectedHouse ? (
            <Text style={styles.houseLabel}>Nhà trọ: {selectedHouse.tenNhaTro}</Text>
          ) : null}

          {!isLandlord && singleOption ? (
            <Text style={styles.houseLabel}>Phòng: {singleOption.label}</Text>
          ) : (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Chọn phòng *</Text>
              <View style={styles.chipRow}>
                {roomOptions.map((opt) => (
                  <Chip
                    key={opt.maPhong}
                    label={opt.label}
                    selected={selectedRoomId === opt.maPhong}
                    disabled={submitting}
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
            editable
            disabled={submitting}
            onChange={setHinhAnh}
          />

          <FormError message={submitError} />

          <Button
            title={submitting ? 'Đang gửi…' : isLandlord ? 'Ghi nhận sự cố' : 'Gửi yêu cầu sự cố'}
            disabled={submitting}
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
