// SCR-21
import { collapseSpaces, normalizeCompareText, taoTenPhong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { Chip, EmptyBox, InfoBanner } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  DEFAULT_KHU_DAY_SUGGESTIONS,
  KHU_DAY_TANG_SEPARATOR,
  compareKhuDayNatural,
  createPhong,
  formatVnd,
  listPhong,
  parseKhuDay,
  parseNonNegativeInt,
  parsePositiveDecimal,
  parseStrictNonNegativeInt,
  type PhongDto,
} from '@/lib/property-api';

type DayChoice =
  | { kind: 'unset' }
  | { kind: 'existing'; day: string }
  | { kind: 'new' };

type FloorChoice =
  | { kind: 'unset' }
  | { kind: 'none' }
  | { kind: 'existing'; floor: string }
  | { kind: 'new' };

interface TouchedFields {
  tenPhong: boolean;
  dienTich: boolean;
  soNguoi: boolean;
  giaThue: boolean;
}

const INITIAL_TOUCHED: TouchedFields = {
  tenPhong: false,
  dienTich: false,
  soNguoi: false,
  giaThue: false,
};

function pickMode<T extends string | number>(values: T[]): T | null {
  if (values.length === 0) return null;
  const counts = new Map<T, number>();
  let best: T = values[0]!;
  let bestCount = 0;
  for (const v of values) {
    const next = (counts.get(v) ?? 0) + 1;
    counts.set(v, next);
    if (next > bestCount) {
      best = v;
      bestCount = next;
    }
  }
  return best;
}

function topDistinct<T>(values: T[], max = 4): T[] {
  const counts = new Map<T, number>();
  const order: T[] = [];
  for (const v of values) {
    if (!counts.has(v)) order.push(v);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return order.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0)).slice(0, max);
}

function suggestNextFloorName(existingFloors: string[]): string {
  let maxNum = 0;
  for (const f of existingFloors) {
    const m = f.trim().match(/^(?:tầng|lầu)\s*(\d+)$/i);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (Number.isInteger(n) && n > maxNum) maxNum = n;
    }
  }
  return `Tầng ${maxNum + 1}`;
}

function suggestNextRoomName(
  roomsInZone: PhongDto[],
  roomsInDay: PhongDto[],
  allRooms: PhongDto[],
): string {
  const usedNames = new Set(allRooms.map((r) => r.tenPhong.trim().toLowerCase()));
  const candidates = roomsInZone.length > 0 ? roomsInZone : roomsInDay;

  let bestPrefix = '';
  let bestDigits = '';
  let bestVal = -1n;

  for (const r of candidates) {
    const match = r.tenPhong.trim().match(/^(.*?)([0-9]+)$/);
    if (!match?.[2]) continue;
    const val = BigInt(match[2]);
    if (val > bestVal || (val === bestVal && match[2].length > bestDigits.length)) {
      bestVal = val;
      bestPrefix = match[1] ?? '';
      bestDigits = match[2];
    }
  }

  if (bestVal >= 0n) {
    let candidateNum = bestVal + 1n;
    for (let step = 0; step < 50; step += 1) {
      const candidate = `${bestPrefix}${String(candidateNum).padStart(bestDigits.length, '0')}`;
      if (!usedNames.has(candidate.toLowerCase())) return candidate;
      candidateNum += 1n;
    }
    return `${bestPrefix}${String(bestVal + 1n).padStart(bestDigits.length, '0')}`;
  }

  return '';
}

function extractDaysAndFloors(khuDayList: string[]): {
  days: string[];
  floorsByDay: Map<string, string[]>;
  unflooredDays: Set<string>;
} {
  const daySet = new Set<string>();
  const floorSets = new Map<string, Set<string>>();
  const unflooredDays = new Set<string>();

  for (const raw of khuDayList) {
    const parsed = parseKhuDay(raw);
    if (!parsed.day) continue;
    daySet.add(parsed.day);
    if (parsed.tang) {
      const existing = floorSets.get(parsed.day) ?? new Set<string>();
      existing.add(parsed.tang);
      floorSets.set(parsed.day, existing);
    } else {
      unflooredDays.add(parsed.day);
    }
  }

  const days = Array.from(daySet).sort(compareKhuDayNatural);
  const floorsByDay = new Map<string, string[]>();
  for (const [day, set] of floorSets.entries()) {
    floorsByDay.set(day, Array.from(set).sort(compareKhuDayNatural));
  }

  return { days, floorsByDay, unflooredDays };
}

