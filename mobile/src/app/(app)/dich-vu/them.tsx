// SCR-18
import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  collapseSpaces,
  normalizeServiceCompareKey,
} from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, FormStatus, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { ServiceRoomPicker, type MeterRequirementCheck } from '@/components/service-room-picker';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  CACH_TINH_LABEL,
  LOAI_DICH_VU_LABEL,
  createDichVu,
  defaultServiceUnit,
  formatUnitDisplay,
  formatVnd,
  listDichVu,
  moLaiDichVu,
  parseNonNegativeInt,
  type ActiveRoomOptionDto,
  type DichVuDto,
} from '@/lib/property-api';

const ALLOWED_CACH_TINH: Record<LoaiDichVu, readonly CachTinhDichVu[]> = {
  [LoaiDichVu.DIEN]: [CachTinhDichVu.THEO_CHI_SO],
  [LoaiDichVu.NUOC]: [
    CachTinhDichVu.THEO_CHI_SO,
    CachTinhDichVu.THEO_SO_SUAT,
    CachTinhDichVu.CO_DINH_THANG,
  ],
  [LoaiDichVu.KHAC]: [CachTinhDichVu.CO_DINH_THANG, CachTinhDichVu.THEO_SO_SUAT],
};

function pickInitialLoai(
  preset: string | undefined,
  hasActiveDien: boolean,
  hasActiveNuoc: boolean,
): LoaiDichVu {
  if (preset === LoaiDichVu.DIEN && !hasActiveDien) return LoaiDichVu.DIEN;
  if (preset === LoaiDichVu.NUOC && !hasActiveNuoc) return LoaiDichVu.NUOC;
  if (preset === LoaiDichVu.KHAC) return LoaiDichVu.KHAC;
  if (!hasActiveDien) return LoaiDichVu.DIEN;
  if (!hasActiveNuoc) return LoaiDichVu.NUOC;
  return LoaiDichVu.KHAC;
}

interface PendingServiceItem {
  key: string;
  draftKind: 'dien' | 'nuoc' | 'khac-list' | 'khac-current';
  khacId?: number;
  displayName: string;
  tenDichVu?: string;
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
  donViTinh: string;
  donGia: number;
}

interface KhacDraftItem {
  id: number;
  tenDichVu: string;
  cachTinh: CachTinhDichVu;
  donGia: number;
}

