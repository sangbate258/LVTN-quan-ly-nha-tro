// SCR-54
import { LoaiPhieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
  getPhieuStatusMeta,
  listPhieuKhachThue,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import {
  formatDateVi,
  listHopDongKhachThue,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { formatVnd } from '@/lib/property-api';

type InvoiceFilter = 'ALL' | 'UNPAID' | 'PAID' | 'THANH_LY';

export default function TenantInvoicesTabScreen() {
  const router = useRouter();
  const { request } = useAuth();

  const [contracts, setContracts] = useState<HopDongSummaryDto[]>([]);
  const [invoices, setInvoices] = useState<PhieuSummaryDto[]>([]);
  const [selectedContractId, setSelectedContractId] = useState<number | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('ALL');

  const [loading, setLoading] = useState(true);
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
    setLoading(true);
    setLoadError('');
    void fetchData()
      .then((res) => {
        setContracts(res.contracts);
        setInvoices(res.invoices);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchData()
        .then((res) => {
          if (!active) return;
          setContracts(res.contracts);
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
    }, [fetchData]),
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

  return (
    <Screen title="Phiếu báo phí">
      {loading && invoices.length === 0 ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loadError ? (
        <>
          {contracts.length >= 2 ? (
            <View style={styles.chipRow}>
              <Chip
                label="Tất cả phòng"
                selected={selectedContractId === 'ALL'}
                onPress={() => setSelectedContractId('ALL')}
              />
              {contracts.map((hd) => (
                <Chip
                  key={hd.maHopDong}
                  label={`${hd.tenPhong} · ${hd.tenNhaTro}`}
                  selected={selectedContractId === hd.maHopDong}
                  onPress={() => setSelectedContractId(hd.maHopDong)}
                />
              ))}
            </View>
          ) : null}

          <Card>
            <KeyValueRow
              label="Tổng còn thiếu"
              value={totalDebt > 0 ? formatVnd(totalDebt) : '0 đ'}
            />
          </Card>

          <View style={styles.chipRow}>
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
          </View>

          {!loading && filtered.length === 0 ? (
            <EmptyBox
              title="Chưa có phiếu báo phí"
              description="Phiếu báo phí hằng tháng hoặc phiếu thanh lý đã phát hành sẽ hiển thị tại đây."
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
                        ? `Phiếu thanh lý · ${inv.tenPhong}`
                        : `${formatKyThangVi(inv.kyThang)} · ${inv.tenPhong}`}
                    </Text>
                    <Text style={styles.metaText}>{inv.tenNhaTro}</Text>
                  </View>
                  <StatusBadge meta={getPhieuStatusMeta(inv)} />
                </View>

                <KeyValueRow label="Tổng cộng" value={formatVnd(inv.tongTien)} />
                <KeyValueRow label="Đã thanh toán" value={formatVnd(inv.soDaTra)} />
                <KeyValueRow label="Còn thiếu" value={formatVnd(inv.soConThieu)} />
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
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
