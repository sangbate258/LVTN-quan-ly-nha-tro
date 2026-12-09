// SCR-52
import { OPERATIONS_CONFIG, TrangThaiPhong, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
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
import { formatTenPhongDisplay, listPhong, type PhongDto } from '@/lib/property-api';

export default function TaoThongBaoScreen() {
  const router = useRouter();
  const { request, session } = useAuth();
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;
  const { selectedHouse, selectedHouseId, loading: houseLoading } = useNhaTro();

  const [occupiedRooms, setOccupiedRooms] = useState<PhongDto[]>([]);
  const [phamVi, setPhamVi] = useState<'TAT_CA_PHONG' | 'THEO_PHONG'>('TAT_CA_PHONG');
  const [selectedRoomIds, setSelectedRoomIds] = useState<number[]>([]);
  const [tieuDe, setTieuDe] = useState('');
  const [noiDung, setNoiDung] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledHouseId, setSettledHouseId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const reqIdRef = useRef(0);
  const submittingRef = useRef(false);

  const isStale = selectedHouseId !== null && settledHouseId !== selectedHouseId;
  const effectiveLoading = houseLoading
    ? true
    : selectedHouseId === null
      ? false
      : loading || isStale;
  const visibleError = isStale ? '' : loadError;
  const visibleRooms = isStale ? [] : occupiedRooms;
  const validRoomIds = selectedRoomIds.filter((id) =>
    visibleRooms.some((r) => r.maPhong === id),
  );

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) return [] as PhongDto[];
    const res = await listPhong(request, selectedHouseId);
    return res.danhSach.filter((p) => p.trangThai === TrangThaiPhong.DANG_THUE);
  }, [request, selectedHouseId]);

  const reload = useCallback(() => {
    if (!isLandlord || houseLoading || selectedHouseId === null) return;
    const reqId = ++reqIdRef.current;
    const targetHouseId = selectedHouseId;
    setLoadError('');
    setLoading(true);
    void fetchRooms()
      .then((list) => {
        if (reqId !== reqIdRef.current) return;
        setOccupiedRooms(list);
        setSelectedRoomIds((prev) => prev.filter((id) => list.some((r) => r.maPhong === id)));
        setSettledHouseId(targetHouseId);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledHouseId(targetHouseId);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchRooms, houseLoading, isLandlord, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      if (!isLandlord || houseLoading || selectedHouseId === null) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetHouseId = selectedHouseId;
      void fetchRooms()
        .then((list) => {
          if (!active || reqId !== reqIdRef.current) return;
          setOccupiedRooms(list);
          setSelectedRoomIds((prev) => prev.filter((id) => list.some((r) => r.maPhong === id)));
          setLoadError('');
          setSettledHouseId(targetHouseId);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledHouseId(targetHouseId);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms, houseLoading, isLandlord, selectedHouseId]),
  );

  function toggleRoom(maPhong: number) {
    setSelectedRoomIds((prev) =>
      prev.includes(maPhong) ? prev.filter((id) => id !== maPhong) : [...prev, maPhong],
    );
  }

  async function handleSend() {
    if (selectedHouseId === null || submittingRef.current || submitting) return;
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
    if (phamVi === 'THEO_PHONG' && validRoomIds.length === 0) {
      setSubmitError('Vui lòng chọn ít nhất một phòng để gửi thông báo.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await sendThongBaoChung(request, selectedHouseId, {
        tieuDe: title,
        noiDung: content,
        phamVi,
        ...(phamVi === 'THEO_PHONG' ? { danhSachMaPhong: validRoomIds } : {}),
      });
      router.dismissTo({ pathname: '/thong-bao/danh-sach', params: { tab: 'DA_GUI' } });
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!isLandlord) {
    return (
      <Screen title="Gửi thông báo chung" hideTitle>
        <AccessUnavailableView
          title="Chỉ dành cho chủ trọ"
          message="Tài khoản khách thuê không có quyền gửi thông báo chung."
        />
      </Screen>
    );
  }

  return (
    <Screen title="Gửi thông báo chung" hideTitle>
      {effectiveLoading ? <LoadingBox /> : null}
      {!effectiveLoading && visibleError ? (
        <ErrorRetryBox message={visibleError} onRetry={reload} />
      ) : null}

      {!effectiveLoading && !houseLoading && !visibleError && selectedHouse === null ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {!effectiveLoading && !visibleError && selectedHouse !== null ? (
        <Card>
          {visibleRooms.length === 0 ? (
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
              <Text style={styles.label}>Chọn phòng ({validRoomIds.length})</Text>
              <View style={styles.chipRow}>
                {visibleRooms.map((room) => (
                  <Chip
                    key={room.maPhong}
                    label={formatTenPhongDisplay(room.tenPhong)}
                    selected={validRoomIds.includes(room.maPhong)}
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
            disabled={submitting || visibleRooms.length === 0}
            onPress={() => void handleSend()}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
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
