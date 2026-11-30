// SCR-45
import { OPERATIONS_CONFIG } from '@lvtn/shared';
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
import { useNhaTro } from '@/lib/nha-tro-context';
import { createSuCoAsLandlord } from '@/lib/operations-api';
import { listPhong, type PhongDto } from '@/lib/property-api';

export default function TaoSuCoScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const [rooms, setRooms] = useState<PhongDto[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [moTa, setMoTa] = useState('');
  const [hinhAnh, setHinhAnh] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) return [] as PhongDto[];
    const res = await listPhong(request, selectedHouseId);
    return res.danhSach;
  }, [request, selectedHouseId]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchRooms()
      .then((list) => {
        setRooms(list);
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
          setRooms(list);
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
    if (selectedHouseId === null || selectedRoomId === null) {
      setSubmitError('Vui lòng chọn phòng xảy ra sự cố.');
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
      const created = await createSuCoAsLandlord(request, selectedHouseId, {
        maPhong: selectedRoomId,
        moTa: trimmed,
        ...(hinhAnh.length > 0 ? { hinhAnh } : {}),
      });
      router.replace(`/su-co/${created.maSuCo}`);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen title="Ghi nhận sự cố">
      {loading ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && selectedHouse === null ? (
        <EmptyBox title="Chưa có nhà trọ" description="Vui lòng tạo nhà trọ trước." />
      ) : null}

      {!loading && !loadError && selectedHouse !== null && rooms.length === 0 ? (
        <EmptyBox
          title="Chưa có phòng nào"
          description="Vui lòng thêm phòng trước khi ghi nhận sự cố."
        />
      ) : null}

      {!loading && !loadError && selectedHouse !== null && rooms.length > 0 ? (
        <Card>
          <Text style={styles.houseLabel}>Nhà trọ: {selectedHouse.tenNhaTro}</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Chọn phòng *</Text>
            <View style={styles.chipRow}>
              {rooms.map((room) => (
                <Chip
                  key={room.maPhong}
                  label={room.tenPhong}
                  selected={selectedRoomId === room.maPhong}
                  disabled={submitting}
                  onPress={() => setSelectedRoomId(room.maPhong)}
                />
              ))}
            </View>
          </View>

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
            title={submitting ? 'Đang lưu…' : 'Ghi nhận sự cố'}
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
