// SCR-44, SCR-58
import { TrangThaiHopDong, TrangThaiSuCo, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
import { formatVnd } from '@/lib/property-api';

type StatusFilter = 'ALL' | TrangThaiSuCo;

function LandlordSuCoTabScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [items, setItems] = useState<SuCoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const fetchItems = useCallback(async () => {
    if (selectedHouseId === null) return [] as SuCoDto[];
    const res = await listSuCoByNhaTro(request, selectedHouseId, {
      ...(statusFilter !== 'ALL' ? { trangThai: statusFilter } : {}),
    });
    return res.danhSach;
  }, [request, selectedHouseId, statusFilter]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchItems()
      .then((list) => setItems(list))
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchItems]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchItems()
        .then((list) => {
          if (!active) return;
          setItems(list);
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
    }, [fetchItems]),
  );

  return (
    <Screen title="Sự cố nhà trọ">
      {selectedHouse ? (
        <Button
          title={`+ Ghi nhận sự cố (${selectedHouse.tenNhaTro})`}
          onPress={() => router.push('/su-co/tao')}
        />
      ) : null}

      {selectedHouse === null && !loading ? (
        <EmptyBox title="Chưa có nhà trọ" description="Vui lòng tạo nhà trọ trước." />
      ) : null}

      {selectedHouse !== null ? (
        <>
          <View style={styles.chipRow}>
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
          </View>

          {loading ? <LoadingBox /> : null}
          {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

          {!loading && !loadError && items.length === 0 ? (
            <EmptyBox
              title="Chưa có sự cố nào"
              description="Yêu cầu sự cố từ khách thuê hoặc do bạn ghi nhận sẽ hiển thị tại đây."
            />
          ) : null}

          {!loading && !loadError
            ? items.map((item) => (
                <Card
                  key={item.maSuCo}
                  onPress={() => router.push(`/su-co/${item.maSuCo}`)}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.roomTitle}>Phòng {item.tenPhong}</Text>
                    <StatusBadge meta={getSuCoStatusMeta(item.trangThai)} />
                  </View>
                  <Text numberOfLines={2} style={styles.descText}>
                    {item.moTa}
                  </Text>
                  <Text style={styles.metaText}>
                    Người báo: {item.nguoiBaoHoTen} • {formatDateTimeVi(item.ngayTao)}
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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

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
    setLoading(true);
    setLoadError('');
    void fetchItems()
      .then((res) => {
        setItems(res.list);
        setHasActiveContract(res.hasActive);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchItems]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchItems()
        .then((res) => {
          if (!active) return;
          setItems(res.list);
          setHasActiveContract(res.hasActive);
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
    }, [fetchItems]),
  );

  return (
    <Screen title="Sự cố">
      {hasActiveContract ? (
        <Button title="+ Báo sự cố mới" onPress={() => router.push('/su-co/tao')} />
      ) : null}

      <View style={styles.chipRow}>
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
      </View>

      {loading && items.length === 0 ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && items.length === 0 ? (
        <EmptyBox
          title="Chưa có sự cố nào"
          description={
            hasActiveContract
              ? 'Khi phòng gặp hỏng hóc, hãy nhấn nút Báo sự cố mới ở trên để gửi tới Chủ trọ.'
              : 'Bạn cần có hợp đồng đang hiệu lực để báo sự cố.'
          }
        />
      ) : null}

      {!loadError
        ? items.map((item) => (
            <Card key={item.maSuCo} onPress={() => router.push(`/su-co/${item.maSuCo}`)}>
              <View style={styles.cardHeader}>
                <Text style={styles.roomTitle}>
                  Phòng {item.tenPhong} · {item.tenNhaTro}
                </Text>
                <StatusBadge meta={getSuCoStatusMeta(item.trangThai)} />
              </View>
              <Text numberOfLines={2} style={styles.descText}>
                {item.moTa}
              </Text>
              <Text style={styles.metaText}>
                Người báo: {item.nguoiBaoHoTen} • {formatDateTimeVi(item.ngayTao)}
              </Text>
              {item.chiPhi !== null && item.benChiuChiPhi ? (
                <Text style={styles.costText}>
                  Chi phí: {formatVnd(item.chiPhi)} ({BEN_CHIU_LABEL[item.benChiuChiPhi]})
                </Text>
              ) : null}
            </Card>
          ))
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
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