export default function AddPhongScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, refreshHouses } = useNhaTro();
  const { busy, error: serverError, run } = useAuthAction();

  const [houseData, setHouseData] = useState<{
    houseId: number | null;
    rooms: PhongDto[];
    khuDayList: string[];
  }>({ houseId: null, rooms: [], khuDayList: [] });

  const [dayChoice, setDayChoice] = useState<DayChoice>({ kind: 'unset' });
  const [customDay, setCustomDay] = useState('');
  const [floorChoice, setFloorChoice] = useState<FloorChoice>({ kind: 'unset' });
  const [newFloors, setNewFloors] = useState<string[]>([]);

  const [tenPhong, setTenPhong] = useState('');
  const [soLuongText, setSoLuongText] = useState('1');
  const [dienTichText, setDienTichText] = useState('');
  const [soNguoiText, setSoNguoiText] = useState('2');
  const [giaThueText, setGiaThueText] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [localError, setLocalError] = useState('');

  const touchedRef = useRef<TouchedFields>({ ...INITIAL_TOUCHED });
  const activeHouseRef = useRef<number | null>(null);

  const applySmartPrefill = useCallback(
    (dayVal: string, floorVal: string | null, rooms: PhongDto[]) => {
      const resolvedZone =
        dayVal && floorVal
          ? `${dayVal}${KHU_DAY_TANG_SEPARATOR}${floorVal}`
          : dayVal;
      const roomsInDay = dayVal
        ? rooms.filter((r) => parseKhuDay(r.khuDay).day === dayVal)
        : [];
      const roomsInZone = resolvedZone
        ? rooms.filter((r) => r.khuDay.trim() === resolvedZone)
        : [];
      const pool =
        roomsInZone.length > 0 ? roomsInZone : roomsInDay.length > 0 ? roomsInDay : rooms;
      const t = touchedRef.current;

      if (!t.tenPhong) {
        setTenPhong(suggestNextRoomName(roomsInZone, roomsInDay, rooms));
      }
      if (!t.dienTich) {
        const poolAreas = pool
          .map((r) => r.dienTich)
          .filter((v): v is number => v !== null);
        const modeArea =
          pickMode(poolAreas) ??
          pickMode(rooms.map((r) => r.dienTich).filter((v): v is number => v !== null));
        if (modeArea !== null) {
          setDienTichText(String(modeArea));
        }
      }
      if (!t.soNguoi) {
        const modeCap = pickMode(pool.map((r) => r.soNguoiToiDa));
        if (modeCap !== null) {
          setSoNguoiText(String(modeCap));
        }
      }
      if (!t.giaThue) {
        const modePrice = pickMode(pool.map((r) => r.giaThueNiemYet));
        if (modePrice !== null) {
          setGiaThueText(String(modePrice));
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      if (!selectedHouseId) return;
      let active = true;
      if (activeHouseRef.current !== selectedHouseId) {
        activeHouseRef.current = selectedHouseId;
        touchedRef.current = { ...INITIAL_TOUCHED };
        setDayChoice({ kind: 'unset' });
        setCustomDay('');
        setFloorChoice({ kind: 'unset' });
        setNewFloors([]);
        setTenPhong('');
        setSoLuongText('1');
        setDienTichText('');
        setSoNguoiText('2');
        setGiaThueText('');
        setGhiChu('');
        setLocalError('');
      }

      void listPhong(request, selectedHouseId)
        .then((res) => {
          if (!active) return;
          setHouseData({
            houseId: selectedHouseId,
            rooms: res.danhSach,
            khuDayList: res.khuDayList,
          });

          const { days, floorsByDay, unflooredDays } = extractDaysAndFloors(res.khuDayList);
          if (days.length === 1) {
            const soleDay = days[0]!;
            const floors = floorsByDay.get(soleDay) ?? [];
            const hasUnfloored = unflooredDays.has(soleDay);
            setDayChoice((prev) => (prev.kind === 'unset' ? { kind: 'existing', day: soleDay } : prev));
            if (floors.length === 0) {
              setFloorChoice((prev) => (prev.kind === 'unset' ? { kind: 'none' } : prev));
              applySmartPrefill(soleDay, null, res.danhSach);
            } else if (floors.length === 1 && !hasUnfloored) {
              const soleFloor = floors[0]!;
              setFloorChoice((prev) =>
                prev.kind === 'unset' ? { kind: 'existing', floor: soleFloor } : prev,
              );
              applySmartPrefill(soleDay, soleFloor, res.danhSach);
            }
          } else if (days.length === 0) {
            setDayChoice((prev) => (prev.kind === 'unset' ? { kind: 'new' } : prev));
            setFloorChoice((prev) => (prev.kind === 'unset' ? { kind: 'none' } : prev));
          }
        })
        .catch(() => {
          if (!active) return;
          setHouseData({ houseId: selectedHouseId, rooms: [], khuDayList: [] });
          setDayChoice((prev) => (prev.kind === 'unset' ? { kind: 'new' } : prev));
          setFloorChoice((prev) => (prev.kind === 'unset' ? { kind: 'none' } : prev));
        });

      return () => {
        active = false;
      };
    }, [applySmartPrefill, request, selectedHouseId]),
  );

  if (!selectedHouse) {
    return (
      <Screen title="Thêm phòng" hideTitle>
        <EmptyBox
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const isLoadedHouse = houseData.houseId === selectedHouse.maNhaTro;
  const existingRooms = isLoadedHouse ? houseData.rooms : [];
  const existingKhuDays = isLoadedHouse ? houseData.khuDayList : [];
  const { days, floorsByDay, unflooredDays } = extractDaysAndFloors(existingKhuDays);

  const isEmptyHouse = isLoadedHouse && days.length === 0;
  const selectedExistingDay = dayChoice.kind === 'existing' ? dayChoice.day : null;
  const floorsForSelectedDay = selectedExistingDay
    ? floorsByDay.get(selectedExistingDay) ?? []
    : [];
  const hasUnflooredInSelectedDay = selectedExistingDay
    ? unflooredDays.has(selectedExistingDay)
    : false;
  const showExistingFloorRow =
    dayChoice.kind === 'existing' && floorsForSelectedDay.length > 0;
  const showOptionalFloorToggle =
    (isEmptyHouse ||
      dayChoice.kind === 'new' ||
      (dayChoice.kind === 'existing' && floorsForSelectedDay.length === 0)) &&
    floorChoice.kind !== 'new';

  const parsedCount = soLuongText.trim() === '' ? 1 : parseStrictNonNegativeInt(soLuongText);
  const trimmedName = tenPhong.trim();
  const floorCountForCreate =
    floorChoice.kind === 'new' ? Math.max(1, newFloors.length) : 1;
  const totalRoomCount = parsedCount !== null ? parsedCount * floorCountForCreate : null;
  const previewNames =
    trimmedName &&
    totalRoomCount !== null &&
    totalRoomCount >= 1 &&
    totalRoomCount <= 200
      ? taoTenPhong(collapseSpaces(trimmedName), totalRoomCount)
      : [];
  const tooLongName = previewNames.find((name) => name.length > 50);

  const duplicateNewDay =
    dayChoice.kind === 'new' && customDay.trim()
      ? days.find((d) => normalizeCompareText(d) === normalizeCompareText(customDay)) ?? null
      : null;

  const duplicateRoomMatches = existingRooms
    .filter((r) =>
      previewNames.some((n) => normalizeCompareText(n) === normalizeCompareText(r.tenPhong)),
    )
    .map((r) => r.tenPhong);

  const areaChips = topDistinct(
    existingRooms.map((r) => r.dienTich).filter((v): v is number => v !== null),
    4,
  );
  const houseCaps = topDistinct(
    existingRooms.map((r) => r.soNguoiToiDa),
    4,
  );
  const capacityChips = Array.from(new Set([...houseCaps, 1, 2, 3, 4]))
    .slice(0, 4)
    .sort((a, b) => a - b);
  const priceChips = topDistinct(
    existingRooms.map((r) => r.giaThueNiemYet),
    4,
  );
  const noteChips = topDistinct(
    existingRooms.map((r) => r.ghiChu?.trim() ?? '').filter(Boolean),
    4,
  );

  function selectExistingDay(day: string) {
    if (localError) setLocalError('');
    setDayChoice({ kind: 'existing', day });
    const floors = floorsByDay.get(day) ?? [];
    const hasUnfloored = unflooredDays.has(day);
    setNewFloors([]);
    if (floors.length === 0) {
      setFloorChoice({ kind: 'none' });
      applySmartPrefill(day, null, existingRooms);
    } else if (floors.length === 1 && !hasUnfloored) {
      const soleFloor = floors[0]!;
      setFloorChoice({ kind: 'existing', floor: soleFloor });
      applySmartPrefill(day, soleFloor, existingRooms);
    } else {
      setFloorChoice({ kind: 'unset' });
      applySmartPrefill(day, null, existingRooms);
    }
  }

  function selectNewDay() {
    if (localError) setLocalError('');
    setDayChoice({ kind: 'new' });
    setFloorChoice({ kind: 'none' });
    setNewFloors([]);
    applySmartPrefill(customDay.trim(), null, existingRooms);
  }

  function selectExistingFloor(floor: string) {
    if (!selectedExistingDay) return;
    if (localError) setLocalError('');
    setFloorChoice({ kind: 'existing', floor });
    setNewFloors([]);
    applySmartPrefill(selectedExistingDay, floor, existingRooms);
  }

  function selectNoFloorInExistingDay() {
    if (!selectedExistingDay) return;
    if (localError) setLocalError('');
    setFloorChoice({ kind: 'none' });
    setNewFloors([]);
    applySmartPrefill(selectedExistingDay, null, existingRooms);
  }

  function activateNewFloorInput() {
    if (localError) setLocalError('');
    const isBrandNewDay = isEmptyHouse || days.length === 0 || dayChoice.kind === 'new';
    if (isBrandNewDay) {
      const initialFloors = ['Tầng trệt', 'Tầng 1'];
      setFloorChoice({ kind: 'new' });
      setNewFloors(initialFloors);
      applySmartPrefill(customDay.trim(), initialFloors[0]!, existingRooms);
      return;
    }
    const suggestion = suggestNextFloorName(floorsForSelectedDay);
    setFloorChoice({ kind: 'new' });
    setNewFloors([suggestion]);
    const activeDay = dayChoice.kind === 'existing' ? dayChoice.day : customDay.trim();
    applySmartPrefill(activeDay, suggestion, existingRooms);
  }

  function addAnotherNewFloor() {
    if (localError) setLocalError('');
    if (newFloors.length >= 50) {
      setLocalError('Chỉ có thể thêm tối đa 50 tầng mỗi lần.');
      return;
    }
    const suggestion = suggestNextFloorName([
      ...floorsForSelectedDay,
      ...newFloors.map((f) => f.trim()).filter(Boolean),
    ]);
    setNewFloors((prev) => [...prev, suggestion]);
  }

  function updateNewFloor(index: number, val: string) {
    if (localError) setLocalError('');
    setNewFloors((prev) => prev.map((f, idx) => (idx === index ? val : f)));
    if (index === 0) {
      const activeDay =
        dayChoice.kind === 'existing' ? dayChoice.day : customDay.trim();
      applySmartPrefill(activeDay, val.trim() || null, existingRooms);
    }
  }

  function clearNewFloors() {
    if (localError) setLocalError('');
    setFloorChoice({ kind: showExistingFloorRow ? 'unset' : 'none' });
    setNewFloors([]);
    const activeDay =
      dayChoice.kind === 'existing' ? dayChoice.day : customDay.trim();
    applySmartPrefill(activeDay, null, existingRooms);
  }

  function removeNewFloor(index: number) {
    if (localError) setLocalError('');
    if (newFloors.length <= 1) {
      clearNewFloors();
      return;
    }
    setNewFloors((prev) => prev.filter((_, idx) => idx !== index));
  }

  function resolveZonesOrError(): string[] | null {
    let dayPart = '';
    if (dayChoice.kind === 'existing') {
      dayPart = dayChoice.day;
    } else if (dayChoice.kind === 'new' || isEmptyHouse) {
      dayPart = collapseSpaces(customDay);
      if (!dayPart) {
        setLocalError('Vui lòng nhập khu hoặc dãy.');
        return null;
      }
      if (!isEmptyHouse && days.length > 0) {
        const dup = days.find((d) => normalizeCompareText(d) === normalizeCompareText(dayPart));
        if (dup) {
          setLocalError(
            `Dãy "${dup}" đã tồn tại trong nhà trọ. Vui lòng chọn dãy đó ở phía trên hoặc đặt tên khác.`,
          );
          return null;
        }
      }
    } else {
      setLocalError('Vui lòng chọn hoặc nhập khu / dãy.');
      return null;
    }

    if (dayPart.includes(KHU_DAY_TANG_SEPARATOR)) {
      setLocalError(`Tên khu/dãy không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`);
      return null;
    }

    if (floorChoice.kind === 'new') {
      const cleanedFloors = newFloors.map(collapseSpaces);
      if (cleanedFloors.length === 0 || cleanedFloors.some((f) => !f)) {
        setLocalError(
          showExistingFloorRow || cleanedFloors.length > 1
            ? 'Vui lòng nhập đầy đủ tên cho các tầng mới hoặc bấm Bỏ tầng trống.'
            : 'Vui lòng nhập tên tầng hoặc chọn Bỏ tầng.',
        );
        return null;
      }

      const seenFloorKeys = new Set<string>();
      const zones: string[] = [];
      for (const floorPart of cleanedFloors) {
        if (floorPart.includes(KHU_DAY_TANG_SEPARATOR)) {
          setLocalError(`Tên tầng không được chứa chuỗi "${KHU_DAY_TANG_SEPARATOR}".`);
          return null;
        }
        const key = normalizeCompareText(floorPart);
        if (seenFloorKeys.has(key)) {
          setLocalError(`Tên tầng "${floorPart}" đang bị trùng lặp trong danh sách thêm mới.`);
          return null;
        }
        seenFloorKeys.add(key);

        if (dayChoice.kind === 'existing') {
          const existingMatch = floorsForSelectedDay.find(
            (existing) => normalizeCompareText(existing) === key,
          );
          if (existingMatch) {
            setLocalError(`Tầng "${existingMatch}" đã tồn tại trong "${dayPart}".`);
            return null;
          }
        }

        const combined = `${dayPart}${KHU_DAY_TANG_SEPARATOR}${floorPart}`;
        if (combined.length > 50) {
          setLocalError(`Khu hoặc dãy "${combined}" vượt quá 50 ký tự, vui lòng rút ngắn.`);
          return null;
        }
        zones.push(combined);
      }
      return zones;
    }

    let floorPart: string | null = null;
    if (showExistingFloorRow) {
      if (floorChoice.kind === 'existing') {
        floorPart = floorChoice.floor;
      } else if (floorChoice.kind === 'none' && hasUnflooredInSelectedDay) {
        floorPart = null;
      } else {
        setLocalError('Vui lòng chọn tầng cho dãy đã chọn.');
        return null;
      }
    }

    const combined = floorPart
      ? `${dayPart}${KHU_DAY_TANG_SEPARATOR}${floorPart}`
      : dayPart;
    if (combined.length > 50) {
      setLocalError(`Khu hoặc dãy "${combined}" vượt quá 50 ký tự, vui lòng rút ngắn.`);
      return null;
    }
    return [combined];
  }

  function handleSave() {
    if (!selectedHouse) return;

    const resolvedZones = resolveZonesOrError();
    if (!resolvedZones || resolvedZones.length === 0) return;

    if (!trimmedName) {
      setLocalError('Vui lòng nhập tên phòng.');
      return;
    }
    const soLuong = parsedCount;
    if (soLuong === null || soLuong < 1 || soLuong > 200) {
      setLocalError('Số lượng phòng tạo phải là số nguyên từ 1 đến 200.');
      return;
    }
    if (resolvedZones.length * soLuong > 200) {
      setLocalError(
        `Tổng số phòng tạo cùng lúc (${resolvedZones.length * soLuong}) vượt quá giới hạn 200 phòng.`,
      );
      return;
    }
    if (tooLongName) {
      setLocalError(`Tên phòng "${tooLongName}" vượt quá 50 ký tự, vui lòng rút ngắn tên gốc.`);
      return;
    }
    if (duplicateRoomMatches.length > 0) {
      setLocalError(`Tên phòng đã tồn tại trong nhà trọ: ${duplicateRoomMatches.join(', ')}.`);
      return;
    }

    const soNguoiToiDa = parseStrictNonNegativeInt(soNguoiText);
    if (soNguoiToiDa === null || soNguoiToiDa < 1) {
      setLocalError('Số người ở tối đa phải là số nguyên từ 1 trở lên.');
      return;
    }

    const giaThueNiemYet = parseNonNegativeInt(giaThueText);
    if (giaThueNiemYet === null) {
      setLocalError('Giá thuê niêm yết phải là số nguyên không âm (đồng).');
      return;
    }

    let dienTich: number | null = null;
    if (dienTichText.trim().length > 0) {
      dienTich = parsePositiveDecimal(dienTichText);
      if (dienTich === null || dienTich > 9999.99) {
        setLocalError('Diện tích phải là số dương tối đa 9999.99 m² (tối đa 2 chữ số thập phân).');
        return;
      }
    }

    setLocalError('');
    void run(async () => {
      await createPhong(request, selectedHouse.maNhaTro, {
        tenPhong: collapseSpaces(trimmedName),
        khuDay: resolvedZones[0]!,
        ...(resolvedZones.length > 1 ? { danhSachKhuDay: resolvedZones } : {}),
        ...(days.length > 0 && dayChoice.kind === 'new' ? { laDayMoi: true } : {}),
        ...(floorChoice.kind === 'new' ? { laTangMoi: true } : {}),
        dienTich,
        soNguoiToiDa,
        giaThueNiemYet,
        ghiChu: ghiChu.trim() || null,
        soLuong,
      });
      await refreshHouses(selectedHouse.maNhaTro);
      safeBack(router, '/phong');
    });
  }

  return (
    <Screen title="Thêm phòng" hideTitle>
      {isEmptyHouse || days.length === 0 ? (
        <>
          <TextField
            label="Khu hoặc dãy *"
            autoCapitalize="words"
            maxLength={50}
            placeholder="Ví dụ: Dãy 1, Tầng 1, Khu A"
            value={customDay}
            onChangeText={(val) => {
              setCustomDay(val);
              if (localError) setLocalError('');
            }}
            editable={!busy}
          />
          <View style={styles.chipSection}>
            <Text style={styles.chipCaption}>Gợi ý nhanh:</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {DEFAULT_KHU_DAY_SUGGESTIONS.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={customDay.trim() === item}
                  disabled={busy}
                  onPress={() => {
                    setCustomDay(item);
                    if (localError) setLocalError('');
                  }}
                />
              ))}
              {floorChoice.kind !== 'new' ? (
                <Chip
                  label="+ Thêm tầng"
                  selected={false}
                  disabled={busy}
                  onPress={activateNewFloorInput}
                />
              ) : null}
            </ScrollView>
          </View>
        </>
      ) : (
        <View style={styles.chipSection}>
          <Text style={styles.fieldLabel}>Khu / dãy *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {days.map((day) => (
              <Chip
                key={day}
                label={day}
                selected={dayChoice.kind === 'existing' && dayChoice.day === day}
                disabled={busy}
                onPress={() => selectExistingDay(day)}
              />
            ))}
            <Chip
              label="+ Dãy mới"
              selected={dayChoice.kind === 'new'}
              disabled={busy}
              onPress={selectNewDay}
            />
          </ScrollView>
          {dayChoice.kind === 'new' ? (
            <>
              <TextField
                label="Tên dãy mới *"
                autoCapitalize="words"
                maxLength={50}
                placeholder="Ví dụ: Dãy D, Khu Sau"
                value={customDay}
                onChangeText={(val) => {
                  setCustomDay(val);
                  if (localError) setLocalError('');
                }}
                editable={!busy}
              />
              {duplicateNewDay ? (
                <InfoBanner
                  tone="warning"
                  message={`Dãy "${duplicateNewDay}" đã tồn tại. Hãy bấm chọn chip "${duplicateNewDay}" ở trên hoặc đổi tên dãy khác.`}
                />
              ) : null}
            </>
          ) : null}
        </View>
      )}

      {showExistingFloorRow ? (
        <View style={styles.chipSection}>
          <Text style={styles.fieldLabel}>Tầng *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {hasUnflooredInSelectedDay ? (
              <Chip
                label="Chung (không tầng)"
                selected={floorChoice.kind === 'none'}
                disabled={busy}
                onPress={selectNoFloorInExistingDay}
              />
            ) : null}
            {floorsForSelectedDay.map((floor) => (
              <Chip
                key={floor}
                label={floor}
                selected={floorChoice.kind === 'existing' && floorChoice.floor === floor}
                disabled={busy}
                onPress={() => selectExistingFloor(floor)}
              />
            ))}
            <Chip
              label="+ Tầng mới"
              selected={floorChoice.kind === 'new'}
              disabled={busy}
              onPress={activateNewFloorInput}
            />
          </ScrollView>
        </View>
      ) : null}

      {showOptionalFloorToggle && !(isEmptyHouse || days.length === 0) ? (
        <View style={styles.inlineFloorAction}>
          <Chip
            label="+ Thêm tầng"
            selected={false}
            disabled={busy}
            onPress={activateNewFloorInput}
          />
        </View>
      ) : null}

      {floorChoice.kind === 'new' ? (
        <View style={styles.newFloorWrap}>
          {newFloors.map((floorVal, index) => (
            <View key={`new-floor-${index}`} style={styles.newFloorItem}>
              <TextField
                label={
                  newFloors.length > 1
                    ? `Tên tầng ${index + 1} *`
                    : showExistingFloorRow
                      ? 'Tên tầng mới *'
                      : 'Tầng (tùy chọn)'
                }
                autoCapitalize="words"
                maxLength={40}
                placeholder="Ví dụ: Tầng 2"
                value={floorVal}
                onChangeText={(val) => updateNewFloor(index, val)}
                editable={!busy}
              />
              {newFloors.length > 1 ? (
                <View style={styles.inlineFloorAction}>
                  <Chip
                    label={`Bỏ ${floorVal.trim() || `tầng ${index + 1}`}`}
                    selected={false}
                    disabled={busy}
                    onPress={() => removeNewFloor(index)}
                  />
                </View>
              ) : null}
            </View>
          ))}
          <View style={styles.chipRow}>
            <Chip
              label="+ Thêm tầng nữa"
              selected={false}
              disabled={busy}
              onPress={addAnotherNewFloor}
            />
            {!showExistingFloorRow ? (
              <Chip
                label={newFloors.length > 1 ? 'Bỏ chia tầng' : 'Bỏ tầng'}
                selected={false}
                disabled={busy}
                onPress={clearNewFloors}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      <TextField
        label={previewNames.length > 1 ? 'Mẫu tên phòng *' : 'Tên phòng *'}
        autoCapitalize="words"
        maxLength={50}
        placeholder="Ví dụ: P101"
        value={tenPhong}
        onChangeText={(val) => {
          touchedRef.current.tenPhong = true;
          setTenPhong(val);
          if (localError) setLocalError('');
        }}
        editable={!busy}
      />
      <TextField
        label={floorCountForCreate > 1 ? 'Số phòng mỗi tầng' : 'Số lượng phòng cần tạo'}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="1"
        value={soLuongText}
        onChangeText={setSoLuongText}
        editable={!busy}
      />
      {tooLongName || previewNames.length > 1 ? (
        <InfoBanner
          tone={tooLongName ? 'warning' : 'info'}
          message={
            tooLongName
              ? `Tên phòng "${tooLongName}" vượt quá 50 ký tự, vui lòng rút ngắn tên gốc.`
              : floorCountForCreate > 1 && parsedCount !== null
                ? `Sẽ tạo ${previewNames.length} phòng cho ${floorCountForCreate} tầng: ${newFloors
                    .map((fl, idx) => {
                      const slice = previewNames.slice(
                        idx * parsedCount,
                        (idx + 1) * parsedCount,
                      );
                      const range =
                        slice.length > 1
                          ? `${slice[0]}–${slice[slice.length - 1]}`
                          : (slice[0] ?? '');
                      return `${fl.trim() || `Tầng ${idx + 1}`} (${range})`;
                    })
                    .join(', ')}`
                : `Phòng sẽ được tạo từ ${previewNames[0]} đến ${previewNames[previewNames.length - 1]}`
          }
        />
      ) : null}

      <View style={styles.fieldWithChips}>
        <TextField
          label="Diện tích (tùy chọn)"
          suffix="m²"
          keyboardType="decimal-pad"
          placeholder="Ví dụ: 20"
          value={dienTichText}
          onChangeText={(val) => {
            touchedRef.current.dienTich = true;
            setDienTichText(val);
          }}
          editable={!busy}
        />
        {areaChips.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {areaChips.map((area) => (
              <Chip
                key={area}
                label={`${area} m²`}
                selected={dienTichText.trim() === String(area)}
                disabled={busy}
                onPress={() => {
                  touchedRef.current.dienTich = true;
                  setDienTichText(String(area));
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.fieldWithChips}>
        <TextField
          label="Số người ở tối đa"
          keyboardType="number-pad"
          maxLength={3}
          placeholder="2"
          value={soNguoiText}
          onChangeText={(val) => {
            touchedRef.current.soNguoi = true;
            setSoNguoiText(val);
          }}
          editable={!busy}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {capacityChips.map((cap) => (
            <Chip
              key={cap}
              label={`${cap} người`}
              selected={soNguoiText.trim() === String(cap)}
              disabled={busy}
              onPress={() => {
                touchedRef.current.soNguoi = true;
                setSoNguoiText(String(cap));
              }}
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.fieldWithChips}>
        <TextField
          label="Giá thuê niêm yết (đồng / tháng)"
          money
          placeholder="Ví dụ: 3.000.000đ"
          value={giaThueText}
          onChangeText={(val) => {
            touchedRef.current.giaThue = true;
            setGiaThueText(val);
          }}
          editable={!busy}
        />
        {priceChips.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {priceChips.map((price) => (
              <Chip
                key={price}
                label={formatVnd(price)}
                selected={giaThueText === String(price)}
                disabled={busy}
                onPress={() => {
                  touchedRef.current.giaThue = true;
                  setGiaThueText(String(price));
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.fieldWithChips}>
        <TextField
          label="Ghi chú đặc điểm phòng (tùy chọn)"
          autoCapitalize="sentences"
          maxLength={255}
          placeholder="Ví dụ: Có gác lửng, cửa sổ hướng đông..."
          value={ghiChu}
          onChangeText={setGhiChu}
          editable={!busy}
          onSubmitEditing={handleSave}
        />
        {noteChips.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {noteChips.map((note) => (
              <Chip
                key={note}
                label={note.length > 32 ? `${note.slice(0, 31)}…` : note}
                selected={ghiChu.trim() === note}
                disabled={busy}
                onPress={() => setGhiChu(note)}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <FormError message={localError || serverError} />
      <Button
        title={busy ? 'Đang tạo phòng…' : 'Lưu phòng'}
        disabled={busy}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={() => safeBack(router, '/phong')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fieldLabel: {
    fontSize: theme.font.label,
    fontWeight: '600',
    color: theme.color.muted,
  },
  chipSection: {
    gap: theme.space.small,
  },
  fieldWithChips: {
    gap: theme.space.small,
  },
  inlineFloorAction: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  newFloorWrap: {
    gap: theme.space.small,
  },
  newFloorItem: {
    gap: theme.space.xs,
  },
  chipCaption: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.color.muted,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.small,
    paddingVertical: 2,
  },
});
