import { TrangThaiPhong, collapseSpaces, normalizeCompareText } from '@lvtn/shared';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, DialogModal, FormError, TextField, theme } from '@/components/auth-ui';
import { Chip, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import {
  KHU_DAY_TANG_SEPARATOR,
  compareKhuDayNatural,
  deleteZone,
  parseKhuDay,
  renameDay,
  renameTang,
  type PhongDto,
  type RenameDayResult,
  type RenameTangResult,
} from '@/lib/property-api';

function buildPrefixPreview(prefix: string, sampleRoomNames: string[]): string {
  const numbered = sampleRoomNames
    .map((raw) => {
      const trimmed = raw.trim();
      const match = trimmed.match(/^(.*?)([0-9]+)$/);
      return match?.[2] ? { orig: trimmed, digits: match[2] } : null;
    })
    .filter((item): item is { orig: string; digits: string } => item !== null)
    .slice(0, 2);

  if (numbered.length > 0) {
    return `Ví dụ: ${numbered.map((item) => `${item.orig} → ${prefix}${item.digits}`).join(', ')}`;
  }
  return `Ví dụ: A01 → ${prefix}01, A03 → ${prefix}03`;
}

function getFloorsInDay(day: string, rooms: PhongDto[]): string[] {
  const floorSet = new Set<string>();
  for (const r of rooms) {
    const parsed = parseKhuDay(r.khuDay);
    if (parsed.day === day && parsed.tang) {
      floorSet.add(parsed.tang);
    }
  }
  return Array.from(floorSet).sort(compareKhuDayNatural);
}

export function RenameDayModal({
  maNhaTro,
  days,
  initialDay,
  initialTab = 'day',
  initialFloor = null,
  rooms = [],
  sampleRoomsByDay = {},
  onCancel,
  onSaved,
  onFloorRenamed,
  onDeleted,
}: {
  maNhaTro: number;
  days: string[];
  initialDay: string;
  initialTab?: 'day' | 'floor';
  initialFloor?: string | null;
  rooms?: PhongDto[];
  sampleRoomsByDay?: Record<string, string[]>;
  onCancel: () => void;
  onSaved: (result: RenameDayResult) => void;
  onFloorRenamed?: (result: RenameTangResult) => void;
  onDeleted?: (result: {
    deletedCount: number;
    scope: 'day' | 'floor';
    day: string;
    floor?: string | null;
  }) => void;
}) {
  const { request } = useAuth();
  const { busy, error: serverError, run, setError: setServerError } = useAuthAction();
  const savingRef = useRef(false);

  const initialFloors = getFloorsInDay(initialDay, rooms);
  const resolvedInitFloor =
    initialFloor && initialFloors.includes(initialFloor)
      ? initialFloor
      : (initialFloors[0] ?? null);

  const [tab, setTab] = useState<'day' | 'floor'>(
    initialTab === 'floor' && resolvedInitFloor ? 'floor' : 'day',
  );
  const [tenDayCu, setTenDayCu] = useState(initialDay);
  const [tenDayMoi, setTenDayMoi] = useState(initialDay);
  const [tienToPhongMoi, setTienToPhongMoi] = useState('');
  const [tenTangCu, setTenTangCu] = useState(resolvedInitFloor ?? '');
  const [tenTangMoi, setTenTangMoi] = useState(resolvedInitFloor ?? '');
  const [confirmDeleteScope, setConfirmDeleteScope] = useState<'day' | 'floor' | null>(null);
  const [localError, setLocalError] = useState('');

  const floorsInSelectedDay = getFloorsInDay(tenDayCu, rooms);
  const hasAnyFloors = days.some((d) => getFloorsInDay(d, rooms).length > 0);
  const activeFloor = floorsInSelectedDay.includes(tenTangCu)
    ? tenTangCu
    : (floorsInSelectedDay[0] ?? '');

  const dayRooms = rooms.filter((r) => parseKhuDay(r.khuDay).day === tenDayCu);
  const dayBlockedCount = dayRooms.filter(
    (r) =>
      r.trangThai === TrangThaiPhong.DANG_THUE ||
      r.trangThai === TrangThaiPhong.DA_GIU_CHO,
  ).length;
  const dayHasHistory = dayRooms.some((r) => r.coDuLieuLichSu);

  const floorRooms = activeFloor
    ? dayRooms.filter((r) => parseKhuDay(r.khuDay).tang === activeFloor)
    : [];
  const floorBlockedCount = floorRooms.filter(
    (r) =>
      r.trangThai === TrangThaiPhong.DANG_THUE ||
      r.trangThai === TrangThaiPhong.DA_GIU_CHO,
  ).length;
  const floorHasHistory = floorRooms.some((r) => r.coDuLieuLichSu);

  function selectDay(day: string) {
    setTenDayCu(day);
    setTenDayMoi(day);
    const nextFloors = getFloorsInDay(day, rooms);
    const nextFirstFloor = nextFloors[0] ?? '';
    setTenTangCu(nextFirstFloor);
    setTenTangMoi(nextFirstFloor);
    if (!nextFirstFloor && tab === 'floor') {
      setTab('day');
    }
    setConfirmDeleteScope(null);
    setLocalError('');
    setServerError('');
  }

  function selectFloor(floor: string) {
    setTenTangCu(floor);
    setTenTangMoi(floor);
    setConfirmDeleteScope(null);
    setLocalError('');
    setServerError('');
  }

  function handleSaveDay() {
    if (busy || savingRef.current) return;
    const trimmedNewDay = collapseSpaces(tenDayMoi);
    const trimmedPrefix = tienToPhongMoi.trim();

    if (!trimmedNewDay) {
      setLocalError('Vui lòng nhập tên dãy mới.');
      return;
    }
    if (trimmedNewDay.includes(KHU_DAY_TANG_SEPARATOR)) {
      setLocalError(`Tên dãy không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`);
      return;
    }
    if (trimmedNewDay === tenDayCu && !trimmedPrefix) {
      setLocalError('Vui lòng đổi tên dãy hoặc nhập tiền tố tên phòng mới.');
      return;
    }
    if (normalizeCompareText(trimmedNewDay) !== normalizeCompareText(tenDayCu)) {
      const dupDay = days.find(
        (d) => d !== tenDayCu && normalizeCompareText(d) === normalizeCompareText(trimmedNewDay),
      );
      if (dupDay) {
        setLocalError(`Tên dãy "${dupDay}" đã tồn tại trong nhà trọ.`);
        return;
      }
    }

    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        const res = await renameDay(request, maNhaTro, {
          tenDayCu,
          tenDayMoi: trimmedNewDay,
          tienToPhongMoi: trimmedPrefix || null,
        });
        onSaved(res);
      } finally {
        savingRef.current = false;
      }
    });
  }

  function handleSaveFloor() {
    if (busy || savingRef.current || !activeFloor) return;
    const trimmedNewFloor = collapseSpaces(tenTangMoi);
    if (!trimmedNewFloor) {
      setLocalError('Vui lòng nhập tên tầng mới.');
      return;
    }
    if (trimmedNewFloor.includes(KHU_DAY_TANG_SEPARATOR)) {
      setLocalError(`Tên tầng không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`);
      return;
    }
    if (trimmedNewFloor === activeFloor) {
      setLocalError('Vui lòng nhập tên tầng khác tên hiện tại.');
      return;
    }
    if (`${tenDayCu}${KHU_DAY_TANG_SEPARATOR}${trimmedNewFloor}`.length > 50) {
      setLocalError('Tên dãy và tầng ghép lại vượt quá 50 ký tự, vui lòng rút ngắn.');
      return;
    }
    if (normalizeCompareText(trimmedNewFloor) !== normalizeCompareText(activeFloor)) {
      const dupFloor = floorsInSelectedDay.find(
        (f) =>
          f !== activeFloor && normalizeCompareText(f) === normalizeCompareText(trimmedNewFloor),
      );
      if (dupFloor) {
        setLocalError(`Tầng "${dupFloor}" đã tồn tại trong "${tenDayCu}".`);
        return;
      }
    }

    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        const res = await renameTang(request, maNhaTro, {
          tenDay: tenDayCu,
          tenTangCu: activeFloor,
          tenTangMoi: trimmedNewFloor,
        });
        onFloorRenamed?.(res);
      } finally {
        savingRef.current = false;
      }
    });
  }

  function handleConfirmDelete() {
    if (busy || savingRef.current || !confirmDeleteScope) return;
    const scope = confirmDeleteScope;
    const targetFloor = scope === 'floor' ? activeFloor : null;

    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        const res = await deleteZone(request, maNhaTro, {
          tenDay: tenDayCu,
          ...(targetFloor ? { tenTang: targetFloor } : {}),
        });
        onDeleted?.({
          deletedCount: res.deletedCount,
          scope,
          day: tenDayCu,
          floor: targetFloor,
        });
      } finally {
        savingRef.current = false;
      }
    });
  }

  const trimmedPrefix = tienToPhongMoi.trim();
  const sampleForDay =
    sampleRoomsByDay[tenDayCu] ?? dayRooms.map((r) => r.tenPhong);
  const prefixHelper = trimmedPrefix
    ? buildPrefixPreview(trimmedPrefix, sampleForDay)
    : 'Để trống nếu giữ nguyên tên phòng hiện tại.';

  if (confirmDeleteScope) {
    const isFloor = confirmDeleteScope === 'floor';
    const targetLabel = isFloor ? `${tenDayCu} · ${activeFloor}` : tenDayCu;
    const count = isFloor ? floorRooms.length : dayRooms.length;
    const hasHist = isFloor ? floorHasHistory : dayHasHistory;

    return (
      <DialogModal
        onRequestClose={() => {
          if (!busy) setConfirmDeleteScope(null);
        }}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {`Xóa ${isFloor ? 'tầng' : 'dãy'} "${targetLabel}"?`}
        </Text>
        <InfoBanner
          tone="warning"
          message={
            hasHist
              ? `Bạn chuẩn bị xóa vĩnh viễn ${count} phòng thuộc ${targetLabel}. Một số phòng từng có hợp đồng, chỉ số hoặc sự cố trước đây — xóa sẽ làm mất toàn bộ lịch sử liên quan trong báo cáo.`
              : `Bạn có chắc muốn xóa vĩnh viễn toàn bộ ${count} phòng thuộc ${targetLabel}? Thao tác này không thể hoàn tác.`
          }
        />
        <FormError message={localError || serverError} />
        <Button
          title={busy ? 'Đang xóa…' : `Xóa vĩnh viễn ${count} phòng`}
          variant="danger"
          disabled={busy}
          onPress={handleConfirmDelete}
        />
        <Button
          title="Quay lại"
          secondary
          disabled={busy}
          onPress={() => {
            setConfirmDeleteScope(null);
            setLocalError('');
            setServerError('');
          }}
        />
      </DialogModal>
    );
  }

  return (
    <DialogModal
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {tab === 'floor' ? 'Quản lý tầng' : 'Đổi tên dãy'}
      </Text>

      {hasAnyFloors ? (
        <View style={styles.chipRow}>
          <Chip
            label="Quản lý dãy"
            selected={tab === 'day'}
            disabled={busy}
            onPress={() => {
              setTab('day');
              setLocalError('');
              setServerError('');
            }}
          />
          {floorsInSelectedDay.length > 0 ? (
            <Chip
              label="Quản lý tầng"
              selected={tab === 'floor'}
              disabled={busy}
              onPress={() => {
                setTab('floor');
                setTenTangMoi(activeFloor);
                setLocalError('');
                setServerError('');
              }}
            />
          ) : null}
        </View>
      ) : null}

      {days.length >= 2 ? (
        <View style={styles.dayPicker}>
          <Text style={styles.pickerLabel}>
            {tab === 'floor' ? 'Chọn dãy chứa tầng' : 'Chọn dãy cần thao tác'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {days.map((day) => (
              <Chip
                key={day}
                label={day}
                selected={tenDayCu === day}
                disabled={busy}
                onPress={() => selectDay(day)}
              />
            ))}
          </ScrollView>
        </View>
      ) : (
        <Text style={styles.subtitle}>Đang chọn {tenDayCu}</Text>
      )}

      {tab === 'day' ? (
        <>
          <TextField
            label="Tên dãy mới *"
            autoCapitalize="words"
            autoFocus={days.length < 2 && !hasAnyFloors}
            maxLength={50}
            placeholder="Ví dụ: Khu Trước, Dãy 1"
            value={tenDayMoi}
            onChangeText={(val) => {
              setTenDayMoi(val);
              if (localError) setLocalError('');
            }}
            editable={!busy}
            onSubmitEditing={handleSaveDay}
          />

          <TextField
            label="Đổi tiền tố tên phòng (tùy chọn)"
            autoCapitalize="characters"
            maxLength={30}
            placeholder="Ví dụ: K, P, KT-"
            helper={prefixHelper}
            value={tienToPhongMoi}
            onChangeText={(val) => {
              setTienToPhongMoi(val);
              if (localError) setLocalError('');
            }}
            editable={!busy}
            onSubmitEditing={handleSaveDay}
          />

          <FormError message={localError || serverError} />
          <Button
            title={busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            disabled={busy}
            onPress={handleSaveDay}
          />

          {rooms.length > 0 && dayRooms.length > 0 ? (
            <View style={styles.dangerBox}>
              {dayBlockedCount > 0 ? (
                <Text style={styles.dangerHint}>
                  {`Không thể xóa dãy "${tenDayCu}" vì còn ${dayBlockedCount} phòng đang thuê hoặc giữ chỗ.`}
                </Text>
              ) : null}
              <Button
                title={`Xóa dãy "${tenDayCu}" (${dayRooms.length} phòng)`}
                variant="danger"
                disabled={busy || dayBlockedCount > 0}
                onPress={() => {
                  setLocalError('');
                  setServerError('');
                  setConfirmDeleteScope('day');
                }}
              />
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.dayPicker}>
            <Text style={styles.pickerLabel}>Chọn tầng trong {tenDayCu}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {floorsInSelectedDay.map((fl) => (
                <Chip
                  key={fl}
                  label={fl}
                  selected={activeFloor === fl}
                  disabled={busy}
                  onPress={() => selectFloor(fl)}
                />
              ))}
            </ScrollView>
          </View>

          <TextField
            label="Tên tầng mới *"
            autoCapitalize="words"
            maxLength={40}
            placeholder="Ví dụ: Tầng 2, Lầu 1"
            value={tenTangMoi}
            onChangeText={(val) => {
              setTenTangMoi(val);
              if (localError) setLocalError('');
            }}
            editable={!busy}
            onSubmitEditing={handleSaveFloor}
          />

          <FormError message={localError || serverError} />
          <Button
            title={busy ? 'Đang lưu…' : 'Lưu tên tầng'}
            disabled={busy || !activeFloor}
            onPress={handleSaveFloor}
          />

          {floorRooms.length > 0 ? (
            <View style={styles.dangerBox}>
              {floorBlockedCount > 0 ? (
                <Text style={styles.dangerHint}>
                  {`Không thể xóa "${activeFloor}" vì còn ${floorBlockedCount} phòng đang thuê hoặc giữ chỗ.`}
                </Text>
              ) : null}
              <Button
                title={`Xóa tầng "${activeFloor}" (${floorRooms.length} phòng)`}
                variant="danger"
                disabled={busy || floorBlockedCount > 0}
                onPress={() => {
                  setLocalError('');
                  setServerError('');
                  setConfirmDeleteScope('floor');
                }}
              />
            </View>
          ) : null}
        </>
      )}

      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </DialogModal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  title: { fontSize: font.title, color: color.text, fontWeight: '700' },
  subtitle: { fontSize: font.label, color: color.subtle, fontWeight: '600' },
  dayPicker: { gap: space.small },
  pickerLabel: { fontSize: font.label, color: color.muted, fontWeight: '600' },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  dangerBox: {
    gap: space.xs,
    paddingTop: space.xs,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  dangerHint: {
    fontSize: 13,
    color: color.subtle,
    lineHeight: 18,
  },
});
