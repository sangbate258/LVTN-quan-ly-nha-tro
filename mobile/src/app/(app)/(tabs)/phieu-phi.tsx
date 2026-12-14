// SCR-54
import { LoaiPhieu, TrangThaiPhieuBaoPhi, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  KeyValueRow,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatKyThangVi,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  listPhieuKhachThue,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import {
  formatDateVi,
  listHopDongKhachThue,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { formatTenPhongDisplay, formatVnd } from '@/lib/property-api';

type InvoiceFilter = 'ALL' | 'UNPAID' | 'PAID' | 'THANH_LY';

export default function TenantInvoicesTabScreen() {
  const router = useRouter();
  const { request, session } = useAuth();
  const isTenant = session?.vaiTro === VaiTro.KHACH_THUE;

  const [contracts, setContracts] = useState<HopDongSummaryDto[]>([]);
  const [invoices, setInvoices] = useState<PhieuSummaryDto[]>([]);
  const [selectedContractId, setSelectedContractId] = useState<number | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const fetchData = useCallback(async () => {
    const [contractsRes, invoicesRes] = await Promise.all([
      listHopDongKhachThue(request),
      listPhieuKhachThue(request),
    ]);
    return {
      contracts: contractsRes.danhSach,
      invoices: invoicesRes.danhSach,
    };
  }, [request]);

  const reload = useCallback(() => {
    if (!isTenant) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    void fetchData()
      .then((res) => {
        setContracts(res.contracts);
        setSelectedContractId((prev) =>
          prev === 'ALL' || res.contracts.some((c) => c.maHopDong === prev) ? prev : 'ALL',
        );
        setInvoices(res.invoices);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchData, isTenant]);

  const handleRefresh = useCallback(() => {
    if (!isTenant) return;
    setRefreshing(true);
    setLoadError('');
    void fetchData()
      .then((res) => {
        setContracts(res.contracts);
        setSelectedContractId((prev) =>
          prev === 'ALL' || res.contracts.some((c) => c.maHopDong === prev) ? prev : 'ALL',
        );
        setInvoices(res.invoices);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setRefreshing(false));
  }, [fetchData, isTenant]);

  useLiveRefresh(
    () =>
      fetchData()
        .then((res) => {
          setContracts(res.contracts);
          setSelectedContractId((prev) =>
            prev === 'ALL' || res.contracts.some((c) => c.maHopDong === prev) ? prev : 'ALL',
          );
          setInvoices(res.invoices);
          setLoadError('');
        })
        .catch(() => undefined),
    isTenant && !loading && !refreshing,
  );

  useFocusEffect(
    useCallback(() => {
      if (!isTenant) {
        setLoading(false);
        return;
      }
      let active = true;
      void fetchData()
        .then((res) => {
          if (!active) return;
          setContracts(res.contracts);
          setSelectedContractId((prev) =>
            prev === 'ALL' || res.contracts.some((c) => c.maHopDong === prev) ? prev : 'ALL',
          );
          setInvoices(res.invoices);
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
    }, [fetchData, isTenant]),
  );

  const byContract =
    selectedContractId === 'ALL'
      ? invoices
      : invoices.filter((inv) => inv.maHopDong === selectedContractId);

  const filtered = byContract.filter((inv) => {
    if (statusFilter === 'UNPAID') {
      return inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH && inv.soConThieu > 0;
    }
    if (statusFilter === 'PAID') {
      return inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH && inv.soConThieu === 0;
    }
    if (statusFilter === 'THANH_LY') {
      return inv.loaiPhieu === LoaiPhieu.THANH_LY;
    }
    return true;
  });

  const totalDebt = byContract
    .filter((inv) => inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH)
    .reduce((sum, inv) => sum + inv.soConThieu, 0);
  const totalRefund = byContract
    .filter((inv) => inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH)
    .reduce((sum, inv) => sum + getInvoiceRefundAmount(inv), 0);

  const hasMultipleHouses = new Set(contracts.map((c) => c.tenNhaTro)).size >= 2;

  return (
    <Screen title="Phiếu báo phí" inTab refreshing={refreshing} onRefresh={handleRefresh}>
      {loading && invoices.length === 0 ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loadError ? (
        <>
          {contracts.length >= 2 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label="Tất cả phòng"
                selected={selectedContractId === 'ALL'}
                onPress={() => setSelectedContractId('ALL')}
              />
              {contracts.map((hd) => (
                <Chip
                  key={hd.maHopDong}
                  label={`${formatTenPhongDisplay(hd.tenPhong)}${hasMultipleHouses ? ` · ${hd.tenNhaTro}` : ''}`}
                  selected={selectedContractId === hd.maHopDong}
                  onPress={() => setSelectedContractId(hd.maHopDong)}
                />
              ))}
            </ScrollView>
          ) : null}

          {!loading || invoices.length > 0 ? (
            <Card>
              <KeyValueRow
                label="Khách cần đóng thêm"
                value={totalDebt > 0 ? formatVnd(totalDebt) : '0 đ'}
              />
              {totalRefund > 0 ? (
                <KeyValueRow
                  label="Chủ trọ cần hoàn lại"
                  value={formatVnd(totalRefund)}
                />
              ) : null}
            </Card>
          ) : null}

          {byContract.length > 0 || statusFilter !== 'ALL' ? (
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
                label="Còn thiếu"
                selected={statusFilter === 'UNPAID'}
                onPress={() => setStatusFilter('UNPAID')}
              />
              <Chip
                label="Đã thanh toán"
                selected={statusFilter === 'PAID'}
                onPress={() => setStatusFilter('PAID')}
              />
              <Chip
                label="Thanh lý"
                selected={statusFilter === 'THANH_LY'}
                onPress={() => setStatusFilter('THANH_LY')}
              />
            </ScrollView>
          ) : null}

          {!loading && filtered.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'doc.text', android: 'receipt_long' }}
              title="Chưa có phiếu báo phí"
            />
          ) : (
            filtered.map((inv) => (
              <Card
                key={inv.maPhieu}
                onPress={() => router.push(`/thu-phi/phieu/${inv.maPhieu}`)}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {inv.loaiPhieu === LoaiPhieu.THANH_LY
                        ? `Phiếu thanh lý · ${formatTenPhongDisplay(inv.tenPhong)}`
                        : `${formatKyThangVi(inv.kyThang)} · ${formatTenPhongDisplay(inv.tenPhong)}`}
                    </Text>
                    {hasMultipleHouses ? (
                      <Text style={styles.metaText}>{inv.tenNhaTro}</Text>
                    ) : null}
                  </View>
                  <StatusBadge meta={getPhieuStatusMeta(inv)} />
                </View>

                {isLiquidationRefundInvoice(inv) ? (
                  <>
                    <KeyValueRow
                      label="Chủ trọ cần hoàn cọc"
                      value={formatVnd(getInvoiceRefundAmount(inv))}
                    />
                    <KeyValueRow label="Khách cần đóng thêm" value="0 đ" />
                  </>
                ) : isLiquidationZeroSettlement(inv) ? (
                  <>
                    <KeyValueRow label="Tổng quyết toán" value="0 đ (Đã bù trừ cọc)" />
                    <KeyValueRow label="Khách cần đóng thêm" value="0 đ" />
                  </>
                ) : (
                  <>
                    <KeyValueRow label="Tổng cộng" value={formatVnd(inv.tongTien)} />
                    <KeyValueRow label="Đã thanh toán" value={formatVnd(inv.soDaTra)} />
                    <KeyValueRow label="Còn thiếu" value={formatVnd(inv.soConThieu)} />
                    {inv.soTienDu > 0 ? (
                      <KeyValueRow label="Tiền dư cần hoàn" value={formatVnd(inv.soTienDu)} />
                    ) : null}
                  </>
                )}
                {inv.hanThanhToan ? (
                  <KeyValueRow label="Hạn thanh toán" value={formatDateVi(inv.hanThanhToan)} />
                ) : null}
                {inv.daDieuChinh ? (
                  <Text style={styles.adjustedTag}>Đã điều chỉnh sau phát hành</Text>
                ) : null}
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}

const { color, space } = theme;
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
    alignItems: 'flex-start',
    gap: space.small,
  },
  flexOne: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: color.text },
  metaText: { fontSize: 14, color: color.muted },
  adjustedTag: { fontSize: 13, fontWeight: '600', color: color.primary },
});
