// SCR-20
import { TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextStyle,
} from 'react-native';

import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { RenameDayModal } from '@/components/rename-day-modal';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLiveRefresh } from '@/lib/live-sync';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  KHU_DAY_TANG_SEPARATOR,
  PHONG_STATUS_META,
  compareKhuDayNatural,
  deletePhongsBatch,
  formatTenPhongDisplay,
  formatVnd,
  listPhong,
  matchesKhuDayFilter,
  parseKhuDay,
  type PhongDto,
  type PhongListResponse,
} from '@/lib/property-api';

const NON_DELETABLE_NOTICE = 'Chỉ có thể chọn xóa phòng Trống hoặc Tạm ngừng.';

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

function isDeletableRoom(room: PhongDto): boolean {
  return room.trangThai === TrangThaiPhong.TRONG || room.trangThai === TrangThaiPhong.TAM_NGUNG;
}

function formatGroupTitle(khuDay: string): string {
  const { day, tang } = parseKhuDay(khuDay);
  return tang ? `${day} · ${tang}` : day;
}

interface HierarchyFilterModel {
  days: string[];
  selectedDay: string | undefined;
  floorsForSelectedDay: { label: string; value: string }[];
  showDayRow: boolean;
  showFloorRow: boolean;
}

function buildHierarchyFilters(
  khuDayList: string[],
  khuDayFilter: string | undefined,
): HierarchyFilterModel {
  const dayList: string[] = [];
  const seenDays = new Set<string>();
  for (const raw of khuDayList) {
    const { day } = parseKhuDay(raw);
    if (day && !seenDays.has(day)) {
      seenDays.add(day);
      dayList.push(day);
    }
  }
  dayList.sort(compareKhuDayNatural);

  const activeParsed = khuDayFilter ? parseKhuDay(khuDayFilter) : null;
  const selectedDay =
    activeParsed && dayList.includes(activeParsed.day)
      ? activeParsed.day
      : dayList.length === 1
        ? dayList[0]
        : undefined;

  const matchingZones = selectedDay
    ? khuDayList.filter((k) => parseKhuDay(k).day === selectedDay).sort(compareKhuDayNatural)
    : [];

  const hasSubFloors = matchingZones.some((k) => parseKhuDay(k).tang !== null);
  const floorsForSelectedDay =
    selectedDay && (matchingZones.length >= 2 || hasSubFloors)
      ? matchingZones.map((k) => {
          const { tang } = parseKhuDay(k);
          return { label: tang ?? 'Chung', value: k };
        })
      : [];

  return {
    days: dayList,
    selectedDay,
    floorsForSelectedDay,
    showDayRow: dayList.length >= 2,
    showFloorRow:
      Boolean(selectedDay) &&
      floorsForSelectedDay.length > 0 &&
      (dayList.length >= 2 || floorsForSelectedDay.length >= 2),
  };
}

type RoomListItem =
  | {
      type: 'group';
      key: string;
      zoneKey: string;
      title: string;
      count: number;
      collapsed: boolean;
      isFirst: boolean;
    }
  | {
      type: 'room';
      key: string;
      room: PhongDto;
    };

function buildRoomListItems(
  rooms: PhongDto[],
  useGroupedLayout: boolean,
  collapsedZoneSet: ReadonlySet<string>,
  selectionMode: boolean,
): RoomListItem[] {
  if (!useGroupedLayout) {
    return rooms.map((room) => ({ type: 'room', key: `room-${room.maPhong}`, room }));
  }

  const groups: { zoneKey: string; rooms: PhongDto[] }[] = [];
  const groupByKey = new Map<string, { zoneKey: string; rooms: PhongDto[] }>();
  for (const room of rooms) {
    const existing = groupByKey.get(room.khuDay);
    if (existing) {
      existing.rooms.push(room);
    } else {
      const created = { zoneKey: room.khuDay, rooms: [room] };
      groupByKey.set(room.khuDay, created);
      groups.push(created);
    }
  }

  const items: RoomListItem[] = [];
  groups.forEach((group, index) => {
    const collapsed = !selectionMode && collapsedZoneSet.has(group.zoneKey);
    items.push({
      type: 'group',
      key: `group-${group.zoneKey}`,
      zoneKey: group.zoneKey,
      title: formatGroupTitle(group.zoneKey),
      count: group.rooms.length,
      collapsed,
      isFirst: index === 0,
    });
    if (!collapsed) {
      for (const room of group.rooms) {
        items.push({ type: 'room', key: `room-${room.maPhong}`, room });
      }
    }
  });
  return items;
}

function buildBatchDeleteMessage(selectedRooms: PhongDto[]): string {
  const MAX_LIST = 6;
  const shownNames = selectedRooms.slice(0, MAX_LIST).map((r) => formatTenPhongDisplay(r.tenPhong));
  const extraCount = selectedRooms.length - shownNames.length;
  const listSummary =
    extraCount > 0 ? `${shownNames.join(', ')} và ${extraCount} phòng khác` : shownNames.join(', ');

  const historyRooms = selectedRooms.filter((r) => r.coDuLieuLichSu);
  if (historyRooms.length > 0) {
    const MAX_HIST = 5;
    const histNames = historyRooms
      .slice(0, MAX_HIST)
      .map((r) => formatTenPhongDisplay(r.tenPhong));
    const histExtra = historyRooms.length - histNames.length;
    const histSummary =
      histExtra > 0 ? `${histNames.join(', ')} và ${histExtra} phòng khác` : histNames.join(', ');
    return `Bạn chuẩn bị xóa vĩnh viễn ${selectedRooms.length} phòng: ${listSummary}.\n\nCảnh báo: ${histSummary} đã từng có hợp đồng, chỉ số hoặc sự cố trước đây. Xóa vĩnh viễn sẽ làm mất toàn bộ lịch sử hợp đồng, hóa đơn và doanh thu của các phòng này trong báo cáo.\n\nThao tác này không thể hoàn tác.`;
  }

  return `Bạn có chắc muốn xóa vĩnh viễn ${selectedRooms.length} phòng: ${listSummary}?\n\nThao tác này không thể hoàn tác.`;
}

