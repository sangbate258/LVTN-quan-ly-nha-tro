import { TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { parseSignedInt } from '@/lib/billing-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  MAX_MONEY_AMOUNT,
  PHONG_STATUS_META,
  adjustRentBatch,
  compareKhuDayNatural,
  formatTenPhongDisplay,
  formatVnd,
  listPhong,
  parseKhuDay,
  parseNonNegativeInt,
  type PhongDto,
} from '@/lib/property-api';

type AdjustMode = 'DAT_GIA_MOI' | 'TANG_GIAM';

export default function AdjustRentScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, refreshHouses } = useNhaTro();
  const { busy, error: serverError, run } = useAuthAction();

  const [rooms, setRooms] = useState<PhongDto[]>([]);
  const [dayFilter, setDayFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [mode, setMode] = useState<AdjustMode>('TANG_GIAM');
  const [giaTriText, setGiaTriText] = useState('');
  const [applyContracts, setApplyContracts] = useState(false);
  const [lyDo, setLyDo] = useState('');
  const [sendNotification, setSendNotification] = useState(true);
  const [tieuDeThongBao, setTieuDeThongBao] = useState('Thông báo điều chỉnh giá thuê phòng');
  const [noiDungThongBao, setNoiDungThongBao] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [localError, setLocalError] = useState('');
  const reqIdRef = useRef(0);
  const savingRef = useRef(false);

  const loadRooms = useCallback(() => {
    if (selectedHouseId === null) {
      setLoading(false);
      return;
    }
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setLoadError('');
    void listPhong(request, selectedHouseId)
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setRooms(res.danhSach);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      loadRooms();
    }, [loadRooms]),
  );

  if (!selectedHouse) {
    return (
      <Screen title="Điều chỉnh giá thuê" hideTitle>
        <EmptyBox title="Chưa chọn nhà trọ" actionTitle="Quay lại" onAction={() => router.back()} />
      </Screen>
    );
  }

  const days = Array.from(
    new Set(rooms.map((r) => parseKhuDay(r.khuDay).day).filter(Boolean)),
  ).sort(compareKhuDayNatural);

  const filteredRooms = rooms.filter((r) =>
    dayFilter === 'ALL' ? true : parseKhuDay(r.khuDay).day === dayFilter,
  );
  const selectedIdSet = new Set(selectedIds);
  const selectedRooms = rooms.filter((r) => selectedIdSet.has(r.maPhong));
  const selectedRentedCount = selectedRooms.filter(
    (r) => r.trangThai === TrangThaiPhong.DANG_THUE,
  ).length;
  const allFilteredSelected =
    filteredRooms.length > 0 && filteredRooms.every((r) => selectedIdSet.has(r.maPhong));

  const parsedDelta = mode === 'TANG_GIAM' ? parseSignedInt(giaTriText) : null;
  const parsedValue =
    mode === 'DAT_GIA_MOI'
      ? parseNonNegativeInt(giaTriText)
      : parsedDelta !== null && Math.abs(parsedDelta) <= MAX_MONEY_AMOUNT
        ? parsedDelta
        : null;

  const previewPriceFor = (current: number): number | null => {
    if (parsedValue === null) return null;
    return mode === 'DAT_GIA_MOI' ? parsedValue : current + parsedValue;
  };

  function toggleRoom(maPhong: number) {
    if (localError) setLocalError('');
    setSelectedIds((prev) =>
      prev.includes(maPhong) ? prev.filter((id) => id !== maPhong) : [...prev, maPhong],
    );
  }

  function toggleSelectAllFiltered() {
    if (localError) setLocalError('');
    const filteredIds = filteredRooms.map((r) => r.maPhong);
    if (allFilteredSelected) {
      const removeSet = new Set(filteredIds);
      setSelectedIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  }

  function handleSave() {
    if (!selectedHouse || busy || savingRef.current) return;
    if (selectedRooms.length === 0) {
      setLocalError('Vui lòng chọn ít nhất một phòng cần điều chỉnh giá thuê.');
      return;
    }
    if (parsedValue === null) {
      setLocalError('Vui lòng nhập số tiền điều chỉnh hợp lệ.');
      return;
    }
    if (mode === 'TANG_GIAM' && parsedValue === 0) {
      setLocalError('Số tiền tăng/giảm phải khác 0.');
      return;
    }
    const invalidRoom = selectedRooms.find((r) => {
      const next = previewPriceFor(r.giaThueNiemYet);
      return next === null || next < 0 || next > MAX_MONEY_AMOUNT;
    });
    if (invalidRoom) {
      setLocalError(
        `${formatTenPhongDisplay(invalidRoom.tenPhong, true)}: Giá thuê sau điều chỉnh không được âm hoặc vượt giới hạn.`,
      );
      return;
    }

    if (selectedRentedCount > 0 && applyContracts && !lyDo.trim()) {
      setLocalError('Vui lòng nhập lý do điều chỉnh giá thuê.');
      return;
    }

    const willNotify = selectedRentedCount > 0 && sendNotification;
    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        await adjustRentBatch(request, selectedHouse.maNhaTro, {
          maPhongList: selectedRooms.map((r) => r.maPhong),
          kieuDieuChinh: mode,
          giaTri: parsedValue,
          apDungHopDongDangThue: selectedRentedCount > 0 ? applyContracts : false,
          ...(selectedRentedCount > 0 && applyContracts
            ? { lyDo: lyDo.trim() }
            : {}),
          guiThongBao: willNotify,
          ...(willNotify && tieuDeThongBao.trim()
            ? { tieuDeThongBao: tieuDeThongBao.trim() }
            : {}),
          ...(willNotify && noiDungThongBao.trim()
            ? { noiDungThongBao: noiDungThongBao.trim() }
            : {}),
        });
        await refreshHouses(selectedHouse.maNhaTro);
        router.back();
      } finally {
        savingRef.current = false;
      }
    });
  }

  return (
    <Screen title="Điều chỉnh giá thuê" hideTitle>
      {loading ? <LoadingBox label="Đang tải danh sách phòng…" /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={loadRooms} /> : null}
      {!loading && !loadError && rooms.length === 0 ? (
        <EmptyBox
          title="Nhà trọ này chưa có phòng nào"
          actionTitle="Quay lại"
          onAction={() => router.back()}
        />
      ) : null}

      {!loading && !loadError && rooms.length > 0 ? (
        <>
          <Card>
            <SectionHeader title="Mức điều chỉnh" />
            <View style={styles.chipRow}>
              <Chip
                label="Tăng / giảm theo số tiền"
                selected={mode === 'TANG_GIAM'}
                disabled={busy}
                onPress={() => {
                  setMode('TANG_GIAM');
                  setGiaTriText('');
                  setLocalError('');
                }}
              />
              <Chip
                label="Đặt giá mới"
                selected={mode === 'DAT_GIA_MOI'}
                disabled={busy}
                onPress={() => {
                  setMode('DAT_GIA_MOI');
                  setGiaTriText('');
                  setLocalError('');
                }}
              />
            </View>

            <TextField
              label={
                mode === 'DAT_GIA_MOI'
                  ? 'Giá thuê mới (đồng / tháng)'
                  : 'Số tiền tăng / giảm (đồng)'
              }
              money={mode === 'TANG_GIAM' ? 'signed' : true}
              placeholder={mode === 'DAT_GIA_MOI' ? 'Ví dụ: 3.000.000' : 'Ví dụ: 200.000 hoặc -100.000'}
              value={giaTriText}
              editable={!busy}
              onChangeText={(val) => {
                setGiaTriText(val);
                if (localError) setLocalError('');
              }}
            />
          </Card>

          {selectedRentedCount > 0 ? (
            <Card>
              <SectionHeader title={`Phòng đang thuê (${selectedRentedCount})`} />
              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <Text style={styles.switchLabel}>Áp dụng cho hợp đồng đang thuê</Text>
                  <Text style={styles.switchHint}>
                    Chỉ tính từ kỳ phiếu tiếp theo và tự ghi nhật ký thay đổi.
                  </Text>
                </View>
                <Switch
                  value={applyContracts}
                  disabled={busy}
                  onValueChange={setApplyContracts}
                  trackColor={{ false: color.inputBorder, true: color.primary }}
                  thumbColor={color.white}
                />
              </View>

              {applyContracts ? (
                <TextField
                  label="Lý do điều chỉnh *"
                  maxLength={255}
                  placeholder="Ví dụ: Điều chỉnh giá điện nước/mặt bằng"
                  value={lyDo}
                  editable={!busy}
                  onChangeText={(val) => {
                    setLyDo(val);
                    if (localError) setLocalError('');
                  }}
                />
              ) : null}

              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <Text style={styles.switchLabel}>Gửi thông báo cho khách thuê</Text>
                  <Text style={styles.switchHint}>
                    Gửi thông báo tới tài khoản khách thuộc các phòng đã chọn.
                  </Text>
                </View>
                <Switch
                  value={sendNotification}
                  disabled={busy}
                  onValueChange={setSendNotification}
                  trackColor={{ false: color.inputBorder, true: color.primary }}
                  thumbColor={color.white}
                />
              </View>

              {sendNotification ? (
                <>
                  <TextField
                    label="Tiêu đề thông báo"
                    maxLength={150}
                    value={tieuDeThongBao}
                    editable={!busy}
                    onChangeText={setTieuDeThongBao}
                  />
                  <TextField
                    label="Nội dung thông báo (tùy chọn)"
                    maxLength={500}
                    placeholder="Để trống để hệ thống tự tạo nội dung theo mức giá mới"
                    value={noiDungThongBao}
                    editable={!busy}
                    onChangeText={setNoiDungThongBao}
                  />
                </>
              ) : null}
            </Card>
          ) : null}

          <SectionHeader
            title={`Chọn phòng (${selectedRooms.length}/${rooms.length})`}
            right={
              <Button
                title={
                  allFilteredSelected
                    ? 'Bỏ chọn'
                    : `Chọn tất cả (${filteredRooms.length})`
                }
                variant="soft"
                compact
                disabled={busy || filteredRooms.length === 0}
                onPress={toggleSelectAllFiltered}
              />
            }
          />

          {days.length >= 2 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollRow}
            >
              <Chip
                label="Tất cả dãy"
                selected={dayFilter === 'ALL'}
                onPress={() => setDayFilter('ALL')}
              />
              {days.map((day) => (
                <Chip
                  key={day}
                  label={day}
                  selected={dayFilter === day}
                  onPress={() => setDayFilter(dayFilter === day ? 'ALL' : day)}
                />
              ))}
            </ScrollView>
          ) : null}

          {filteredRooms.map((room) => {
            const selected = selectedIdSet.has(room.maPhong);
            const nextPrice = selected ? previewPriceFor(room.giaThueNiemYet) : null;
            return (
              <Card
                key={room.maPhong}
                onPress={() => toggleRoom(room.maPhong)}
                style={selected ? styles.cardSelected : undefined}
              >
                <View style={styles.roomRow}>
                  {selected ? (
                    <SymbolView
                      name={{
                        ios: 'checkmark.circle.fill',
                        android: 'check_circle',
                        web: 'check_circle',
                      }}
                      size={22}
                      tintColor={color.primary}
                    />
                  ) : (
                    <View style={styles.circleEmpty} />
                  )}
                  <View style={styles.roomInfo}>
                    <Text style={styles.roomName}>
                      {formatTenPhongDisplay(room.tenPhong)} · {room.khuDay}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.currentPrice}>
                        {formatVnd(room.giaThueNiemYet)}
                      </Text>
                      {nextPrice !== null ? (
                        <Text
                          style={[
                            styles.nextPrice,
                            nextPrice < 0 && styles.nextPriceError,
                          ]}
                        >
                          → {nextPrice < 0 ? 'Giá âm không hợp lệ' : formatVnd(nextPrice)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
                </View>
              </Card>
            );
          })}

          <FormError message={localError || serverError} />
          <Button
            title={
              busy
                ? 'Đang cập nhật…'
                : selectedRooms.length > 0
                  ? `Lưu thay đổi (${selectedRooms.length} phòng)`
                  : 'Lưu thay đổi'
            }
            disabled={busy || selectedRooms.length === 0}
            onPress={handleSave}
          />
          <Button title="Hủy" secondary disabled={busy} onPress={() => router.back()} />
        </>
      ) : null}
    </Screen>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  scrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  switchInfo: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: color.text,
  },
  switchHint: {
    fontSize: 13,
    color: color.subtle,
    lineHeight: 18,
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
  },
  circleEmpty: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: color.inputBorder,
    backgroundColor: color.surface,
  },
  cardSelected: {
    borderColor: color.primary,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    backgroundColor: color.primarySoft,
  },
  roomInfo: {
    flex: 1,
    gap: 3,
  },
  roomName: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  currentPrice: {
    fontSize: 13,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  nextPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  nextPriceError: {
    color: color.error,
  },
});
