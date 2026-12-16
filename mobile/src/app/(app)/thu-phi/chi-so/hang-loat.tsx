import { TrangThaiDuyet } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  currentKyThangVN,
  formatKyThangVi,
  listChiSo,
  upsertChiSoBatch,
  type ChiSoListItemDto,
} from '@/lib/billing-api';
import { safeBack } from '@/lib/navigation';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  compareKhuDayNatural,
  formatTenPhongDisplay,
  parseKhuDay,
  parseStrictNonNegativeInt,
} from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

interface MeterDraft {
  dien: string;
  nuoc: string;
}

interface RoomEval {
  status: 'empty' | 'ready' | 'incomplete' | 'error';
  errorText: string;
  dienVal: number | null;
  nuocVal: number | null;
  dienDelta: number | null;
  nuocDelta: number | null;
  changed: boolean;
}

function evaluateRoomDraft(item: ChiSoListItemDto, draft: MeterDraft): RoomEval {
  const dienText = draft.dien.trim();
  const nuocText = draft.nuoc.trim();
  const isOfficialApproved =
    item.banGhi !== null &&
    (item.banGhi.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET;

  if (!isOfficialApproved && !dienText && !nuocText) {
    return {
      status: 'empty',
      errorText: '',
      dienVal: null,
      nuocVal: null,
      dienDelta: null,
      nuocDelta: null,
      changed: false,
    };
  }

  let dienVal: number | null = null;
  let nuocVal: number | null = null;
  let dienDelta: number | null = null;
  let nuocDelta: number | null = null;
  const errors: string[] = [];
  let missingRequired = false;

  if (item.canDien) {
    if (!dienText) {
      missingRequired = true;
    } else {
      const parsed = parseStrictNonNegativeInt(dienText);
      if (parsed === null || parsed > 99_999_999) {
        errors.push('Chỉ số điện không hợp lệ');
      } else if (item.chiSoDienTruoc !== null && parsed < item.chiSoDienTruoc) {
        errors.push(`Điện nhỏ hơn số cũ (${item.chiSoDienTruoc})`);
      } else {
        dienVal = parsed;
        if (item.chiSoDienTruoc !== null) dienDelta = parsed - item.chiSoDienTruoc;
      }
    }
  } else if (item.banGhi?.chiSoDien !== null && item.banGhi?.chiSoDien !== undefined) {
    dienVal = item.banGhi.chiSoDien;
  }

  if (item.canNuoc) {
    if (!nuocText) {
      missingRequired = true;
    } else {
      const parsed = parseStrictNonNegativeInt(nuocText);
      if (parsed === null || parsed > 99_999_999) {
        errors.push('Chỉ số nước không hợp lệ');
      } else if (item.chiSoNuocTruoc !== null && parsed < item.chiSoNuocTruoc) {
        errors.push(`Nước nhỏ hơn số cũ (${item.chiSoNuocTruoc})`);
      } else {
        nuocVal = parsed;
        if (item.chiSoNuocTruoc !== null) nuocDelta = parsed - item.chiSoNuocTruoc;
      }
    }
  } else if (item.banGhi?.chiSoNuoc !== null && item.banGhi?.chiSoNuoc !== undefined) {
    nuocVal = item.banGhi.chiSoNuoc;
  }

  if (errors.length > 0) {
    return {
      status: 'error',
      errorText: errors.join(' · '),
      dienVal,
      nuocVal,
      dienDelta,
      nuocDelta,
      changed: true,
    };
  }

  if (missingRequired) {
    return {
      status: 'incomplete',
      errorText: 'Nhập đủ cả điện và nước để lưu phòng này',
      dienVal,
      nuocVal,
      dienDelta,
      nuocDelta,
      changed: false,
    };
  }

  const changed = !isOfficialApproved
    ? true
    : dienVal !== item.banGhi!.chiSoDien || nuocVal !== item.banGhi!.chiSoNuoc;

  return {
    status: changed ? 'ready' : 'empty',
    errorText: '',
    dienVal,
    nuocVal,
    dienDelta,
    nuocDelta,
    changed,
  };
}

export default function BatchChiSoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kyThang?: string }>();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();
  const { busy, error: serverError, run, setError: setServerError } = useAuthAction();

  const kyThang =
    typeof params.kyThang === 'string' && /^\d{4}-\d{2}$/.test(params.kyThang)
      ? params.kyThang
      : currentKyThangVN();

  const [items, setItems] = useState<ChiSoListItemDto[]>([]);
  const [drafts, setDrafts] = useState<Record<number, MeterDraft>>({});
  const [filterMode, setFilterMode] = useState<'UNCLOSED' | 'ALL'>('UNCLOSED');
  const [dayFilter, setDayFilter] = useState<string>('ALL');
  const [lyDo, setLyDo] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [localError, setLocalError] = useState('');
  const reqIdRef = useRef(0);
  const savingRef = useRef(false);

  const loadData = useCallback(() => {
    if (selectedHouseId === null) {
      setLoading(false);
      return;
    }
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setLoadError('');
    void listChiSo(request, selectedHouseId, kyThang)
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setItems(res.danhSach);
        const initialDrafts: Record<number, MeterDraft> = {};
        let hasUnclosed = false;
        for (const item of res.danhSach) {
          const isEditable =
            (!item.banGhi || item.banGhi.coTheSua) &&
            item.banGhi?.trangThai !== TrangThaiDuyet.CHO_DUYET;
          if (isEditable && !item.daChot) hasUnclosed = true;
          const isRejected = item.banGhi?.trangThai === TrangThaiDuyet.TU_CHOI;
          initialDrafts[item.maPhong] = {
            dien:
              !isRejected &&
              item.banGhi?.chiSoDien !== null &&
              item.banGhi?.chiSoDien !== undefined
                ? String(item.banGhi.chiSoDien)
                : '',
            nuoc:
              !isRejected &&
              item.banGhi?.chiSoNuoc !== null &&
              item.banGhi?.chiSoNuoc !== undefined
                ? String(item.banGhi.chiSoNuoc)
                : '',
          };
        }
        setDrafts(initialDrafts);
        setFilterMode(hasUnclosed ? 'UNCLOSED' : 'ALL');
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [kyThang, request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  if (!selectedHouse) {
    return (
      <Screen title="Chốt chỉ số hàng loạt" hideTitle>
        <EmptyBox
          title="Chưa chọn nhà trọ"
          actionTitle="Quay lại"
          onAction={() => safeBack(router, '/thu-phi?tab=chi-so')}
        />
      </Screen>
    );
  }

  const pendingApprovalCount = items.filter(
    (item) => item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET,
  ).length;
  const editableItems = items.filter(
    (item) =>
      (!item.banGhi || item.banGhi.coTheSua) &&
      item.banGhi?.trangThai !== TrangThaiDuyet.CHO_DUYET,
  );
  const lockedCount = items.filter((item) => item.banGhi && !item.banGhi.coTheSua).length;
  const unclosedCount = editableItems.filter((item) => !item.daChot).length;
  const days = Array.from(
    new Set(editableItems.map((item) => parseKhuDay(item.khuDay).day).filter(Boolean)),
  ).sort(compareKhuDayNatural);

  const visibleItems = editableItems.filter((item) => {
    if (filterMode === 'UNCLOSED' && item.daChot) return false;
    if (dayFilter !== 'ALL' && parseKhuDay(item.khuDay).day !== dayFilter) return false;
    return true;
  });

  const evalByPhong = new Map<number, RoomEval>();
  const readyPayload: { maPhong: number; chiSoDien?: number | null; chiSoNuoc?: number | null }[] = [];
  const errorRooms: string[] = [];
  const incompleteRooms: string[] = [];

  for (const item of editableItems) {
    const draft = drafts[item.maPhong] ?? { dien: '', nuoc: '' };
    const ev = evaluateRoomDraft(item, draft);
    evalByPhong.set(item.maPhong, ev);
    if (ev.status === 'error') {
      errorRooms.push(formatTenPhongDisplay(item.tenPhong, true));
    } else if (ev.status === 'incomplete') {
      incompleteRooms.push(formatTenPhongDisplay(item.tenPhong, true));
    } else if (ev.status === 'ready' && ev.changed) {
      readyPayload.push({
        maPhong: item.maPhong,
        ...(item.canDien ? { chiSoDien: ev.dienVal } : {}),
        ...(item.canNuoc ? { chiSoNuoc: ev.nuocVal } : {}),
      });
    }
  }

  const hasEditedApproved = editableItems.some(
    (item) =>
      item.banGhi?.trangThai === TrangThaiDuyet.DA_DUYET &&
      evalByPhong.get(item.maPhong)?.changed,
  );

  function updateField(maPhong: number, field: 'dien' | 'nuoc', value: string) {
    if (localError) setLocalError('');
    if (serverError) setServerError('');
    const digitsOnly = value.replace(/[^\d]/g, '');
    setDrafts((prev) => ({
      ...prev,
      [maPhong]: {
        dien: prev[maPhong]?.dien ?? '',
        nuoc: prev[maPhong]?.nuoc ?? '',
        [field]: digitsOnly,
      },
    }));
  }

  function handleSave() {
    if (!selectedHouse || busy || savingRef.current) return;
    if (errorRooms.length > 0) {
      setLocalError(`Vui lòng kiểm tra lại chỉ số tại: ${errorRooms.slice(0, 3).join(', ')}.`);
      return;
    }
    if (incompleteRooms.length > 0) {
      setLocalError(
        `Vui lòng nhập đủ cả điện và nước hoặc xóa trắng tại: ${incompleteRooms.slice(0, 3).join(', ')}.`,
      );
      return;
    }
    if (readyPayload.length === 0) {
      setLocalError('Vui lòng nhập chỉ số cho ít nhất một phòng trước khi lưu.');
      return;
    }

    setLocalError('');
    savingRef.current = true;
    void run(async () => {
      try {
        await upsertChiSoBatch(request, selectedHouse.maNhaTro, {
          kyThang,
          ...(hasEditedApproved && lyDo.trim() ? { lyDo: lyDo.trim() } : {}),
          danhSach: readyPayload,
        });
        safeBack(router, '/thu-phi?tab=chi-so');
      } finally {
        savingRef.current = false;
      }
    });
  }

  return (
    <Screen title="Chốt chỉ số hàng loạt" hideTitle>
      <Text style={styles.periodTitle}>
        Kỳ {formatKyThangVi(kyThang)} · {editableItems.length} phòng có thể nhập
      </Text>

      {lockedCount > 0 ? (
        <InfoBanner
          message={`Đã ẩn ${lockedCount} phòng đã dùng chốt phiếu phát hành (khóa chỉnh sửa).`}
        />
      ) : null}

      {pendingApprovalCount > 0 ? (
        <InfoBanner
          message={`Đã ẩn ${pendingApprovalCount} phòng đang có chỉ số khách gửi chờ duyệt. Vui lòng mở từng phòng ở mục Chỉ số để kiểm tra và duyệt.`}
        />
      ) : null}

      {loading ? <LoadingBox label="Đang tải danh sách chỉ số…" /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={loadData} /> : null}

      {!loading && !loadError && editableItems.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'speedometer', android: 'speed' }}
          title="Không có phòng cần chốt hoặc chỉnh sửa"
          actionTitle="Quay lại"
          onAction={() => safeBack(router, '/thu-phi?tab=chi-so')}
        />
      ) : null}

      {!loading && !loadError && editableItems.length > 0 ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {unclosedCount > 0 ? (
              <Chip
                label={`Chưa chốt (${unclosedCount})`}
                selected={filterMode === 'UNCLOSED'}
                onPress={() => setFilterMode('UNCLOSED')}
              />
            ) : null}
            <Chip
              label={`Tất cả sửa được (${editableItems.length})`}
              selected={filterMode === 'ALL'}
              onPress={() => setFilterMode('ALL')}
            />
          </ScrollView>

          {days.length >= 2 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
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

          {visibleItems.map((item) => {
            const draft = drafts[item.maPhong] ?? { dien: '', nuoc: '' };
            const ev = evalByPhong.get(item.maPhong);
            return (
              <Card key={item.maPhong}>
                <View style={styles.cardHeader}>
                  <View style={styles.flexOne}>
                    <Text style={styles.roomName}>
                      {formatTenPhongDisplay(item.tenPhong)}
                      {item.khuDay ? ` · ${item.khuDay}` : ''}
                    </Text>
                    {item.nguoiDungTen ? (
                      <Text style={styles.tenantName}>{item.nguoiDungTen}</Text>
                    ) : null}
                  </View>
                  <StatusBadge
                    meta={
                      item.banGhi?.trangThai === TrangThaiDuyet.CHO_DUYET
                        ? { label: 'Khách gửi', ...STATUS_TONES.info }
                        : item.banGhi?.trangThai === TrangThaiDuyet.TU_CHOI
                          ? { label: 'Đã từ chối', ...STATUS_TONES.error }
                          : item.daChot
                            ? { label: 'Đã chốt', ...STATUS_TONES.success }
                            : { label: 'Chưa chốt', ...STATUS_TONES.warning }
                    }
                  />
                </View>

                <View style={styles.inputsRow}>
                  {item.canDien ? (
                    <View style={styles.meterCol}>
                      <Text style={styles.meterLabel}>
                        Điện (cũ: {item.chiSoDienTruoc ?? '—'})
                      </Text>
                      <TextInput
                        accessibilityLabel={`Chỉ số điện ${formatTenPhongDisplay(item.tenPhong)}`}
                        keyboardType="number-pad"
                        maxLength={8}
                        placeholder={
                          item.chiSoDienTruoc !== null ? String(item.chiSoDienTruoc) : '0'
                        }
                        placeholderTextColor={color.subtle}
                        value={draft.dien}
                        editable={!busy}
                        onChangeText={(val) => updateField(item.maPhong, 'dien', val)}
                        style={[
                          styles.meterInput,
                          webNoOutline,
                          ev?.status === 'error' && styles.meterInputError,
                        ]}
                      />
                      {ev?.dienDelta !== null && ev?.dienDelta !== undefined ? (
                        <Text style={styles.deltaText}>+{ev.dienDelta} kWh</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {item.canNuoc ? (
                    <View style={styles.meterCol}>
                      <Text style={styles.meterLabel}>
                        Nước (cũ: {item.chiSoNuocTruoc ?? '—'})
                      </Text>
                      <TextInput
                        accessibilityLabel={`Chỉ số nước ${formatTenPhongDisplay(item.tenPhong)}`}
                        keyboardType="number-pad"
                        maxLength={8}
                        placeholder={
                          item.chiSoNuocTruoc !== null ? String(item.chiSoNuocTruoc) : '0'
                        }
                        placeholderTextColor={color.subtle}
                        value={draft.nuoc}
                        editable={!busy}
                        onChangeText={(val) => updateField(item.maPhong, 'nuoc', val)}
                        style={[
                          styles.meterInput,
                          webNoOutline,
                          ev?.status === 'error' && styles.meterInputError,
                        ]}
                      />
                      {ev?.nuocDelta !== null && ev?.nuocDelta !== undefined ? (
                        <Text style={styles.deltaText}>+{ev.nuocDelta} m³</Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                {ev?.errorText ? (
                  <Text
                    style={
                      ev.status === 'error' ? styles.inlineErrorText : styles.inlineWarnText
                    }
                  >
                    {ev.errorText}
                  </Text>
                ) : null}
              </Card>
            );
          })}

          {hasEditedApproved ? (
            <TextField
              label="Lý do chỉnh sửa chỉ số đã chốt (tùy chọn)"
              placeholder="Ví dụ: Kiểm tra lại công tơ phát hiện ghi nhầm"
              autoCapitalize="sentences"
              maxLength={255}
              value={lyDo}
              editable={!busy}
              onChangeText={(val) => {
                setLyDo(val);
                if (localError) setLocalError('');
              }}
            />
          ) : null}

          <FormError message={localError || serverError} />
          <Button
            title={
              busy
                ? 'Đang lưu…'
                : readyPayload.length > 0
                  ? `Lưu ${readyPayload.length} phòng đã nhập`
                  : 'Lưu chỉ số đã nhập'
            }
            disabled={busy || readyPayload.length === 0}
            onPress={handleSave}
          />
          <Button
            title="Hủy"
            secondary
            disabled={busy}
            onPress={() => safeBack(router, '/thu-phi?tab=chi-so')}
          />
        </>
      ) : null}
    </Screen>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  periodTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  flexOne: { flex: 1, gap: 2 },
  roomName: { fontSize: 16, fontWeight: '700', color: color.text },
  tenantName: { fontSize: 13, color: color.subtle },
  inputsRow: {
    flexDirection: 'row',
    gap: space.small,
  },
  meterCol: {
    flex: 1,
    gap: 4,
  },
  meterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: color.muted,
    fontVariant: ['tabular-nums'],
  },
  meterInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: color.inputBorder,
    borderRadius: radius.md,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  meterInputError: {
    borderColor: color.error,
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  inlineErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.error,
  },
  inlineWarnText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.warning,
  },
});