export default function AddDichVuScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ presetLoai?: string; onboarding?: string }>();
  const presetLoai = typeof params.presetLoai === 'string' ? params.presetLoai : undefined;
  const isOnboarding = params.onboarding === '1';
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, refreshHouses } = useNhaTro();
  const { busy, error: serverError, run, setError: setServerError } = useAuthAction();

  useEffect(() => {
    if (!isOnboarding || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/trang-chu');
      return true;
    });
    return () => sub.remove();
  }, [isOnboarding, router]);

  const [existingState, setExistingState] = useState<{
    houseId: number | null;
    services: DichVuDto[];
    activeRooms: ActiveRoomOptionDto[];
  }>({ houseId: null, services: [], activeRooms: [] });
  const [settledHouseId, setSettledHouseId] = useState<number | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [existingError, setExistingError] = useState('');

  const [activeLoai, setActiveLoai] = useState<LoaiDichVu>(LoaiDichVu.DIEN);

  // Giữ nháp độc lập cho Điện, Nước và Dịch vụ khác để chuyển tab không dính giá hoặc mất dữ liệu.
  const [dienPriceText, setDienPriceText] = useState('');

  const [nuocMethod, setNuocMethod] = useState<CachTinhDichVu>(CachTinhDichVu.THEO_CHI_SO);
  const [nuocPriceText, setNuocPriceText] = useState('');

  const [khacMethod, setKhacMethod] = useState<CachTinhDichVu>(CachTinhDichVu.CO_DINH_THANG);
  const [khacName, setKhacName] = useState('');
  const [khacPriceText, setKhacPriceText] = useState('');
  const [khacList, setKhacList] = useState<KhacDraftItem[]>([]);
  const [nextKhacId, setNextKhacId] = useState(1);
  const [selectedHopDongIds, setSelectedHopDongIds] = useState<number[]>([]);

  const [localError, setLocalError] = useState('');
  const [partialStatus, setPartialStatus] = useState('');

  const loadExisting = useCallback(async () => {
    if (selectedHouseId === null) {
      return {
        houseId: null,
        danhSach: [] as DichVuDto[],
        phongDangThue: [] as ActiveRoomOptionDto[],
      };
    }
    const res = await listDichVu(request, selectedHouseId);
    return {
      houseId: selectedHouseId,
      danhSach: res.danhSach,
      phongDangThue: res.phongDangThue ?? [],
    };
  }, [request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      if (selectedHouseId === null) {
        setLoadingExisting(false);
        return;
      }
      let active = true;
      setLoadingExisting(true);
      setExistingError('');
      void loadExisting()
        .then((res) => {
          if (!active) return;
          setExistingState({
            houseId: res.houseId,
            services: res.danhSach,
            activeRooms: res.phongDangThue,
          });
          setSettledHouseId(res.houseId);
          setExistingError('');
          const activeOnly = res.danhSach.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
          const hasDien = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.DIEN);
          const hasNuoc = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.NUOC);
          setActiveLoai((prev) => {
            if (prev === LoaiDichVu.DIEN && !hasDien && presetLoai !== LoaiDichVu.NUOC && presetLoai !== LoaiDichVu.KHAC) {
              return LoaiDichVu.DIEN;
            }
            if (prev === LoaiDichVu.NUOC && !hasNuoc && presetLoai !== LoaiDichVu.KHAC) {
              return LoaiDichVu.NUOC;
            }
            if (prev === LoaiDichVu.KHAC && !presetLoai) {
              return LoaiDichVu.KHAC;
            }
            return pickInitialLoai(presetLoai, hasDien, hasNuoc);
          });
        })
        .catch((err) => {
          if (!active) return;
          setSettledHouseId(selectedHouseId);
          setExistingError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoadingExisting(false);
        });
      return () => {
        active = false;
      };
    }, [loadExisting, presetLoai, selectedHouseId]),
  );

  function retryLoadExisting() {
    if (selectedHouseId === null) return;
    setLoadingExisting(true);
    setExistingError('');
    void loadExisting()
      .then((res) => {
        setExistingState({
          houseId: res.houseId,
          services: res.danhSach,
          activeRooms: res.phongDangThue,
        });
        setSettledHouseId(res.houseId);
        const activeOnly = res.danhSach.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
        const hasDien = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.DIEN);
        const hasNuoc = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.NUOC);
        setActiveLoai(pickInitialLoai(presetLoai, hasDien, hasNuoc));
      })
      .catch((err) => {
        setSettledHouseId(selectedHouseId);
        setExistingError(errorMessage(err));
      })
      .finally(() => setLoadingExisting(false));
  }

  if (!selectedHouse) {
    return (
      <Screen title="Thêm dịch vụ" hideTitle>
        <EmptyBox
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const isPendingHouse = settledHouseId !== selectedHouse.maNhaTro;
  const allExisting =
    existingState.houseId === selectedHouse.maNhaTro ? existingState.services : [];
  const activeExisting = allExisting.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
  const currentActiveRooms =
    existingState.houseId === selectedHouse.maNhaTro ? existingState.activeRooms : [];
  const hasActiveDien = activeExisting.some((s) => s.loaiDichVu === LoaiDichVu.DIEN);
  const hasActiveNuoc = activeExisting.some((s) => s.loaiDichVu === LoaiDichVu.NUOC);
  const stoppedDien = !hasActiveDien
    ? (allExisting.find(
        (s) => s.loaiDichVu === LoaiDichVu.DIEN && s.trangThai === TrangThaiDichVu.NGUNG,
      ) ?? null)
    : null;
  const stoppedNuoc = !hasActiveNuoc
    ? (allExisting.find(
        (s) => s.loaiDichVu === LoaiDichVu.NUOC && s.trangThai === TrangThaiDichVu.NGUNG,
      ) ?? null)
    : null;

  const effectiveActiveLoai =
    activeLoai === LoaiDichVu.DIEN && hasActiveDien
      ? hasActiveNuoc
        ? LoaiDichVu.KHAC
        : LoaiDichVu.NUOC
      : activeLoai === LoaiDichVu.NUOC && hasActiveNuoc
        ? LoaiDichVu.KHAC
        : activeLoai;

  const clearErrors = () => {
    setLocalError('');
    setServerError('');
  };

  const currentTabStoppedService =
    effectiveActiveLoai === LoaiDichVu.DIEN
      ? stoppedDien
      : effectiveActiveLoai === LoaiDichVu.NUOC
        ? stoppedNuoc
        : null;

  const nuocUnit = defaultServiceUnit(LoaiDichVu.NUOC, nuocMethod);
  const khacUnit = defaultServiceUnit(LoaiDichVu.KHAC, khacMethod);

  const pendingItems: PendingServiceItem[] = [];
  const parsedDien =
    !hasActiveDien && !stoppedDien && dienPriceText.trim()
      ? parseNonNegativeInt(dienPriceText)
      : null;
  if (parsedDien !== null) {
    pendingItems.push({
      key: 'dien',
      draftKind: 'dien',
      displayName: 'Điện',
      tenDichVu: 'Điện',
      loaiDichVu: LoaiDichVu.DIEN,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'kWh',
      donGia: parsedDien,
    });
  }

  const parsedNuoc =
    !hasActiveNuoc && !stoppedNuoc && nuocPriceText.trim()
      ? parseNonNegativeInt(nuocPriceText)
      : null;
  if (parsedNuoc !== null) {
    pendingItems.push({
      key: 'nuoc',
      draftKind: 'nuoc',
      displayName: 'Nước',
      tenDichVu: 'Nước',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: nuocMethod,
      donViTinh: nuocUnit,
      donGia: parsedNuoc,
    });
  }

  for (const item of khacList) {
    pendingItems.push({
      key: `khac-${item.id}`,
      draftKind: 'khac-list',
      khacId: item.id,
      displayName: item.tenDichVu,
      tenDichVu: item.tenDichVu,
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: item.cachTinh,
      donViTinh: defaultServiceUnit(LoaiDichVu.KHAC, item.cachTinh),
      donGia: item.donGia,
    });
  }

  const trimmedKhacName = khacName.trim();
  const parsedKhac = khacPriceText.trim() ? parseNonNegativeInt(khacPriceText) : null;
  if (trimmedKhacName && parsedKhac !== null) {
    pendingItems.push({
      key: 'khac-current',
      draftKind: 'khac-current',
      displayName: trimmedKhacName,
      tenDichVu: trimmedKhacName,
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: khacMethod,
      donViTinh: khacUnit,
      donGia: parsedKhac,
    });
  }

  function removeDraftItem(item: PendingServiceItem) {
    clearErrors();
    if (item.draftKind === 'dien') setDienPriceText('');
    else if (item.draftKind === 'nuoc') setNuocPriceText('');
    else if (item.draftKind === 'khac-current') {
      setKhacName('');
      setKhacPriceText('');
    } else if (item.khacId !== undefined) {
      setKhacList((prev) => prev.filter((row) => row.id !== item.khacId));
    }
  }

  function selectDraftItem(item: PendingServiceItem) {
    clearErrors();
    if (item.draftKind === 'dien') {
      setActiveLoai(LoaiDichVu.DIEN);
      return;
    }
    if (item.draftKind === 'nuoc') {
      setActiveLoai(LoaiDichVu.NUOC);
      return;
    }
    if (item.draftKind === 'khac-current') {
      setActiveLoai(LoaiDichVu.KHAC);
      return;
    }
    if (item.draftKind === 'khac-list' && item.khacId !== undefined) {
      if ((trimmedKhacName && parsedKhac === null) || (!trimmedKhacName && parsedKhac !== null)) {
        setActiveLoai(LoaiDichVu.KHAC);
        setLocalError(
          trimmedKhacName
            ? `Vui lòng nhập đơn giá cho dịch vụ "${trimmedKhacName}" hoặc xóa tên nếu không tạo.`
            : 'Vui lòng nhập tên cho dịch vụ khác đang nhập giá.',
        );
        return;
      }

      if (trimmedKhacName && parsedKhac !== null) {
        const dupError = findDuplicateNameError(trimmedKhacName);
        if (dupError) {
          setActiveLoai(LoaiDichVu.KHAC);
          setLocalError(dupError);
          return;
        }
        const queuedId = nextKhacId;
        setKhacList((prev) => [
          ...prev.filter((row) => row.id !== item.khacId),
          {
            id: queuedId,
            tenDichVu: trimmedKhacName,
            cachTinh: khacMethod,
            donGia: parsedKhac,
          },
        ]);
        setNextKhacId((id) => id + 1);
      } else {
        setKhacList((prev) => prev.filter((row) => row.id !== item.khacId));
      }

      setKhacMethod(item.cachTinh);
      setKhacName(item.tenDichVu ?? item.displayName);
      setKhacPriceText(String(item.donGia));
      setActiveLoai(LoaiDichVu.KHAC);
    }
  }

  function findDuplicateNameError(name: string): string | null {
    const cleanName = collapseSpaces(name);
    const key = normalizeServiceCompareKey(cleanName);
    const matchedExisting = allExisting.find((x) => normalizeServiceCompareKey(x.tenDichVu) === key);
    if (matchedExisting) {
      if (matchedExisting.trangThai === TrangThaiDichVu.NGUNG) {
        return `Dịch vụ "${matchedExisting.tenDichVu}" đang ở mục Ngừng sử dụng; bạn hãy bấm "Dùng lại" hoặc "Xóa" bản cũ đó trước.`;
      }
      return `Dịch vụ "${cleanName}" bị trùng với "${matchedExisting.tenDichVu}" đã tồn tại trong nhà trọ.`;
    }
    const dupDraft =
      khacList.some((x) => normalizeServiceCompareKey(x.tenDichVu) === key) ||
      (parsedDien !== null && key === 'điện') ||
      (parsedNuoc !== null && key === 'nước');
    return dupDraft ? `Dịch vụ "${cleanName}" bị trùng trong danh sách chờ lưu.` : null;
  }

  function handleQueueKhac() {
    clearErrors();
    if (!trimmedKhacName) {
      setLocalError('Vui lòng nhập tên dịch vụ khác trước khi thêm.');
      return;
    }
    if (parsedKhac === null) {
      setLocalError('Đơn giá dịch vụ khác phải là số nguyên không âm (đồng).');
      return;
    }
    const dupError = findDuplicateNameError(trimmedKhacName);
    if (dupError) {
      setLocalError(dupError);
      return;
    }

    setKhacList((prev) => [
      ...prev,
      { id: nextKhacId, tenDichVu: trimmedKhacName, cachTinh: khacMethod, donGia: parsedKhac },
    ]);
    setNextKhacId((id) => id + 1);
    setKhacName('');
    setKhacPriceText('');
  }

  function handleReopenStoppedService(target: DichVuDto) {
    if (!selectedHouse) return;
    clearErrors();
    setPartialStatus('');
    void run(async () => {
      await moLaiDichVu(request, target.maDichVu);
      const refreshed = await loadExisting();
      const activeOnly = refreshed.danhSach.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
      const nextHasDien = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.DIEN);
      const nextHasNuoc = activeOnly.some((s) => s.loaiDichVu === LoaiDichVu.NUOC);
      setExistingState({
        houseId: refreshed.houseId,
        services: refreshed.danhSach,
        activeRooms: refreshed.phongDangThue,
      });
      setSettledHouseId(refreshed.houseId);
      setActiveLoai(pickInitialLoai(presetLoai, nextHasDien, nextHasNuoc));
      setPartialStatus(`Đã bật lại dịch vụ "${target.tenDichVu}".`);
      await refreshHouses(selectedHouse.maNhaTro);
    });
  }

  function handleSubmit() {
    if (!selectedHouse) return;
    clearErrors();
    setPartialStatus('');

    // Chặn khi đang gõ dở Dịch vụ khác (có tên thiếu giá hoặc có giá thiếu tên).
    if ((trimmedKhacName && parsedKhac === null) || (!trimmedKhacName && parsedKhac !== null)) {
      setActiveLoai(LoaiDichVu.KHAC);
      setLocalError(
        trimmedKhacName
          ? `Vui lòng nhập đơn giá cho dịch vụ "${trimmedKhacName}" hoặc xóa tên nếu không tạo.`
          : 'Vui lòng nhập tên cho dịch vụ khác đang nhập giá.',
      );
      return;
    }

    if (trimmedKhacName && parsedKhac !== null) {
      const dupError = findDuplicateNameError(trimmedKhacName);
      if (dupError) {
        setActiveLoai(LoaiDichVu.KHAC);
        setLocalError(dupError);
        return;
      }
    }

    if (pendingItems.length === 0) {
      setLocalError('Vui lòng nhập đơn giá cho ít nhất một dịch vụ.');
      return;
    }

    void run(async () => {
      const savedNames: string[] = [];
      for (const item of pendingItems) {
        try {
          const created = await createDichVu(request, selectedHouse.maNhaTro, {
            tenDichVu: item.tenDichVu,
            loaiDichVu: item.loaiDichVu,
            cachTinh: item.cachTinh,
            donViTinh: item.donViTinh,
            donGia: item.donGia,
            ...(selectedHopDongIds.length > 0 ? { apDungMaHopDong: selectedHopDongIds } : {}),
          });
          setExistingState((prev) => ({
            ...prev,
            services: [...prev.services, created],
          }));
          savedNames.push(item.displayName);
          // Xóa ngay nháp vừa lưu để không bị gửi trùng nếu một mục sau gặp lỗi.
          if (item.draftKind === 'dien') setDienPriceText('');
          else if (item.draftKind === 'nuoc') setNuocPriceText('');
          else if (item.draftKind === 'khac-current') {
            setKhacName('');
            setKhacPriceText('');
          } else if (item.khacId !== undefined) {
            setKhacList((prev) => prev.filter((row) => row.id !== item.khacId));
          }
        } catch (err) {
          if (savedNames.length > 0) {
            setPartialStatus(`Đã lưu: ${savedNames.join(', ')}.`);
          }
          const detail = errorMessage(err);
          const msg =
            savedNames.length > 0 ? `Lỗi khi lưu "${item.displayName}": ${detail}` : detail;
          if (err instanceof ApiError) {
            throw new ApiError(err.status, err.code, msg, err.details);
          }
          throw err;
        }
      }
      await refreshHouses(selectedHouse.maNhaTro);
      if (isOnboarding) {
        router.replace('/trang-chu');
      } else {
        router.back();
      }
    });
  }

  const renderStoppedCard = (target: DichVuDto) => (
    <Card>
      <InfoBanner
        tone="warning"
        message={`Dịch vụ "${target.tenDichVu}" (${formatVnd(target.donGia)} / ${formatUnitDisplay(target.donViTinh)}) đang ở mục Ngừng sử dụng. Bạn có thể bật lại dịch vụ này thay vì tạo mới.`}
      />
      <Button
        title={busy ? 'Đang bật lại…' : `Dùng lại "${target.tenDichVu}" ngay`}
        disabled={busy}
        onPress={() => handleReopenStoppedService(target)}
      />
      <Button
        title="Mở danh sách Dịch vụ"
        secondary
        disabled={busy}
        onPress={() => router.replace('/dich-vu')}
      />
    </Card>
  );

  return (
    <Screen title="Thêm dịch vụ mới" hideTitle>
      {isOnboarding ? (
        <Stack.Screen options={{ title: 'Thiết lập dịch vụ cơ bản', headerBackVisible: false }} />
      ) : null}
      {(loadingExisting || isPendingHouse) ? (
        <LoadingBox label="Đang kiểm tra dịch vụ hiện có…" />
      ) : existingError ? (
        <ErrorRetryBox message={existingError} onRetry={retryLoadExisting} />
      ) : (
        <>
          {isOnboarding ? (
            <InfoBanner
              message={`Thiết lập Điện, Nước và dịch vụ cơ bản cho ${selectedHouse.tenNhaTro}. Bạn có thể bấm "Để sau" nếu chưa cần khai báo ngay.`}
            />
          ) : null}
          {(hasActiveDien || hasActiveNuoc) ? (
            <InfoBanner
              message={`Mỗi nhà trọ chỉ có tối đa 1 dịch vụ Điện và 1 dịch vụ Nước đang dùng${
                hasActiveDien && hasActiveNuoc
                  ? ' (cả Điện và Nước đã có sẵn, bạn chỉ cần thêm Dịch vụ khác).'
                  : hasActiveDien
                    ? ' (Điện đã có sẵn).'
                    : ' (Nước đã có sẵn).'
              }`}
            />
          ) : null}

          <View style={styles.group}>
            <Text style={styles.label}>Loại khoản phí</Text>
            <View style={styles.chips}>
              {([LoaiDichVu.DIEN, LoaiDichVu.NUOC, LoaiDichVu.KHAC] as const).map((loai) => {
                const locked =
                  (loai === LoaiDichVu.DIEN && hasActiveDien) ||
                  (loai === LoaiDichVu.NUOC && hasActiveNuoc);
                const chipLabel =
                  loai === LoaiDichVu.DIEN && hasActiveDien
                    ? 'Điện (đã có)'
                    : loai === LoaiDichVu.NUOC && hasActiveNuoc
                      ? 'Nước (đã có)'
                      : LOAI_DICH_VU_LABEL[loai];
                return (
                  <Chip
                    key={loai}
                    label={chipLabel}
                    selected={effectiveActiveLoai === loai}
                    disabled={busy || locked}
                    onPress={() => {
                      setActiveLoai(loai);
                      clearErrors();
                    }}
                  />
                );
              })}
            </View>
          </View>

          {effectiveActiveLoai === LoaiDichVu.DIEN && !hasActiveDien ? (
            stoppedDien ? (
              renderStoppedCard(stoppedDien)
            ) : (
              <Card>
                <View style={styles.group}>
                  <Text style={styles.label}>Phương pháp tính</Text>
                  <View style={styles.chips}>
                    <Chip
                      label={CACH_TINH_LABEL[CachTinhDichVu.THEO_CHI_SO]}
                      selected
                      disabled
                      onPress={() => undefined}
                    />
                  </View>
                </View>
                <TextField label="Đơn vị tính" value="kWh" editable={false} />
                <TextField
                  label="Đơn giá Điện (đồng / kWh)"
                  money
                  placeholder="Ví dụ: 3.500"
                  value={dienPriceText}
                  onChangeText={(val) => {
                    setDienPriceText(val);
                    clearErrors();
                  }}
                  editable={!busy}
                  onSubmitEditing={handleSubmit}
                />
              </Card>
            )
          ) : null}

          {effectiveActiveLoai === LoaiDichVu.NUOC && !hasActiveNuoc ? (
            stoppedNuoc ? (
              renderStoppedCard(stoppedNuoc)
            ) : (
              <Card>
                <View style={styles.group}>
                  <Text style={styles.label}>Phương pháp tính</Text>
                  <View style={styles.chips}>
                    {ALLOWED_CACH_TINH[LoaiDichVu.NUOC].map((method) => (
                      <Chip
                        key={method}
                        label={CACH_TINH_LABEL[method]}
                        selected={nuocMethod === method}
                        disabled={busy}
                        onPress={() => {
                          setNuocMethod(method);
                          clearErrors();
                        }}
                      />
                    ))}
                  </View>
                </View>
                {nuocMethod === CachTinhDichVu.THEO_CHI_SO ? (
                  <TextField label="Đơn vị tính" value="m³" editable={false} />
                ) : null}
                <TextField
                  label={`Đơn giá Nước (đồng / ${nuocUnit})`}
                  money
                  placeholder={nuocMethod === CachTinhDichVu.THEO_CHI_SO ? 'Ví dụ: 15.000' : 'Ví dụ: 80.000'}
                  value={nuocPriceText}
                  onChangeText={(val) => {
                    setNuocPriceText(val);
                    clearErrors();
                  }}
                  editable={!busy}
                  onSubmitEditing={handleSubmit}
                />
              </Card>
            )
          ) : null}

          {effectiveActiveLoai === LoaiDichVu.KHAC ? (
            <Card>
              <View style={styles.group}>
                <Text style={styles.label}>Phương pháp tính</Text>
                <View style={styles.chips}>
                  {ALLOWED_CACH_TINH[LoaiDichVu.KHAC].map((method) => (
                    <Chip
                      key={method}
                      label={CACH_TINH_LABEL[method]}
                      selected={khacMethod === method}
                      disabled={busy}
                      onPress={() => {
                        setKhacMethod(method);
                        clearErrors();
                      }}
                    />
                  ))}
                </View>
              </View>
              <TextField
                label="Tên dịch vụ"
                autoCapitalize="sentences"
                maxLength={100}
                placeholder="Ví dụ: Wifi, Rác, Giữ xe"
                value={khacName}
                onChangeText={(val) => {
                  setKhacName(val);
                  clearErrors();
                }}
                editable={!busy}
              />
              <TextField
                label={`Đơn giá hiện hành (đồng / ${khacUnit})`}
                money
                placeholder="Ví dụ: 100.000"
                value={khacPriceText}
                onChangeText={(val) => {
                  setKhacPriceText(val);
                  clearErrors();
                }}
                editable={!busy}
                onSubmitEditing={handleSubmit}
              />
              <Button
                title="+ Thêm dịch vụ khác"
                variant="soft"
                compact
                disabled={busy}
                onPress={handleQueueKhac}
              />
            </Card>
          ) : null}

          {pendingItems.length > 0 ? (
            <Card tone="muted">
              <SectionHeader title={`Dịch vụ sẽ lưu (${pendingItems.length})`} />
              {pendingItems.map((item) => {
                const isEditing =
                  (item.draftKind === 'dien' && effectiveActiveLoai === LoaiDichVu.DIEN) ||
                  (item.draftKind === 'nuoc' && effectiveActiveLoai === LoaiDichVu.NUOC) ||
                  (item.draftKind === 'khac-current' && effectiveActiveLoai === LoaiDichVu.KHAC);
                return (
                  <View
                    key={item.key}
                    style={[styles.summaryRow, isEditing && styles.summaryRowActive]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn sửa ${item.displayName}`}
                      accessibilityState={{ selected: isEditing }}
                      disabled={busy}
                      onPress={() => selectDraftItem(item)}
                      style={({ pressed }) => [
                        styles.summaryInfo,
                        pressed && styles.summaryInfoPressed,
                      ]}
                    >
                      <Text style={styles.summaryTitle}>{item.displayName}</Text>
                      <Text style={styles.summaryMeta}>
                        {formatVnd(item.donGia)} / {item.donViTinh} · {CACH_TINH_LABEL[item.cachTinh]}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Bỏ ${item.displayName}`}
                      hitSlop={6}
                      disabled={busy}
                      onPress={() => removeDraftItem(item)}
                      style={({ pressed }) => [styles.removeBtn, pressed && styles.removeBtnPressed]}
                    >
                      <Text style={styles.removeBtnText}>Bỏ</Text>
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          ) : null}

          {currentActiveRooms.length > 0 &&
          (pendingItems.length > 0 || currentTabStoppedService === null) ? (
            <Card>
              <ServiceRoomPicker
                rooms={currentActiveRooms}
                selectedHopDongIds={selectedHopDongIds}
                onChange={setSelectedHopDongIds}
                meterRequirements={((): MeterRequirementCheck[] => {
                  const list = pendingItems.map((p) => ({
                    loaiDichVu: p.loaiDichVu,
                    cachTinh: p.cachTinh,
                  }));
                  if (effectiveActiveLoai === LoaiDichVu.DIEN && !hasActiveDien && !stoppedDien) {
                    list.push({ loaiDichVu: LoaiDichVu.DIEN, cachTinh: CachTinhDichVu.THEO_CHI_SO });
                  } else if (effectiveActiveLoai === LoaiDichVu.NUOC && !hasActiveNuoc && !stoppedNuoc) {
                    list.push({ loaiDichVu: LoaiDichVu.NUOC, cachTinh: nuocMethod });
                  }
                  return list;
                })()}
                disabled={busy}
              />
            </Card>
          ) : null}

          <FormStatus message={partialStatus} />
          <FormError message={localError || serverError} />
          {(pendingItems.length > 0 || currentTabStoppedService === null) ? (
            <Button
              title={
                busy
                  ? 'Đang lưu…'
                  : pendingItems.length > 1
                    ? `Lưu ${pendingItems.length} dịch vụ`
                    : 'Lưu dịch vụ'
              }
              disabled={busy}
              onPress={handleSubmit}
            />
          ) : null}
        </>
      )}
      <Button
        title={isOnboarding ? 'Để sau' : 'Hủy'}
        secondary
        disabled={busy}
        onPress={() => (isOnboarding ? router.replace('/trang-chu') : router.back())}
      />
    </Screen>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  group: { gap: space.small },
  label: { fontSize: theme.font.body, fontWeight: '600', color: color.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  summaryRowActive: {
    backgroundColor: color.primarySoft,
    borderRadius: radius.sm,
    paddingHorizontal: space.small,
  },
  summaryInfo: {
    flex: 1,
    gap: 2,
    minHeight: 44,
    justifyContent: 'center',
  },
  summaryInfoPressed: {
    opacity: 0.75,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: color.text,
  },
  summaryMeta: {
    fontSize: 13,
    color: color.muted,
    fontVariant: ['tabular-nums'],
  },
  removeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: color.errorSoft,
    borderWidth: 1,
    borderColor: color.errorBorder,
  },
  removeBtnPressed: {
    backgroundColor: color.errorSoftPressed,
  },
  removeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.error,
  },
});