export default function RoomsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const contentMaxWidth = width >= 768 ? 680 : 460;
  const params = useLocalSearchParams<{ trangThai?: string }>();
  const { request } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    houses = [],
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

  const rawParamTrangThai = typeof params.trangThai === 'string' ? params.trangThai : '';
  const matchedParamTrangThai = Object.values(TrangThaiPhong).find(
    (v) => v === rawParamTrangThai,
  );
  const lastConsumedParamRef = useRef(rawParamTrangThai);

  const [filterState, setFilterState] = useState<{
    houseId: number | null;
    trangThai: TrangThaiPhong | undefined;
    khuDay: string | undefined;
    tuKhoa: string;
  }>({
    houseId: selectedHouseId,
    trangThai: matchedParamTrangThai,
    khuDay: undefined,
    tuKhoa: '',
  });

  useEffect(() => {
    if (rawParamTrangThai === lastConsumedParamRef.current) return;
    lastConsumedParamRef.current = rawParamTrangThai;
    if (!rawParamTrangThai) return;
    setFilterState((prev) => {
      const sameHouse = prev.houseId === selectedHouseId;
      return {
        houseId: selectedHouseId,
        trangThai: matchedParamTrangThai,
        khuDay: sameHouse ? prev.khuDay : undefined,
        tuKhoa: sameHouse ? prev.tuKhoa : '',
      };
    });
  }, [matchedParamTrangThai, rawParamTrangThai, selectedHouseId]);

  const isSameFilterHouse = filterState.houseId === selectedHouseId;
  const trangThaiFilter = isSameFilterHouse ? filterState.trangThai : matchedParamTrangThai;
  const khuDayFilter = isSameFilterHouse ? filterState.khuDay : undefined;
  const tuKhoa = isSameFilterHouse ? filterState.tuKhoa : '';

  const [debouncedTuKhoa, setDebouncedTuKhoa] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [dataState, setDataState] = useState<{
    houseId: number | null;
    res: PhongListResponse | null;
  }>({ houseId: null, res: null });
  const [settledHouseId, setSettledHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [collapsedZonesState, setCollapsedZonesState] = useState<{
    houseId: number | null;
    zones: string[];
  }>({ houseId: selectedHouseId, zones: [] });
  const [selectionState, setSelectionState] = useState<{
    houseId: number | null;
    active: boolean;
    ids: number[];
    notice: string;
    error: string;
  }>({
    houseId: selectedHouseId,
    active: false,
    ids: [],
    notice: '',
    error: '',
  });
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [zoneModalState, setZoneModalState] = useState<{
    houseId: number;
    day: string;
    tab: 'day' | 'floor';
    floor: string | null;
    rooms: PhongDto[];
    days: string[];
  } | null>(null);
  const reqIdRef = useRef(0);
  const openingZoneModalRef = useRef(false);
  const deletingBatchRef = useRef(false);

  const isSameSelectionHouse = selectionState.houseId === selectedHouseId;
  const selectionMode = isSameSelectionHouse && selectionState.active;
  const selectedIds = isSameSelectionHouse ? selectionState.ids : [];
  const selectionNotice = isSameSelectionHouse ? selectionState.notice : '';
  const batchError = isSameSelectionHouse ? selectionState.error : '';
  const collapsedZones =
    collapsedZonesState.houseId === selectedHouseId ? collapsedZonesState.zones : [];

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTuKhoa(tuKhoa), 300);
    return () => clearTimeout(timer);
  }, [tuKhoa]);

  const effectiveTuKhoa = tuKhoa === '' ? '' : debouncedTuKhoa;

  const fetchRooms = useCallback(async () => {
    if (selectedHouseId === null) {
      return { houseId: null, res: null as PhongListResponse | null };
    }
    const res = await listPhong(request, selectedHouseId, {
      trangThai: trangThaiFilter,
      khuDay: khuDayFilter,
      tuKhoa: effectiveTuKhoa,
    });
    return { houseId: selectedHouseId, res };
  }, [request, selectedHouseId, trangThaiFilter, khuDayFilter, effectiveTuKhoa]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const reqId = ++reqIdRef.current;
      setLoading(true);
      setError('');
      void fetchRooms()
        .then(({ houseId, res }) => {
          if (!active || reqId !== reqIdRef.current) return;
          setDataState({ houseId, res });
          setSettledHouseId(houseId);
          setError('');
          if (
            res &&
            khuDayFilter &&
            !res.khuDayList.some((k) => matchesKhuDayFilter(k, khuDayFilter))
          ) {
            setFilterState((prev) => ({ ...prev, houseId, khuDay: undefined }));
          }
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setSettledHouseId(selectedHouseId);
          setError(errorMessage(err));
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchRooms, khuDayFilter, selectedHouseId]),
  );

  useLiveRefresh(
    () => {
      if (selectedHouseId === null) return;
      const reqId = ++reqIdRef.current;
      return fetchRooms()
        .then(({ houseId, res }) => {
          if (reqId !== reqIdRef.current) return;
          setDataState({ houseId, res });
          setSettledHouseId(houseId);
          setError('');
          if (
            res &&
            khuDayFilter &&
            !res.khuDayList.some((k) => matchesKhuDayFilter(k, khuDayFilter))
          ) {
            setFilterState((prev) => ({ ...prev, houseId, khuDay: undefined }));
          }
        })
        .catch(() => undefined);
    },
    selectedHouseId !== null &&
      !loading &&
      !refreshing &&
      !searchFocused &&
      !selectionMode &&
      !confirmBatchOpen &&
      !deletingBatch &&
      zoneModalState === null,
  );

  function retry() {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError('');
    setSelectionState((prev) =>
      prev.houseId === selectedHouseId ? { ...prev, notice: '' } : prev,
    );
    void fetchRooms()
      .then(({ houseId, res }) => {
        if (reqId !== reqIdRef.current) return;
        setDataState({ houseId, res });
        setSettledHouseId(houseId);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setSettledHouseId(selectedHouseId);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }

  const handleRefresh = useCallback(() => {
    const reqId = ++reqIdRef.current;
    setRefreshing(true);
    setError('');
    setSelectionState((prev) =>
      prev.houseId === selectedHouseId ? { ...prev, notice: '' } : prev,
    );
    void Promise.all([refreshHouses?.(), fetchRooms()])
      .then(([, { houseId, res }]) => {
        if (reqId !== reqIdRef.current) return;
        setDataState({ houseId, res });
        setSettledHouseId(houseId);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setSettledHouseId(selectedHouseId);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setRefreshing(false);
      });
  }, [fetchRooms, refreshHouses, selectedHouseId]);

  function clearFilters() {
    if (params.trangThai !== undefined) {
      router.setParams({ trangThai: undefined });
    }
    setSelectionState((prev) =>
      prev.houseId === selectedHouseId ? { ...prev, notice: '' } : prev,
    );
    setFilterState({
      houseId: selectedHouseId,
      trangThai: undefined,
      khuDay: undefined,
      tuKhoa: '',
    });
    setDebouncedTuKhoa('');
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Danh sách phòng" hideTitle>
        <LoadingBox label="Đang tải nhà trọ…" />
      </Screen>
    );
  }

  if (houseError && !selectedHouse) {
    return (
      <Screen title="Danh sách phòng" hideTitle>
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Danh sách phòng" hideTitle>
        <EmptyBox
          title="Bạn chưa có nhà trọ nào"
          description="Hãy tạo nhà trọ đầu tiên trước khi thêm và quản lý phòng."
          actionTitle="Tạo nhà trọ đầu tiên"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const activeHouseId = selectedHouse.maNhaTro;
  const isPendingHouse = settledHouseId !== activeHouseId;
  const currentData = dataState.houseId === activeHouseId ? dataState.res : null;
  const visibleError = isPendingHouse ? '' : error;
  const stats = currentData?.thongKeTrangThai;
  const hasFilters = Boolean(trangThaiFilter || khuDayFilter || tuKhoa.trim());
  const visibleRooms = currentData?.danhSach ?? [];
  const deletableRooms = visibleRooms.filter(isDeletableRoom);
  const selectedIdSet = new Set(selectedIds);
  const selectedRooms = deletableRooms.filter((r) => selectedIdSet.has(r.maPhong));
  const allDeletableSelected =
    deletableRooms.length > 0 && selectedRooms.length === deletableRooms.length;
  const hasAnyDeletableStats = (stats?.TRONG ?? 0) + (stats?.TAM_NGUNG ?? 0) > 0;

  const hierarchy = buildHierarchyFilters(currentData?.khuDayList ?? [], khuDayFilter);
  const activeZoneModal =
    zoneModalState && zoneModalState.houseId === activeHouseId ? zoneModalState : null;
  const activeParsedFilter = khuDayFilter ? parseKhuDay(khuDayFilter) : null;
  const visibleStatusChips = (
    [
      TrangThaiPhong.TRONG,
      TrangThaiPhong.DA_GIU_CHO,
      TrangThaiPhong.DANG_THUE,
      TrangThaiPhong.TAM_NGUNG,
    ] as const
  ).filter((status) => !stats || stats[status] > 0 || trangThaiFilter === status);

  const uniqueZones = Array.from(new Set(visibleRooms.map((r) => r.khuDay)));
  const useGroupedLayout =
    uniqueZones.length >= 2 ||
    (uniqueZones.length === 1 && parseKhuDay(uniqueZones[0] ?? '').tang !== null);
  const listItems = buildRoomListItems(
    visibleRooms,
    useGroupedLayout,
    new Set(collapsedZones),
    selectionMode,
  );

  async function openZoneModal(ctx: {
    day: string;
    tab: 'day' | 'floor';
    floor: string | null;
  }) {
    if (!hasFilters && currentData) {
      setZoneModalState({
        houseId: activeHouseId,
        ...ctx,
        rooms: currentData.danhSach,
        days: hierarchy.days,
      });
      return;
    }
    if (openingZoneModalRef.current) return;
    openingZoneModalRef.current = true;
    const targetHouseId = activeHouseId;
    setError('');
    try {
      const full = await listPhong(request, targetHouseId, {});
      setZoneModalState({
        houseId: targetHouseId,
        ...ctx,
        rooms: full.danhSach,
        days: buildHierarchyFilters(full.khuDayList, undefined).days,
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      openingZoneModalRef.current = false;
    }
  }

  function toggleZoneCollapse(zoneKey: string) {
    if (selectionMode) return;
    setCollapsedZonesState((prev) => {
      const currentZones = prev.houseId === activeHouseId ? prev.zones : [];
      const exists = currentZones.includes(zoneKey);
      return {
        houseId: activeHouseId,
        zones: exists ? currentZones.filter((z) => z !== zoneKey) : [...currentZones, zoneKey],
      };
    });
  }

  function enterSelectionMode() {
    setStatusMessage('');
    setConfirmBatchOpen(false);
    setSelectionState({
      houseId: activeHouseId,
      active: true,
      ids: [],
      notice: '',
      error: '',
    });
  }

  function exitSelectionMode() {
    if (deletingBatch) return;
    setConfirmBatchOpen(false);
    setSelectionState({
      houseId: activeHouseId,
      active: false,
      ids: [],
      notice: '',
      error: '',
    });
  }

  function toggleRoomSelection(maPhong: number) {
    setStatusMessage('');
    setSelectionState((prev) => {
      const currentIds = prev.houseId === activeHouseId ? prev.ids : [];
      const exists = currentIds.includes(maPhong);
      return {
        houseId: activeHouseId,
        active: true,
        ids: exists ? currentIds.filter((id) => id !== maPhong) : [...currentIds, maPhong],
        notice: '',
        error: '',
      };
    });
  }

  function handleRoomPress(room: PhongDto) {
    if (!selectionMode) {
      router.push(`/phong/${room.maPhong}`);
      return;
    }
    if (deletingBatch) return;
    if (!isDeletableRoom(room)) {
      setSelectionState((prev) => ({
        houseId: activeHouseId,
        active: true,
        ids: prev.houseId === activeHouseId ? prev.ids : [],
        notice: NON_DELETABLE_NOTICE,
        error: prev.houseId === activeHouseId ? prev.error : '',
      }));
      return;
    }
    toggleRoomSelection(room.maPhong);
  }

  function handleRoomLongPress(room: PhongDto) {
    if (deletingBatch) return;
    if (!isDeletableRoom(room)) {
      setSelectionState((prev) => {
        const sameHouse = prev.houseId === activeHouseId;
        return {
          houseId: activeHouseId,
          active: sameHouse ? prev.active : false,
          ids: sameHouse ? prev.ids : [],
          notice: NON_DELETABLE_NOTICE,
          error: sameHouse ? prev.error : '',
        };
      });
      return;
    }
    if (!selectionMode) {
      setStatusMessage('');
      setConfirmBatchOpen(false);
      setSelectionState({
        houseId: activeHouseId,
        active: true,
        ids: [room.maPhong],
        notice: '',
        error: '',
      });
      return;
    }
    toggleRoomSelection(room.maPhong);
  }

  function toggleSelectAll() {
    if (deletingBatch) return;
    setSelectionState({
      houseId: activeHouseId,
      active: true,
      ids: allDeletableSelected ? [] : deletableRooms.map((r) => r.maPhong),
      notice: '',
      error: '',
    });
  }

  async function handleConfirmBatchDelete() {
    if (deletingBatchRef.current || deletingBatch || selectedRooms.length === 0) return;
    deletingBatchRef.current = true;
    const targetIds = selectedRooms.map((r) => r.maPhong);
    setDeletingBatch(true);
    try {
      const res = await deletePhongsBatch(request, activeHouseId, targetIds);
      setConfirmBatchOpen(false);
      setSelectionState({
        houseId: activeHouseId,
        active: false,
        ids: [],
        notice: '',
        error: '',
      });
      setStatusMessage(`Đã xóa ${res.deletedCount} phòng.`);
      void refreshHouses?.();
      retry();
    } catch (err) {
      setConfirmBatchOpen(false);
      setSelectionState((prev) => ({
        houseId: activeHouseId,
        active: true,
        ids: prev.houseId === activeHouseId ? prev.ids : [],
        notice: '',
        error: errorMessage(err),
      }));
      retry();
    } finally {
      deletingBatchRef.current = false;
      setDeletingBatch(false);
    }
  }

  const listHeader = (
    <View style={styles.headerStack}>
      {!selectionMode ? (
        <View style={styles.topRow}>
          <View style={styles.topTextWrap}>
            {stats ? (
              <Text style={styles.houseCount}>
                {stats.tongSo} phòng · {stats.DANG_THUE} đang thuê · {stats.TRONG} trống
                {stats.DA_GIU_CHO > 0 ? ` · ${stats.DA_GIU_CHO} giữ chỗ` : ''}
                {stats.TAM_NGUNG > 0 ? ` · ${stats.TAM_NGUNG} tạm ngừng` : ''}
              </Text>
            ) : null}
          </View>
          <View style={styles.topActions}>
            {hasAnyDeletableStats ? (
              <Button title="Chọn xóa" variant="secondary" compact onPress={enterSelectionMode} />
            ) : null}
            <Button title="Thêm phòng" compact onPress={() => router.push('/phong/them')} />
          </View>
        </View>
      ) : null}

      {!selectionMode && selectionNotice ? (
        <InfoBanner tone="warning" message={selectionNotice} />
      ) : null}

      {houseError ? (
        <View style={styles.errorStack}>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            variant="secondary"
            compact
            onPress={() => void refreshHouses?.()}
          />
        </View>
      ) : null}

      {(stats?.tongSo ?? 0) > 0 || hasFilters ? (
        <View style={styles.filterPanel}>
          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              size={18}
              tintColor={color.subtle}
            />
            <TextInput
              accessibilityLabel="Tìm kiếm theo tên phòng hoặc tên khách"
              placeholder="Tìm theo tên phòng hoặc tên khách..."
              placeholderTextColor={color.subtle}
              value={tuKhoa}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChangeText={(text) =>
                setFilterState({
                  houseId: selectedHouseId,
                  trangThai: trangThaiFilter,
                  khuDay: khuDayFilter,
                  tuKhoa: text,
                })
              }
              style={[styles.searchInput, webNoOutline]}
            />
            {tuKhoa.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xóa từ khóa"
                hitSlop={4}
                onPress={() => {
                  setFilterState({
                    houseId: selectedHouseId,
                    trangThai: trangThaiFilter,
                    khuDay: khuDayFilter,
                    tuKhoa: '',
                  });
                  setDebouncedTuKhoa('');
                }}
                style={styles.searchClearBtn}
              >
                <SymbolView
                  name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                  size={18}
                  tintColor={color.subtle}
                />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollRow}
          >
            <Chip
              label={`Tất cả${stats ? ` (${stats.tongSo})` : ''}`}
              selected={trangThaiFilter === undefined}
              onPress={() => {
                if (params.trangThai !== undefined) {
                  router.setParams({ trangThai: undefined });
                }
                setFilterState({
                  houseId: selectedHouseId,
                  trangThai: undefined,
                  khuDay: khuDayFilter,
                  tuKhoa,
                });
              }}
            />
            {visibleStatusChips.map((status) => (
              <Chip
                key={status}
                label={`${PHONG_STATUS_META[status].label}${stats ? ` (${stats[status]})` : ''}`}
                selected={trangThaiFilter === status}
                onPress={() => {
                  if (params.trangThai !== undefined) {
                    router.setParams({ trangThai: undefined });
                  }
                  setFilterState({
                    houseId: selectedHouseId,
                    trangThai: trangThaiFilter === status ? undefined : status,
                    khuDay: khuDayFilter,
                    tuKhoa,
                  });
                }}
              />
            ))}
          </ScrollView>

          {hierarchy.showDayRow ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label="Tất cả dãy"
                selected={khuDayFilter === undefined}
                onPress={() =>
                  setFilterState({
                    houseId: selectedHouseId,
                    trangThai: trangThaiFilter,
                    khuDay: undefined,
                    tuKhoa,
                  })
                }
              />
              {hierarchy.days.map((day) => (
                <Chip
                  key={day}
                  label={day}
                  selected={hierarchy.selectedDay === day}
                  onPress={() =>
                    setFilterState({
                      houseId: selectedHouseId,
                      trangThai: trangThaiFilter,
                      khuDay:
                        hierarchy.selectedDay === day && khuDayFilter === day ? undefined : day,
                      tuKhoa,
                    })
                  }
                />
              ))}
            </ScrollView>
          ) : null}

          {hierarchy.showFloorRow ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label="Tất cả tầng"
                selected={
                  hierarchy.days.length <= 1
                    ? khuDayFilter === undefined
                    : Boolean(hierarchy.selectedDay && khuDayFilter === hierarchy.selectedDay)
                }
                onPress={() =>
                  setFilterState({
                    houseId: selectedHouseId,
                    trangThai: trangThaiFilter,
                    khuDay: hierarchy.days.length <= 1 ? undefined : hierarchy.selectedDay,
                    tuKhoa,
                  })
                }
              />
              {hierarchy.floorsForSelectedDay.map((floor) => (
                <Chip
                  key={floor.value}
                  label={floor.label}
                  selected={khuDayFilter === floor.value}
                  onPress={() => {
                    const fallbackZone =
                      hierarchy.days.length <= 1 ? undefined : hierarchy.selectedDay;
                    setFilterState({
                      houseId: selectedHouseId,
                      trangThai: trangThaiFilter,
                      khuDay: khuDayFilter === floor.value ? fallbackZone : floor.value,
                      tuKhoa,
                    });
                  }}
                />
              ))}
            </ScrollView>
          ) : null}

          {!selectionMode && (hierarchy.days.length >= 1 || (stats?.tongSo ?? 0) > 0) ? (
            <View style={styles.filterFooterActions}>
              {hierarchy.days.length >= 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const targetDay = hierarchy.selectedDay ?? hierarchy.days[0]!;
                    const targetFloor =
                      activeParsedFilter && activeParsedFilter.day === targetDay
                        ? activeParsedFilter.tang
                        : null;
                    void openZoneModal({
                      day: targetDay,
                      tab: targetFloor ? 'floor' : 'day',
                      floor: targetFloor,
                    });
                  }}
                  style={({ pressed }) => [styles.renameDayBtn, pressed && styles.renameDayBtnPressed]}
                >
                  <SymbolView
                    name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                    size={15}
                    tintColor={color.primary}
                  />
                  <Text style={styles.renameDayBtnText}>
                    {hierarchy.selectedDay
                      ? `Quản lý "${hierarchy.selectedDay}"`
                      : 'Quản lý dãy / tầng'}
                  </Text>
                </Pressable>
              ) : null}
              {(stats?.tongSo ?? 0) > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/phong/dieu-chinh-gia')}
                  style={({ pressed }) => [styles.renameDayBtn, pressed && styles.renameDayBtnPressed]}
                >
                  <SymbolView
                    name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }}
                    size={15}
                    tintColor={color.primary}
                  />
                  <Text style={styles.renameDayBtnText}>Điều chỉnh giá</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {visibleError && currentData ? <FormError message={visibleError} /> : null}
    </View>
  );

  const listEmpty =
    (loading || isPendingHouse) && !currentData && !visibleError ? (
      <LoadingBox label="Đang tải danh sách phòng…" />
    ) : visibleError && !currentData ? (
      <ErrorRetryBox message={visibleError} onRetry={retry} />
    ) : currentData && currentData.danhSach.length === 0 ? (
      hasFilters ? (
        <EmptyBox
          icon={{ ios: 'building.2', android: 'apartment' }}
          title="Không tìm thấy phòng phù hợp"
          actionTitle="Xóa bộ lọc"
          onAction={clearFilters}
        />
      ) : (
        <EmptyBox
          icon={{ ios: 'building.2', android: 'apartment' }}
          title="Nhà trọ này chưa có phòng nào"
          description="Nhấn Thêm phòng để tạo một phòng hoặc hàng loạt phòng liên tiếp."
        />
      )
    ) : null;

  return (
    <Screen
      title="Danh sách phòng"
      hideTitle
      scrollable={false}
      floatingStatus={statusMessage}
      onDismissStatus={() => setStatusMessage('')}
    >
      {selectionMode ? (
        <View style={[styles.selectionBarWrap, { maxWidth: contentMaxWidth }]}>
          <View style={styles.selectionBar}>
            <View style={styles.selectionBarHeader}>
              <Text style={styles.selectionCount}>Đã chọn {selectedRooms.length} phòng</Text>
              <Button
                title="Hủy"
                variant="ghost"
                compact
                disabled={deletingBatch}
                onPress={exitSelectionMode}
              />
            </View>
            <View style={styles.selectionBarActions}>
              <Button
                title={
                  allDeletableSelected
                    ? 'Bỏ chọn tất cả'
                    : `Chọn tất cả (${deletableRooms.length})`
                }
                variant="soft"
                compact
                disabled={deletingBatch || deletableRooms.length === 0}
                onPress={toggleSelectAll}
              />
              <Button
                title={`Xóa (${selectedRooms.length})`}
                variant="danger"
                compact
                disabled={deletingBatch || selectedRooms.length === 0}
                onPress={() => {
                  setSelectionState((prev) => ({
                    houseId: activeHouseId,
                    active: true,
                    ids: prev.houseId === activeHouseId ? prev.ids : [],
                    notice: '',
                    error: '',
                  }));
                  setConfirmBatchOpen(true);
                }}
              />
            </View>
            {selectionNotice ? <InfoBanner tone="warning" message={selectionNotice} /> : null}
            {batchError ? <FormError message={batchError} /> : null}
          </View>
        </View>
      ) : null}

      <FlatList
        data={listItems}
        extraData={{ selectionMode, selectedIds, collapsedZones }}
        keyExtractor={(item) => item.key}
        style={styles.list}
        contentContainerStyle={[styles.listContent, { maxWidth: contentMaxWidth }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={listHeader}
        ListHeaderComponentStyle={styles.listHeader}
        ListEmptyComponent={listEmpty ?? undefined}
        ItemSeparatorComponent={ListSpacer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={color.primary}
            colors={[color.primary]}
          />
        }
        renderItem={({ item }) => {
          if (item.type === 'group') {
            const parsedGroup = parseKhuDay(item.zoneKey);
            return (
              <View style={[styles.groupHeader, !item.isFirst && styles.groupHeaderSpaced]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !item.collapsed }}
                  disabled={selectionMode}
                  onPress={() => toggleZoneCollapse(item.zoneKey)}
                  style={({ pressed }) => [
                    styles.groupToggleBtn,
                    pressed && !selectionMode && styles.groupHeaderPressed,
                  ]}
                >
                  <Text style={styles.groupTitle}>{item.title}</Text>
                  <Text style={styles.groupCount}>{item.count} phòng</Text>
                  {!selectionMode ? (
                    <SymbolView
                      name={
                        item.collapsed
                          ? {
                              ios: 'chevron.right',
                              android: 'chevron_right',
                              web: 'chevron_right',
                            }
                          : {
                              ios: 'chevron.down',
                              android: 'keyboard_arrow_down',
                              web: 'keyboard_arrow_down',
                            }
                      }
                      size={18}
                      tintColor={color.subtle}
                    />
                  ) : null}
                </Pressable>
                {!selectionMode ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Quản lý ${item.title}`}
                    hitSlop={6}
                    onPress={() => {
                      void openZoneModal({
                        day: parsedGroup.day,
                        tab: parsedGroup.tang ? 'floor' : 'day',
                        floor: parsedGroup.tang,
                      });
                    }}
                    style={({ pressed }) => [
                      styles.groupManageBtn,
                      pressed && styles.groupHeaderPressed,
                    ]}
                  >
                    <SymbolView
                      name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                      size={15}
                      tintColor={color.primary}
                    />
                  </Pressable>
                ) : null}
              </View>
            );
          }

          const { room } = item;
          const deletable = isDeletableRoom(room);
          const selected = selectionMode && deletable && selectedIdSet.has(room.maPhong);
          return (
            <Card
              onPress={() => handleRoomPress(room)}
              onLongPress={() => handleRoomLongPress(room)}
              style={[
                styles.roomCard,
                selectionMode
                  ? selected
                    ? styles.cardSelected
                    : !deletable
                      ? styles.cardNotDeletable
                      : undefined
                  : undefined,
              ]}
            >
              <View style={styles.cardHeader}>
                {selectionMode && deletable ? (
                  <View style={styles.selectIndicatorWrap}>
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
                      <View style={styles.selectCircleEmpty} />
                    )}
                  </View>
                ) : null}
                <View style={styles.roomTitleWrap}>
                  <Text style={styles.roomName}>{formatTenPhongDisplay(room.tenPhong)}</Text>
                  {!useGroupedLayout && room.khuDay ? (
                    <Text style={styles.khuDay}>{room.khuDay}</Text>
                  ) : null}
                </View>
                <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
              </View>
              <View style={styles.roomFooter}>
                <Text style={styles.price}>{formatVnd(room.giaThueNiemYet)} / tháng</Text>
                <Text style={styles.meta}>
                  Tối đa {room.soNguoiToiDa} người
                  {room.dienTich !== null ? ` · ${room.dienTich} m²` : ''}
                </Text>
              </View>
              {room.nguoiDungTen ? (
                <View style={styles.tenantMetaRow}>
                  <SymbolView
                    name={{ ios: 'person', android: 'person', web: 'person' }}
                    size={14}
                    tintColor={color.subtle}
                  />
                  <Text numberOfLines={1} style={styles.tenantMetaText}>
                    {room.nguoiDungTen}
                    {(room.soThanhVienDangO ?? 0) > 1
                      ? ` · ${room.soThanhVienDangO} người`
                      : ''}
                  </Text>
                </View>
              ) : null}
              {room.trangThai === TrangThaiPhong.DA_GIU_CHO && room.ghiChuGiuCho ? (
                <View style={styles.holdPill}>
                  <Text style={styles.holdNote}>Giữ chỗ: {room.ghiChuGiuCho}</Text>
                </View>
              ) : null}
              {selectionMode && !deletable ? (
                <Text style={styles.notDeletableHint}>
                  {room.trangThai === TrangThaiPhong.DANG_THUE
                    ? 'Đang thuê · không thể xóa'
                    : 'Đang giữ chỗ · không thể xóa'}
                </Text>
              ) : null}
            </Card>
          );
        }}
      />

      <ConfirmDialog
        visible={confirmBatchOpen && selectionMode && selectedRooms.length > 0}
        destructive
        busy={deletingBatch}
        title={`Xóa ${selectedRooms.length} phòng?`}
        message={buildBatchDeleteMessage(selectedRooms)}
        confirmTitle={deletingBatch ? 'Đang xóa…' : `Xóa ${selectedRooms.length} phòng`}
        onCancel={() => {
          if (!deletingBatch) setConfirmBatchOpen(false);
        }}
        onConfirm={() => {
          void handleConfirmBatchDelete();
        }}
      />

      {activeZoneModal !== null && activeZoneModal.days.length > 0 ? (
        <RenameDayModal
          maNhaTro={activeHouseId}
          days={activeZoneModal.days}
          initialDay={activeZoneModal.day}
          initialTab={activeZoneModal.tab}
          initialFloor={activeZoneModal.floor}
          rooms={activeZoneModal.rooms}
          sampleRoomsByDay={(() => {
            const samples: Record<string, string[]> = {};
            for (const r of activeZoneModal.rooms) {
              const day = parseKhuDay(r.khuDay).day;
              if (!day) continue;
              const bucket = samples[day];
              if (bucket) bucket.push(r.tenPhong);
              else samples[day] = [r.tenPhong];
            }
            return samples;
          })()}
          onCancel={() => setZoneModalState(null)}
          onSaved={(res) => {
            setZoneModalState(null);
            setCollapsedZonesState((prev) => {
              if (prev.houseId !== activeHouseId) return prev;
              return {
                houseId: activeHouseId,
                zones: prev.zones.map((z) => {
                  const parsed = parseKhuDay(z);
                  if (parsed.day !== res.tenDayCu) return z;
                  return parsed.tang
                    ? `${res.tenDayMoi}${KHU_DAY_TANG_SEPARATOR}${parsed.tang}`
                    : res.tenDayMoi;
                }),
              };
            });
            let nextKhuDayFilter = khuDayFilter;
            if (khuDayFilter) {
              const parsed = parseKhuDay(khuDayFilter);
              if (parsed.day === res.tenDayCu) {
                nextKhuDayFilter = parsed.tang
                  ? `${res.tenDayMoi}${KHU_DAY_TANG_SEPARATOR}${parsed.tang}`
                  : res.tenDayMoi;
              }
            }
            setStatusMessage(
              res.soPhongDoiTen > 0
                ? `Đã cập nhật "${res.tenDayMoi}" và đổi tên ${res.soPhongDoiTen} phòng.`
                : `Đã đổi tên dãy thành "${res.tenDayMoi}" (${res.soPhongCapNhat} phòng).`,
            );
            void refreshHouses?.();
            if (nextKhuDayFilter !== khuDayFilter) {
              setFilterState((prev) => ({
                ...prev,
                houseId: activeHouseId,
                khuDay: nextKhuDayFilter,
              }));
            } else {
              retry();
            }
          }}
          onFloorRenamed={(res) => {
            setZoneModalState(null);
            const oldZone = `${res.tenDay}${KHU_DAY_TANG_SEPARATOR}${res.tenTangCu}`;
            const newZone = `${res.tenDay}${KHU_DAY_TANG_SEPARATOR}${res.tenTangMoi}`;
            setCollapsedZonesState((prev) => {
              if (prev.houseId !== activeHouseId) return prev;
              return {
                houseId: activeHouseId,
                zones: prev.zones.map((z) => (z === oldZone ? newZone : z)),
              };
            });
            const nextKhuDayFilter = khuDayFilter === oldZone ? newZone : khuDayFilter;
            setStatusMessage(
              `Đã đổi tên "${res.tenTangCu}" thành "${res.tenTangMoi}" (${res.soPhongCapNhat} phòng).`,
            );
            void refreshHouses?.();
            if (nextKhuDayFilter !== khuDayFilter) {
              setFilterState((prev) => ({
                ...prev,
                houseId: activeHouseId,
                khuDay: nextKhuDayFilter,
              }));
            } else {
              retry();
            }
          }}
          onDeleted={(res) => {
            setZoneModalState(null);
            const targetLabel =
              res.scope === 'floor' && res.floor
                ? `${res.day} · ${res.floor}`
                : res.day;
            setStatusMessage(`Đã xóa ${targetLabel} (${res.deletedCount} phòng).`);
            let nextKhuDayFilter = khuDayFilter;
            if (khuDayFilter) {
              const parsed = parseKhuDay(khuDayFilter);
              if (res.scope === 'day' && parsed.day === res.day) {
                nextKhuDayFilter = undefined;
              } else if (
                res.scope === 'floor' &&
                parsed.day === res.day &&
                parsed.tang === res.floor
              ) {
                nextKhuDayFilter = res.day;
              }
            }
            void refreshHouses?.();
            if (nextKhuDayFilter !== khuDayFilter) {
              setFilterState((prev) => ({
                ...prev,
                houseId: activeHouseId,
                khuDay: nextKhuDayFilter,
              }));
            } else {
              retry();
            }
          }}
        />
      ) : null}
    </Screen>
  );
}

function ListSpacer() {
  return <View style={styles.listGap} />;
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  list: {
    flex: 1,
    width: '100%',
  },
  listContent: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: space.medium,
    paddingTop: space.md,
    paddingBottom: 32,
  },
  headerStack: {
    gap: space.md,
  },
  errorStack: {
    gap: space.small,
  },
  listHeader: {
    marginBottom: space.md,
  },
  listGap: {
    height: 10,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  topTextWrap: {
    flexGrow: 1,
    flexShrink: 1,
    gap: 2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
  },
  filterPanel: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.lg,
    padding: space.md,
    gap: 10,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    backgroundColor: color.surfaceMuted,
    borderWidth: 1,
    borderColor: color.inputBorder,
    borderRadius: radius.md,
    paddingLeft: space.md,
    paddingRight: space.xs,
  },
  searchBoxFocused: {
    borderColor: color.primary,
    borderWidth: 1.5,
    backgroundColor: color.surface,
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 15,
    color: color.text,
    paddingVertical: 6,
  },
  searchClearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  groupHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  groupToggleBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: space.xs,
    paddingVertical: space.small,
    borderRadius: radius.sm,
  },
  groupHeaderSpaced: {
    marginTop: 8,
  },
  groupHeaderPressed: {
    backgroundColor: color.segmentBg,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
    flex: 1,
  },
  groupCount: {
    fontSize: 13,
    fontWeight: '600',
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  groupManageBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomCard: {
    padding: 14,
    gap: 8,
  },
  selectionBarWrap: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: space.medium,
    paddingTop: space.small,
  },
  selectionBar: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.primaryBorder,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.small,
    ...theme.shadow.softCard,
  },
  selectionBarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  selectionCount: {
    fontSize: 16,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  selectionBarActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  cardSelected: {
    borderColor: color.primary,
    borderWidth: 1.5,
    backgroundColor: color.primarySoft,
  },
  cardNotDeletable: {
    opacity: 0.55,
  },
  selectIndicatorWrap: {
    paddingTop: 2,
  },
  selectCircleEmpty: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: color.inputBorder,
    backgroundColor: color.surface,
  },
  notDeletableHint: {
    fontSize: 12,
    fontWeight: '600',
    color: color.subtle,
  },
  houseCount: {
    fontSize: 13,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  filterScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  filterFooterActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  renameDayBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  renameDayBtnPressed: {
    opacity: 0.7,
  },
  renameDayBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: color.primary,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  roomTitleWrap: { flex: 1, gap: 2 },
  roomName: { fontSize: 17, fontWeight: '700', color: color.text },
  khuDay: { fontSize: 13, color: color.subtle, fontWeight: '600' },
  roomFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.small,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    fontSize: 13,
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  holdPill: {
    backgroundColor: color.warningSoft,
    borderWidth: 1,
    borderColor: color.warningBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  holdNote: { fontSize: 13, color: color.warning, fontWeight: '600' },
  tenantMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tenantMetaText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: color.secondaryText,
  },
});