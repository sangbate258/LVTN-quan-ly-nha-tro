// SCR-44, SCR-58
import { TrangThaiHopDong, TrangThaiSuCo, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTimeVi, listHopDongKhachThue } from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  BEN_CHIU_LABEL,
  getSuCoStatusMeta,
  listSuCoByNhaTro,
  listSuCoKhachThue,
  type SuCoDto,
} from '@/lib/operations-api';
import { formatTenPhongDisplay, formatVnd } from '@/lib/property-api';

type StatusFilter = 'ALL' | TrangThaiSuCo;

const SU_CO_FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: TrangThaiSuCo.MOI, label: 'Mới' },
  { value: TrangThaiSuCo.DANG_XU_LY, label: 'Đang xử lý' },
  { value: TrangThaiSuCo.HOAN_TAT, label: 'Hoàn tất' },
  { value: TrangThaiSuCo.DA_HUY, label: 'Đã hủy' },
];

function SuCoStatusFilters({
  statusFilter,
  onChange,
}: {
  statusFilter: StatusFilter;
  onChange: (value: StatusFilter) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterScrollRow}
    >
      {SU_CO_FILTERS.map((f) => (
        <Chip
          key={f.value}
          label={f.label}
          selected={statusFilter === f.value}
          onPress={() => onChange(f.value)}
        />
      ))}
    </ScrollView>
  );
}

function SuCoCard({
  item,
  showHouseName = false,
  onPress,
}: {
  item: SuCoDto;
  showHouseName?: boolean;
  onPress: () => void;
}) {
  return (
    <Card onPress={onPress}>
      <View style={styles.cardHeader}>
        <Text style={styles.roomTitle}>
          {formatTenPhongDisplay(item.tenPhong)}
          {showHouseName ? ` · ${item.tenNhaTro}` : ''}
        </Text>
        <StatusBadge meta={getSuCoStatusMeta(item.trangThai)} />
      </View>
      <Text numberOfLines={2} style={styles.descText}>
        {item.moTa}
      </Text>
      <Text style={styles.metaText}>
        Người báo: {item.nguoiBaoHoTen} · {formatDateTimeVi(item.ngayTao)}
      </Text>
      {item.chiPhi !== null && item.benChiuChiPhi ? (
        <Text style={styles.costText}>
          Chi phí: {formatVnd(item.chiPhi)} ({BEN_CHIU_LABEL[item.benChiuChiPhi]})
        </Text>
      ) : null}
    </Card>
  );
}

function LandlordSuCoTabScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [items, setItems] = useState<SuCoDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const reqIdRef = useRef(0);

  const scopeKey = `${selectedHouseId ?? 'none'}:${statusFilter}`;
  const isStale = selectedHouseId !== null && settledKey !== scopeKey;
  const effectiveLoading = houseLoading
    ? true
    : selectedHouseId === null
      ? false
      : loading || isStale;
  const visibleError = isStale ? '' : loadError;
  const visibleItems = isStale ? [] : items;

  const fetchItems = useCallback(async () => {
    if (selectedHouseId === null) return [] as SuCoDto[];
    const res = await listSuCoByNhaTro(request, selectedHouseId, {
      ...(statusFilter !== 'ALL' ? { trangThai: statusFilter } : {}),
    });
    return res.danhSach;
  }, [request, selectedHouseId, statusFilter]);

  const reload = useCallback(() => {
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    setLoadError('');
    setLoading(true);
    void fetchItems()
      .then((list) => {
        if (reqId !== reqIdRef.current) return;
        setItems(list);
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchItems, scopeKey]);

  const handleRefresh = useCallback(() => {
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    setLoadError('');
    setRefreshing(true);
    void Promise.all([refreshHouses?.(), fetchItems()])
      .then(([, list]) => {
        if (reqId !== reqIdRef.current) return;
        setItems(list);
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setRefreshing(false);
      });
  }, [fetchItems, refreshHouses, scopeKey]);

  useFocusEffect(
    useCallback(() => {
      if (houseLoading || selectedHouseId === null) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      void fetchItems()
        .then((list) => {
          if (!active || reqId !== reqIdRef.current) return;
          setItems(list);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchItems, houseLoading, scopeKey, selectedHouseId]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      return fetchItems()
        .then((list) => {
          if (reqId !== reqIdRef.current) return;
          setItems(list);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch(() => undefined);
    },
    !houseLoading && selectedHouseId !== null && !loading && !refreshing,
  );

  return (
    <Screen title="Sự cố nhà trọ" inTab refreshing={refreshing} onRefresh={handleRefresh}>
      {selectedHouse ? (
        <Button
          title="+ Ghi nhận sự cố"
          onPress={() => router.push('/su-co/tao')}
        />
      ) : null}

      {selectedHouse === null && !houseLoading && houseError ? (
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      ) : null}

      {selectedHouse === null && !houseLoading && !houseError ? (
        <EmptyBox
          icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {selectedHouse === null && houseLoading ? (
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      ) : null}

      {selectedHouse !== null ? (
        <>
          {houseError ? (
            <View style={{ gap: 8 }}>
              <FormError message={houseError} />
              <Button
                title="Thử lại tải nhà trọ"
                secondary
                compact
                onPress={() => void refreshHouses?.()}
              />
            </View>
          ) : null}
          {statusFilter !== 'ALL' || visibleItems.length > 0 ? (
            <SuCoStatusFilters statusFilter={statusFilter} onChange={setStatusFilter} />
          ) : null}

          {effectiveLoading ? <LoadingBox /> : null}
          {!effectiveLoading && visibleError ? (
            <ErrorRetryBox message={visibleError} onRetry={reload} />
          ) : null}

          {!effectiveLoading && !visibleError && visibleItems.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
              title="Chưa có sự cố nào"
            />
          ) : null}

          {!effectiveLoading && !visibleError
            ? visibleItems.map((item) => (
                <SuCoCard
                  key={item.maSuCo}
                  item={item}
                  onPress={() => router.push(`/su-co/${item.maSuCo}`)}
                />
              ))
            : null}
        </>
      ) : null}
    </Screen>
  );
}

function TenantSuCoTabScreen() {
  const router = useRouter();
  const { request } = useAuth();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [items, setItems] = useState<SuCoDto[]>([]);
  const [hasActiveContract, setHasActiveContract] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const reqIdRef = useRef(0);

  const isStale = settledKey !== statusFilter;
  const effectiveLoading = loading || isStale;
  const visibleError = isStale ? '' : loadError;
  const visibleItems = isStale ? [] : items;

  const fetchItems = useCallback(async () => {
    const [scRes, hdRes] = await Promise.all([
      listSuCoKhachThue(request, statusFilter !== 'ALL' ? statusFilter : undefined),
      listHopDongKhachThue(request),
    ]);
    return {
      list: scRes.danhSach,
      hasActive: hdRes.danhSach.some(
        (hd) => hd.trangThai === TrangThaiHopDong.DANG_HIEU_LUC,
      ),
    };
  }, [request, statusFilter]);

  const reload = useCallback(() => {
    const reqId = ++reqIdRef.current;
    const targetKey = statusFilter;
    setLoading(true);
    setLoadError('');
    void fetchItems()
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setItems(res.list);
        setHasActiveContract(res.hasActive);
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchItems, statusFilter]);

  const handleRefresh = useCallback(() => {
    const reqId = ++reqIdRef.current;
    const targetKey = statusFilter;
    setRefreshing(true);
    setLoadError('');
    void fetchItems()
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setItems(res.list);
        setHasActiveContract(res.hasActive);
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setRefreshing(false);
      });
  }, [fetchItems, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = statusFilter;
      void fetchItems()
        .then((res) => {
          if (!active || reqId !== reqIdRef.current) return;
          setItems(res.list);
          setHasActiveContract(res.hasActive);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchItems, statusFilter]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      const targetKey = statusFilter;
      return fetchItems()
        .then((res) => {
          if (reqId !== reqIdRef.current) return;
          setItems(res.list);
          setHasActiveContract(res.hasActive);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch(() => undefined);
    },
    !loading && !refreshing,
  );

  return (
    <Screen title="Sự cố" inTab refreshing={refreshing} onRefresh={handleRefresh}>
      {hasActiveContract ? (
        <Button title="+ Báo sự cố mới" onPress={() => router.push('/su-co/tao')} />
      ) : null}

      {statusFilter !== 'ALL' || visibleItems.length > 0 ? (
        <SuCoStatusFilters statusFilter={statusFilter} onChange={setStatusFilter} />
      ) : null}

      {effectiveLoading ? <LoadingBox /> : null}
      {!effectiveLoading && visibleError ? (
        <ErrorRetryBox message={visibleError} onRetry={reload} />
      ) : null}

      {!effectiveLoading && !visibleError && visibleItems.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
          title="Chưa có sự cố nào"
          description={
            hasActiveContract
              ? undefined
              : 'Bạn cần có hợp đồng đang hiệu lực để báo sự cố.'
          }
        />
      ) : null}

      {!effectiveLoading && !visibleError
        ? (() => {
            const hasMultipleTenantHouses =
              new Set(visibleItems.map((item) => item.tenNhaTro)).size >= 2;
            return visibleItems.map((item) => (
              <SuCoCard
                key={item.maSuCo}
                item={item}
                showHouseName={hasMultipleTenantHouses}
                onPress={() => router.push(`/su-co/${item.maSuCo}`)}
              />
            ));
          })()
        : null}
    </Screen>
  );
}

export default function SuCoTabScreen() {
  const { session } = useAuth();
  if (session?.vaiTro === VaiTro.CHU_TRO) {
    return <LandlordSuCoTabScreen />;
  }
  return <TenantSuCoTabScreen />;
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  filterScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    paddingVertical: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  roomTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: color.text },
  descText: { fontSize: font.body, color: color.text, lineHeight: 22 },
  metaText: { fontSize: 14, color: color.muted },
  costText: { fontSize: 14, fontWeight: '600', color: color.primary },
});
