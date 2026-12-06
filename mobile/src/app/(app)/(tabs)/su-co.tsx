// SCR-44, SCR-58
import { TrangThaiHopDong, TrangThaiSuCo, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Screen, theme } from '@/components/auth-ui';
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

function LandlordSuCoTabScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, loading: houseLoading } = useNhaTro();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [items, setItems] = useState<SuCoDto[]>([]);
  const [loading, setLoading] = useState(false);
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

  return (
    <Screen title="Sự cố nhà trọ" inTab>
      {selectedHouse ? (
        <Button
          title="+ Ghi nhận sự cố"
          onPress={() => router.push('/su-co/tao')}
        />
      ) : null}

      {selectedHouse === null && !houseLoading ? (
        <EmptyBox
          icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
          title="Chưa có nhà trọ"
          description="Vui lòng tạo nhà trọ trước."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {selectedHouse === null && houseLoading ? (
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      ) : null}

      {selectedHouse !== null ? (
        <>
          {statusFilter !== 'ALL' || visibleItems.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label="Tất cả"
                selected={statusFilter === 'ALL'}
                onPress={() => setStatusFilter('ALL')}
              />
              <Chip
                label="Mới"
                selected={statusFilter === TrangThaiSuCo.MOI}
                onPress={() => setStatusFilter(TrangThaiSuCo.MOI)}
              />
              <Chip
                label="Đang xử lý"
                selected={statusFilter === TrangThaiSuCo.DANG_XU_LY}
                onPress={() => setStatusFilter(TrangThaiSuCo.DANG_XU_LY)}
              />
              <Chip
                label="Hoàn tất"
                selected={statusFilter === TrangThaiSuCo.HOAN_TAT}
                onPress={() => setStatusFilter(TrangThaiSuCo.HOAN_TAT)}
              />
              <Chip
                label="Đã hủy"
                selected={statusFilter === TrangThaiSuCo.DA_HUY}
                onPress={() => setStatusFilter(TrangThaiSuCo.DA_HUY)}
              />
            </ScrollView>
          ) : null}

          {effectiveLoading ? <LoadingBox /> : null}
          {!effectiveLoading && visibleError ? (
            <ErrorRetryBox message={visibleError} onRetry={reload} />
          ) : null}

          {!effectiveLoading && !visibleError && visibleItems.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
              title="Chưa có sự cố nào"
              description="Yêu cầu sự cố từ khách thuê hoặc do bạn ghi nhận sẽ hiển thị tại đây."
            />
          ) : null}

          {!effectiveLoading && !visibleError
            ? visibleItems.map((item) => (
                <Card
                  key={item.maSuCo}
                  onPress={() => router.push(`/su-co/${item.maSuCo}`)}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.roomTitle}>{formatTenPhongDisplay(item.tenPhong)}</Text>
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

  return (
    <Screen title="Sự cố" inTab>
      {hasActiveContract ? (
        <Button title="+ Báo sự cố mới" onPress={() => router.push('/su-co/tao')} />
      ) : null}

      {statusFilter !== 'ALL' || visibleItems.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollRow}
        >
          <Chip
            label="Tất cả"
            selected={statusFilter === 'ALL'}
            onPress={() => setStatusFilter('ALL')}
          />
          <Chip
            label="Mới"
            selected={statusFilter === TrangThaiSuCo.MOI}
            onPress={() => setStatusFilter(TrangThaiSuCo.MOI)}
          />
          <Chip
            label="Đang xử lý"
            selected={statusFilter === TrangThaiSuCo.DANG_XU_LY}
            onPress={() => setStatusFilter(TrangThaiSuCo.DANG_XU_LY)}
          />
          <Chip
            label="Hoàn tất"
            selected={statusFilter === TrangThaiSuCo.HOAN_TAT}
            onPress={() => setStatusFilter(TrangThaiSuCo.HOAN_TAT)}
          />
          <Chip
            label="Đã hủy"
            selected={statusFilter === TrangThaiSuCo.DA_HUY}
            onPress={() => setStatusFilter(TrangThaiSuCo.DA_HUY)}
          />
        </ScrollView>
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
              ? 'Khi phòng gặp hỏng hóc, hãy nhấn nút Báo sự cố mới ở trên để gửi tới Chủ trọ.'
              : 'Bạn cần có hợp đồng đang hiệu lực để báo sự cố.'
          }
        />
      ) : null}

      {!effectiveLoading && !visibleError
        ? (() => {
            const hasMultipleTenantHouses =
              new Set(visibleItems.map((item) => item.tenNhaTro)).size >= 2;
            return visibleItems.map((item) => (
              <Card key={item.maSuCo} onPress={() => router.push(`/su-co/${item.maSuCo}`)}>
                <View style={styles.cardHeader}>
                  <Text style={styles.roomTitle}>
                    {formatTenPhongDisplay(item.tenPhong)}
                    {hasMultipleTenantHouses ? ` · ${item.tenNhaTro}` : ''}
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
