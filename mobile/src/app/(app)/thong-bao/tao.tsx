// SCR-52
import { OPERATIONS_CONFIG, TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import { sendThongBaoChung } from '@/lib/operations-api';
import { listPhong, type PhongDto } from '@/lib/property-api';

export default function TaoThongBaoScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const [occupiedRooms, setOccupiedRooms] = useState<PhongDto[]>([]);
  const [phamVi, setPhamVi] = useState<'TAT_CA_PHONG' | 'THEO_PHONG'>('TAT_CA_PHONG');
  const [selectedRoomIds, setSelectedRoomIds] = useState<number[]>([]);
  const [tieuDe, setTieuDe] = useState('');
  const [noiDung, setNoiDung] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) return [] as PhongDto[];
    const res = await listPhong(request, selectedHouseId);
    return res.danhSach.filter((p) => p.trangThai === TrangThaiPhong.DANG_THUE);
  }, [request, selectedHouseId]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchRooms()
      .then((list) => setOccupiedRooms(list))
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchRooms]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchRooms()
        .then((list) => {
          if (!active) return;
          setOccupiedRooms(list);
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

  function toggleRoom(maPhong: number) {
    setSelectedRoomIds((prev) =>
      prev.includes(maPhong) ? prev.filter((id) => id !== maPhong) : [...prev, maPhong],
    );
  }

  async function handleSend() {
    if (selectedHouseId === null) return;
    setSubmitError('');

    const title = tieuDe.trim();
    const content = noiDung.trim();
    if (!title) {
      setSubmitError('Vui lòng nhập tiêu đề thông báo.');
      return;
    }
    if (!content) {
      setSubmitError('Vui lòng nhập nội dung thông báo.');
      return;
    }
    if (phamVi === 'THEO_PHONG' && selectedRoomIds.length === 0) {
      setSubmitError('Vui lòng chọn ít nhất một phòng để gửi thông báo.');
      return;
    }

    setSubmitting(true);
    try {
      await sendThongBaoChung(request, selectedHouseId, {
        tieuDe: title,
        noiDung: content,
        phamVi,
        ...(phamVi === 'THEO_PHONG' ? { danhSachMaPhong: selectedRoomIds } : {}),
      });
      router.replace('/thong-bao/danh-sach');
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen title="Gửi thông báo chung">
      {loading ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && selectedHouse === null ? (
        <EmptyBox title="Chưa có nhà trọ" description="Vui lòng tạo nhà trọ trước." />
      ) : null}

      {!loading && !loadError && selectedHouse !== null ? (
        <Card>
          <Text style={styles.houseLabel}>Nhà trọ: {selectedHouse.tenNhaTro}</Text>

          {occupiedRooms.length === 0 ? (
            <InfoBanner
              tone="warning"
              message="Hiện chưa có phòng nào đang thuê trong nhà trọ này để gửi thông báo."
            />
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Người nhận</Text>
            <View style={styles.chipRow}>
              <Chip
                label="Tất cả phòng đang thuê"
                selected={phamVi === 'TAT_CA_PHONG'}
                disabled={submitting}
                onPress={() => setPhamVi('TAT_CA_PHONG')}
              />
              <Chip
                label="Chọn phòng cụ thể"
                selected={phamVi === 'THEO_PHONG'}
                disabled={submitting}
                onPress={() => setPhamVi('THEO_PHONG')}
              />
            </View>
          </View>

          {phamVi === 'THEO_PHONG' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Chọn phòng ({selectedRoomIds.length})</Text>
              <View style={styles.chipRow}>
                {occupiedRooms.map((room) => (
                  <Chip
                    key={room.maPhong}
                    label={room.tenPhong}
                    selected={selectedRoomIds.includes(room.maPhong)}
                    disabled={submitting}
                    onPress={() => toggleRoom(room.maPhong)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <TextField
            label="Tiêu đề *"
            value={tieuDe}
            onChangeText={setTieuDe}
            placeholder="Ví dụ: Lịch cắt điện bảo trì"
            autoCapitalize="sentences"
            maxLength={OPERATIONS_CONFIG.THONG_BAO_TIEU_DE_MAX_LENGTH}
            editable={!submitting}
          />

          <TextField
            label="Nội dung thông báo *"
            value={noiDung}
            onChangeText={setNoiDung}
            placeholder="Nhập nội dung cần gửi tới khách thuê…"
            multiline
            numberOfLines={4}
            autoCapitalize="sentences"
            maxLength={OPERATIONS_CONFIG.THONG_BAO_NOI_DUNG_MAX_LENGTH}
            editable={!submitting}
            style={styles.multilineInput}
          />

          <FormError message={submitError} />

          <Button
            title={submitting ? 'Đang gửi…' : 'Gửi thông báo'}
            disabled={submitting || occupiedRooms.length === 0}
            onPress={() => void handleSend()}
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
    minHeight: 112,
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
